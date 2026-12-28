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
 * Pin a district so the resident cap cannot evict the one being activated.
 *
 * The cap keeps the district on screen and the one before it. A switch into a district that was
 * already built but is third-oldest would have been evicted in the same tick it was asked for, and
 * the switch then rebuilt it. Pinning moves it to the back of the queue, which is where `remember`
 * puts it anyway, but doing it before the world mounts means nothing can evict it in between.
 */
export function pinDistrict(slug: string) {
  const at = resident.indexOf(slug)
  if (at >= 0) {
    resident.splice(at, 1)
    resident.push(slug)
  }
}
/**
 * The download in flight, per slug. A prefetch and a tap used to start two imports of the same chunk
 * and neither knew about the other: measured on the live build, two of twelve fresh-session first
 * entries failed with "The city did not finish loading" and every retry worked. One promise per
 * slug means the tap waits on the prefetch instead of racing it, and a failed prefetch is dropped
 * rather than cached, so the tap's own attempt is a fresh request.
 */
const inflight = new Map<string, Promise<unknown>>()

/**
 * The worker that parses a district's extract, and the requests waiting on it.
 *
 * Measured on 814b142, DABAGARDENS cold: 7,221 ms inside the dynamic import of the district chunk
 * against 143 ms in makeOsmDistrict, so the block is the download plus the module evaluation, not
 * the build. The worker fetches public/osm/<slug>.json and parses it there; the page gets the object
 * back and builds the district from it as it always did. The import in LOADERS stays as the fallback
 * for a browser with no worker and for a worker that cannot answer.
 */
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? ''
type Wait = { resolve: (raw: unknown) => void; reject: (e: unknown) => void; qa: Record<string, number> | null }
let worker: Worker | null = null
let workerBroken = false
let seq = 0
const waiting = new Map<number, Wait>()

const qaStamps = () =>
  typeof window !== 'undefined' ? ((((window as unknown as Record<string, unknown>).__t as Record<string, number>) ||= {})) : null

function getWorker(): Worker | null {
  if (worker || workerBroken) return worker
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null
  try {
    const w = new Worker(`${BASE}/osm-worker.js`)
    w.onmessage = (e: MessageEvent) => {
      const d = e.data as { id: number; ok: boolean; raw?: unknown; err?: string; t?: Record<string, number> }
      const wait = waiting.get(d.id)
      if (!wait) return
      waiting.delete(d.id)
      const now = performance.now()
      if (wait.qa && d.t) {
        // The worker's own numbers: the fetch and the parse, off this thread.
        wait.qa.osmWorkerFetch = d.t.fetch ?? 0
        wait.qa.osmWorkerParse = d.t.parse ?? 0
        wait.qa.osmWorkerBytes = d.t.bytes ?? 0
        // The transfer back, as its own number: from the worker's post to this handler. A dedicated
        // worker shares the page's time origin, so this is the structured clone and nothing else.
        wait.qa.osmTransfer = now - (d.t.postedAt ?? now)
      }
      if (d.ok) wait.resolve(d.raw)
      else wait.reject(new Error(d.err || 'the osm worker failed'))
    }
    w.onerror = (e) => {
      workerBroken = true
      const msg = (e as ErrorEvent).message || 'the osm worker errored'
      for (const [, wait] of waiting) wait.reject(new Error(msg))
      waiting.clear()
    }
    worker = w
    return w
  } catch {
    workerBroken = true
    return null
  }
}

function requestOsm(slug: string): Promise<unknown> {
  const w = getWorker()
  if (!w) return Promise.reject(new Error('no worker'))
  const qa = qaStamps()
  return new Promise((resolve, reject) => {
    const id = ++seq
    waiting.set(id, { resolve, reject, qa })
    w.postMessage({ id, url: `${BASE}/osm/${slug}.json` })
  })
}

export async function prefetchOsm(slug: string): Promise<void> {
  if (!isOsmSlug(slug) || loaded.has(slug)) return
  let p = inflight.get(slug)
  if (!p) {
    p = requestOsm(slug).catch((e: unknown) => {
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
  // so the time is not the download. These stamps split the import from the build.
  const qa = qaStamps()
  if (qa) qa.osmImportStart = performance.now()
  let raw: unknown
  try {
    // Wait for a prefetch already in flight rather than starting a second request for the same
    // district; if that one failed, its entry is gone and this is a fresh attempt.
    await prefetchOsm(slug)
    raw = await (inflight.get(slug) as Promise<unknown>)
  } catch {
    // No worker, or the worker could not get the file: take the bundled chunk the old way.
    raw = (await LOADERS[slug]()).default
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
  loaded.set(slug, makeOsmDistrict(slug as DistrictId, raw, LABELS[slug], zone))
  if (qa) qa.osmMakeEnd = performance.now()
}
