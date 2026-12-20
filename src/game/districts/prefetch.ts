import type { DistrictId } from './registry'
import { isOsmSlug, prefetchOsm } from './osmkit/all'

/**
 * Warm a district's download without building or activating it.
 *
 * Measured on build ead48c5, ?district=jagadamba&enter: the whole setDistrict is 1,439 ms warm,
 * and 688 ms of that is the dynamic import of the district's own chunk. makeOsmDistrict is 46 ms
 * and activateDistrict is 0 ms, so a district builds once and caches. The nineteen seconds a first
 * visit sometimes takes is that chunk arriving cold, not the world being built: the same work,
 * 1.4 s to 19 s, spread only by the download.
 *
 * So the fix is a download, not a build: fetch the chunk while the visitor is reading the city
 * list, and never before the list is opened. Nothing here activates a district, touches the store
 * or loads three.js objects; it only asks the bundler for the file.
 */
const warmed = new Set<DistrictId>()
const running = new Map<DistrictId, Promise<unknown>>()

/**
 * Warm a chunk and forget the attempt if it fails. A prefetch that failed must not leave the
 * district marked warm, and its rejection must not escape: the visitor has not asked for anything
 * yet, so a dead prefetch is silence, and the tap that follows starts a clean request.
 */
function warm(id: DistrictId, load: () => Promise<unknown>): void {
  if (warmed.has(id) || running.has(id)) return
  const p = load().then(
    () => undefined,
    () => {
      warmed.delete(id)
      running.delete(id)
    },
  )
  running.set(id, p)
  void p
}

export function prefetchDistrict(id: DistrictId): void {
  if (warmed.has(id)) return
  warmed.add(id)
  if (id === 'cityvizag') {
    warm(id, () => import('./city/CityWorld'))
    return
  }
  if (id === 'hsr') {
    warm(id, () => import('./hsr/World'))
    return
  }
  if (id === 'koramangala') {
    warm(id, () => import('../world/World'))
    return
  }
  if (isOsmSlug(id)) {
    // Two files: the component that draws an OSM district, and that district's own data.
    warm(id, () => import('./osmkit/GenericWorld'))
    warm(id, () => prefetchOsm(id))
  }
}

/** Idle-time prefetch: the list is already on screen, so this must never compete with drawing it. */
export function prefetchWhenIdle(id: DistrictId): void {
  if (warmed.has(id)) return
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  if (ric) ric(() => prefetchDistrict(id), { timeout: 1200 })
  else setTimeout(() => prefetchDistrict(id), 200)
}
