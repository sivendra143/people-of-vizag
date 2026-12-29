import { makeOsmDistrict } from './make'
import type { DistrictId } from '../registry'

// Every OSM-built district, loaded on demand (one chunk each) so the first load stays small.
// Data (c) OpenStreetMap contributors, ODbL, fetched 2026-12-07.
// Building heights are INFERRED by type unless OSM tags levels/height.
const LABELS = {
  rushikonda: 'RUSHIKONDA',
  lawsonsbay: 'LAWSONS BAY',
  jagadamba: 'JAGADAMBA JUNCTION',
  mvpcolony: 'MVP COLONY',
  maddilapalem: 'MADDILAPALEM',
  nad: 'NAD JUNCTION',
  siripuram: 'SIRIPURAM',
  dwarakanagar: 'DWARAKA NAGAR',
  gajuwaka: 'GAJUWAKA',
  simhachalam: 'SIMHACHALAM',
  gopalapatnam: 'GOPALAPATNAM',
  seethammadhara: 'SEETHAMMADHARA',
  santapalem: 'SANTAPALEM',
  jodugullapalem: 'JODUGULLAPALEM',
  yendada: 'YENDADA',
  mudasarlova: 'MUDASARLOVA',
  autonagar: 'AUTO NAGAR',
  madhurawada: 'MADHURAWADA',
  kancharapalem: 'KANCHARAPALEM',
  akkayyapalem: 'AKKAYYAPALEM',
  pendurthi: 'PENDURTHI',
  kurmannapalem: 'KURMANNAPALEM',
  duvvada: 'DUVVADA',
  anakapalle: 'ANAKAPALLE',
  bheemunipatnam: 'BHEEMUNIPATNAM',
  madhavadhara: 'MADHAVADHARA',
  marripalem: 'MARRIPALEM',
  hbcolony: 'HB COLONY',
  kommadi: 'KOMMADI',
  waltair: 'WALTAIR',
  pmpalem: 'PM PALEM',
  poornamarket: 'POORNA MARKET',
  asilmetta: 'ASILMETTA',
  dabagardens: 'DABAGARDENS',
  pedagantyada: 'PEDAGANTYADA',
  malkapuram: 'MALKAPURAM',
  ithills: 'IT HILLS JUNCTION',
  prahaladapuram: 'PRAHALADAPURAM',
  dayalnagar: 'DAYAL NAGAR',
  araku: 'ARAKU VALLEY',
} as const
export type OsmSlug = keyof typeof LABELS
export const isOsmSlug = (s: string): s is OsmSlug => s in LABELS

const LOADERS: Record<OsmSlug, () => Promise<{ default: unknown }>> = {
  rushikonda: () => import('../rushikonda/osm.json'),
  lawsonsbay: () => import('../lawsonsbay/osm.json'),
  jagadamba: () => import('../jagadamba/osm.json'),
  mvpcolony: () => import('../mvpcolony/osm.json'),
  maddilapalem: () => import('../maddilapalem/osm.json'),
  nad: () => import('../nad/osm.json'),
  siripuram: () => import('../siripuram/osm.json'),
  dwarakanagar: () => import('../dwarakanagar/osm.json'),
  gajuwaka: () => import('../gajuwaka/osm.json'),
  simhachalam: () => import('../simhachalam/osm.json'),
  gopalapatnam: () => import('../gopalapatnam/osm.json'),
  seethammadhara: () => import('../seethammadhara/osm.json'),
  santapalem: () => import('../santapalem/osm.json'),
  jodugullapalem: () => import('../jodugullapalem/osm.json'),
  yendada: () => import('../yendada/osm.json'),
  mudasarlova: () => import('../mudasarlova/osm.json'),
  autonagar: () => import('../autonagar/osm.json'),
  madhurawada: () => import('../madhurawada/osm.json'),
  kancharapalem: () => import('../kancharapalem/osm.json'),
  akkayyapalem: () => import('../akkayyapalem/osm.json'),
  pendurthi: () => import('../pendurthi/osm.json'),
  kurmannapalem: () => import('../kurmannapalem/osm.json'),
  duvvada: () => import('../duvvada/osm.json'),
  anakapalle: () => import('../anakapalle/osm.json'),
  bheemunipatnam: () => import('../bheemunipatnam/osm.json'),
  madhavadhara: () => import('../madhavadhara/osm.json'),
  marripalem: () => import('../marripalem/osm.json'),
  hbcolony: () => import('../hbcolony/osm.json'),
  kommadi: () => import('../kommadi/osm.json'),
  waltair: () => import('../waltair/osm.json'),
  pmpalem: () => import('../pmpalem/osm.json'),
  poornamarket: () => import('../poornamarket/osm.json'),
  asilmetta: () => import('../asilmetta/osm.json'),
  dabagardens: () => import('../dabagardens/osm.json'),
  pedagantyada: () => import('../pedagantyada/osm.json'),
  malkapuram: () => import('../malkapuram/osm.json'),
  ithills: () => import('../ithills/osm.json'),
  prahaladapuram: () => import('../prahaladapuram/osm.json'),
  dayalnagar: () => import('../dayalnagar/osm.json'),
  araku: () => import('../araku/osm.json'),
}

