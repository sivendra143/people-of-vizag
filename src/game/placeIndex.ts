// The extra places for a district, fetched only when the panel opens and kept for the session.
//
// These files are Overture's named places inside the district's box, with the position the source
// publishes, converted by the district's own projection. They are not the curated list: they are what
// is actually there, so a visitor standing on a street can find the shop in front of them.
//
// Three rules, all of them about not making the panel worse than it was:
//   - never fetched until the panel is opened, and only for the district opened
//   - cached for the session after the first fetch, so opening the panel again costs nothing
//   - never blocks the panel: the rows that are already local draw first, these arrive behind them
import { withBasePath } from './districts/city/basePath'

/** name, category, x east, z south, in the district's own metres. */
export type ExtraPlace = [string, string, number, number]

type Entry = { state: 'loading' | 'ok' | 'failed'; rows: ExtraPlace[] }

const cache = new Map<string, Entry>()

/** What is already in hand for this district. Empty until the fetch lands, and that is not an error. */
export function extraPlaces(district: string): ExtraPlace[] {
  return cache.get(district)?.rows ?? []
}

export function extraState(district: string): 'idle' | 'loading' | 'ok' | 'failed' {
  return cache.get(district)?.state ?? 'idle'
}

/** Ask once. A failed fetch is remembered too, so a flaky network cannot become a request loop. */
export function ensureExtraPlaces(district: string, onDone?: () => void): void {
  if (!district || cache.has(district)) return
  cache.set(district, { state: 'loading', rows: [] })
  const url = withBasePath(`/places/${district}.json`)
  fetch(url)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((data: unknown) => {
      const rows = Array.isArray(data) ? (data as ExtraPlace[]).filter((r) => Array.isArray(r) && r.length >= 4 && Number.isFinite(r[2]) && Number.isFinite(r[3])) : []
      cache.set(district, { state: 'ok', rows })
      onDone?.()
    })
    .catch(() => {
      cache.set(district, { state: 'failed', rows: [] })
      onDone?.()
    })
}
