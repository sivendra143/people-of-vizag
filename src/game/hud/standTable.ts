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
const cache = new Map<string, Record<string, Stand>>()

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
  const out: Record<string, T> = {}
  let dropped = 0
  for (const [k, s] of Object.entries(table)) {
    if (!Number.isFinite(s.x) || !Number.isFinite(s.z) || Math.hypot(s.x - mx, s.z - mz) <= LIMIT) out[k] = s
    else dropped++
  }
  // Loud, once per district: a stand in the wrong frame must not become a plausible distance.
  if (dropped) console.error(`[frames] ${district}: dropped ${dropped} stands more than ${LIMIT} m from the district's own median stand`)
  cache.set(district, out as Record<string, Stand>)
  return out
}
