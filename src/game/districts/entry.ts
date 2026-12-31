import { DISTRICTS, districtInfo, type DistrictId } from './registry'

/** Only published, built districts can be selected by URL or through a portal. */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

export function resolveDistrict(requested: string | null): DistrictId {
  if (!requested) return 'rkbeach'
  // Exact ids first, then the same thing normalised: "araku-valley" and "Araku Valley" are the same
  // place to a visitor who typed or shared a link, and an exact-match lookup dropped both of them at
  // RK Beach - the splash named one district and the world delivered another.
  const want = norm(requested)
  const built = DISTRICTS.filter((d) => d.built)
  const hit =
    built.find((d) => d.id === requested) ??
    built.find((d) => norm(d.id) === want) ??
    built.find((d) => norm(districtInfo(d.id).title) === want) ??
    // last resort: a prefix in either direction, so "arakuvalley" finds "araku" and "rk" finds nothing
    built.find((d) => norm(d.id).startsWith(want) || want.startsWith(norm(d.id)))
  return hit?.id ?? 'rkbeach'
}

export function entryTitle(id: DistrictId): string {
  return id === 'cityvizag' ? 'VIZAG CITY · JAGADAMBA JUNCTION' : districtInfo(id).title
}
