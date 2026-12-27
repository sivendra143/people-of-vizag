/**
 * The district's stand table, with stands that do not belong to the district taken out.
 *
 * stands.json is keyed by district, but 74 of its entries across four districts sit thousands of
 * metres outside the district they are filed under: Apollo Pharmacy Sagar Nagar at 3614, -5870 in a
 * district a kilometre across, and Bank of Baroda in Dwaraka Nagar sharing the exact point 1591.0,
 * -3314.4 with Bank of Baroda PBB Seethammadhara in Siripuram. Every place distance and bearing a
 * visitor reads is measured from that point, so a place that landed on one of them reports a distance
 * that belongs to another part of the city, and two places that landed on the same point report the
 * same number and the same bearing. That is the "six Apollo branches all 376 m West" report.
 *
 * The filter runs at load rather than rewriting the file: a stand more than 1.5 km from the district's
 * own median stand is not a stand in this district, and the row falls back to having no stand, which
 * every caller already handles, instead of pointing at somewhere the visitor cannot go.
 */
export type Stand = { x: number; z: number; px?: number; pz?: number; gen?: { rule: string; d: number; gap: number | null; build: string } }

const LIMIT = 1500
/** How far outside a district's own place footprint a stand may sit and still be its stand. */
const FOOTPRINT_MARGIN = 250
export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number }
const bounds = new Map<string, Bounds>()
const cache = new Map<string, Record<string, Stand>>()

/**
 * Give the loader the district's own footprint, taken from the positions of the places it lists.
 * Called once the register rows are known; the cache is cleared because the filter depends on it.
 */
export function setDistrictBounds(district: string, b: Bounds): void {
  const had = bounds.get(district)
  if (had && had.minX === b.minX && had.maxX === b.maxX && had.minZ === b.minZ && had.maxZ === b.maxZ) return
  bounds.set(district, b)
  cache.delete(district)
}

export function districtStands<T extends Stand>(district: string, table: Record<string, T> | undefined): Record<string, T> {
  if (!table) return {}
  const hit = cache.get(district)
  if (hit) return hit as Record<string, T>
  const pts = Object.values(table).filter((s) => Number.isFinite(s.x) && Number.isFinite(s.z))
  if (pts.length < 4) {
    const all = { ...table }
    cache.set(district, all)
    return all
  }
  const xs = pts.map((s) => s.x).sort((a, b) => a - b)
  const zs = pts.map((s) => s.z).sort((a, b) => a - b)
  const mx = xs[Math.floor(xs.length / 2)]
  const mz = zs[Math.floor(zs.length / 2)]
  const box = bounds.get(district)
  const out: Record<string, T> = {}
  let dropped = 0
  for (const [k, s] of Object.entries(table)) {
    if (!Number.isFinite(s.x) || !Number.isFinite(s.z)) { dropped++; continue }
    // Two tests, and the footprint wins where we have it. The radius was the only test for a while,
    // and in a rebuilt district wider than 3 km it deleted good stands: Rushikonda lost 65 of them,
    // every one 1.5 to 2 km from the median, which is inside the district and outside the radius.
    // The footprint is the district's own register positions with a margin, so a stand at the edge of
    // the district survives and a stand filed under the wrong district still does not.
    const inside = box
      ? s.x >= box.minX - FOOTPRINT_MARGIN && s.x <= box.maxX + FOOTPRINT_MARGIN &&
        s.z >= box.minZ - FOOTPRINT_MARGIN && s.z <= box.maxZ + FOOTPRINT_MARGIN
      : Math.hypot(s.x - mx, s.z - mz) <= LIMIT
    if (inside) out[k] = s
    else dropped++
  }
  // Loud, once per district: a stand in the wrong frame must not become a plausible distance.
  if (dropped) console.error(`[frames] ${district}: dropped ${dropped} stands outside the district (${box ? 'its own footprint' : `more than ${LIMIT} m from its median stand`})`)
  cache.set(district, out as Record<string, Stand>)
  return out
}

/**
 * Generated stands, from a run of the stand generator against the live world.
 *
 * A generated stand is a fallback, never a replacement: `standFor` asks the hand-placed table first
 * and only calls here when that table has nothing for the name. Each entry is [x, z, road], where road
 * is the distance to the nearest OSM road centreline in the district's own data - a footpath recorded
 * separately in OSM is not counted, which is why the number travels with the row rather than being
 * recomputed by whoever reads it.
 */
import generated from '../districts/osmkit/stands-generated.json'

const GEN_BUILD = 'gen-2026-12-20'
const genCache = new Map<string, Record<string, [number, number, number]>>()

function genTable(district: string): Record<string, [number, number, number]> {
  const hit = genCache.get(district)
  if (hit) return hit
  const all = generated as unknown as Record<string, Record<string, [number, number, number]> | string>
  const t = all[district]
  const out = t && typeof t === 'object' ? t : {}
  genCache.set(district, out)
  return out
}

export function generatedStand(district: string, name: string): Stand | null {
  const e = genTable(district)[name.toLowerCase().replace(/[^a-z0-9]+/g, '')]
  if (!e || !Number.isFinite(e[0]) || !Number.isFinite(e[1])) return null
  return { x: e[0], z: e[1], gen: { rule: 'generated: nearest walkable ground with a clear sight line to the place', d: 0, gap: null, build: GEN_BUILD } }
}