type Built = ReturnType<typeof makeOsmDistrict>
const loaded = new Map<string, Built>()
/**
 * How many built worlds stay in memory.
 *
 * Every district ever visited used to be kept forever so a return would be instant, and the price
 * was a tab that got fatter and slower with every switch: measured on 9b4b1c9, six switches took
 * 17.0 s, 34.2 s, 57.8 s, 67.0 s, 82.5 s and 59.0 s while the heap climbed from 264 MB to 610 MB and
 * never came back down. Keeping the district on screen and the one before it covers the only case
 * that matters (going back where you came from); everything older is rebuilt on demand.
 */
const MAX_RESIDENT = 2
/**
 * What a return visit costs, measured 29 Dec on build 081d49d, district nad:
 *
 * A district still inside this cap comes back instantly - the built world is reused and nothing is
 * compiled. A district that has been evicted pays the whole build again, and with it every shader
 * program: the renderer held 72-75 programs in nad, 46 in siripuram, and 73 again on returning to
 * nad, because the programs die with the materials they belong to.
 *
 * Two things to know before trying to make that cheaper:
 *
 * 1. Programs are created as geometry mounts, not all at once. Measured on the same build: 46
 *    programs at 30 s into the load, 72-75 by about a minute, still climbing as the district
 *    streamed in. Anything that compiles once at the start - renderer.compileAsync was tried and
 *    reverted - cannot cover a set that keeps growing behind it. Compile per mount, or not at all.
 *
 * 2. The programs are not one shader wearing hats. Steady state in nad: 36 physical, 14 basic, 9
 *    depth, and a tail of one- and two-off custom shaders. The physical family varies across 107
 *    cache-key positions, mostly texture and colour-space flags rather than a single boolean, so
 *    merging them is a materials job in the district build and not a free win.
 */
const resident: string[] = []
function remember(slug: string, built: Built) {
  loaded.set(slug, built)
  const at = resident.indexOf(slug)
  if (at >= 0) resident.splice(at, 1)
  resident.push(slug)
  while (resident.length > MAX_RESIDENT) {
    const gone = resident.shift()
    if (gone) loaded.delete(gone)
  }
}
export const getOsm = (slug: string) => loaded.get(slug)
/**
 * The download in flight, per slug. A prefetch and a tap used to start two imports of the same chunk
 * and neither knew about the other: measured on the live build, two of twelve fresh-session first
 * entries failed with "The city did not finish loading" and every retry worked. One promise per
 * slug means the tap waits on the prefetch instead of racing it, and a failed prefetch is dropped
 * rather than cached, so the tap's own attempt is a fresh request.
 */
const inflight = new Map<string, Promise<unknown>>()

/**
 * Hold a district in memory while it is being activated. The cap keeps two worlds; without this the
 * one being switched to could be evicted between its load and its activation by a prefetch of
 * another, and the switch would then fail silently - the visitor stays where they were with no error.
 */
export function pinDistrict(slug: string) {
  const at = resident.indexOf(slug)
  if (at >= 0) {
    resident.splice(at, 1)
    resident.push(slug)
  }
}

export async function prefetchOsm(slug: string): Promise<void> {
  if (!isOsmSlug(slug) || loaded.has(slug)) return
  let p = inflight.get(slug)
  if (!p) {
    p = LOADERS[slug]().catch((e: unknown) => {
      inflight.delete(slug)
      throw e
    })
    inflight.set(slug, p)
  }
  await p
}

export async function loadOsm(slug: string): Promise<void> {
  if (!isOsmSlug(slug) || loaded.has(slug)) return
  // QA: opening a second district took nineteen seconds on the live build, and the file is 395 KB,
  // so the time is not the download. These four stamps split the import from the build.
  const qa = typeof window !== 'undefined' ? (((window as unknown as Record<string, unknown>).__t as Record<string, number>) ||= {}) : null
  if (qa) qa.osmImportStart = performance.now()
  // Wait for a prefetch already in flight rather than starting a second import of the same chunk;
  // if that one failed, its entry is gone and this is a fresh request.
  let m: { default: unknown }
  try {
    await prefetchOsm(slug)
    const p = inflight.get(slug)
    m = (await (p ?? LOADERS[slug]())) as { default: unknown }
  } catch {
    m = await LOADERS[slug]()
  }
  inflight.delete(slug)
  if (qa) qa.osmImportEnd = performance.now()
  // A zone ships its own block plan: Dwaraka Nagar has shop names, levels, the park and the bus
  // station; Jagadamba Junction has the cinema fascia and the bus bay the photographs show.
  const zone =
    slug === 'dwarakanagar'
      ? (await import('../dwarakanagar/zone')).DWARAKA_ZONE
      : slug === 'jagadamba'
        ? (await import('../jagadamba/zone')).JAGADAMBA_ZONE
        : undefined
  if (qa) qa.osmMakeStart = performance.now()
  remember(slug, makeOsmDistrict(slug as DistrictId, m.default, LABELS[slug], zone))
  if (qa) qa.osmMakeEnd = performance.now()
}
