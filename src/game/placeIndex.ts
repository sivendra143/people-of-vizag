// The extra places for a district, fetched only when asked for and kept for the session.
//
// These files are Overture's named places inside the district's box, with the position the source
// publishes, converted by the district's own projection.
//
//   - never fetched until asked, and only for the district asked about
//   - cached for the session after the first fetch, so asking twice costs nothing
//   - never blocks: the rows that are already local draw first, these arrive behind them
import { withBasePath } from './districts/city/basePath'

/** name, category, x east, z south, in the district's own metres. */
export type ExtraPlace = [string, string, number, number]

type Entry = { state: 'loading' | 'ok' | 'failed'; rows: ExtraPlace[] }

const cache = new Map<string, Entry>()

export function extraPlaces(district: string): ExtraPlace[] {
  return cache.get(district)?.rows ?? []
}

/** Ask once. A failed fetch is remembered too, so a flaky network cannot become a request loop. */
export function ensureExtraPlaces(district: string, onDone?: () => void): void {
  if (!district || cache.has(district)) return
  cache.set(district, { state: 'loading', rows: [] })
  fetch(withBasePath(`/places/${district}.json`))
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((data: unknown) => {
      const rows = Array.isArray(data)
        ? (data as ExtraPlace[]).filter((r) => Array.isArray(r) && r.length >= 4 && Number.isFinite(r[2]) && Number.isFinite(r[3]))
        : []
      cache.set(district, { state: 'ok', rows })
      onDone?.()
    })
    .catch(() => {
      cache.set(district, { state: 'failed', rows: [] })
      onDone?.()
    })
}
