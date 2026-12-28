// Parses a district's OSM extract off the main thread.
//
// Measured on build 814b142, DABAGARDENS cold: the dynamic import of the district chunk held the main
// thread for 7,221 ms while makeOsmDistrict took 143 ms. So the block is the download plus the
// module evaluation, and this worker is here to own both.
//
// It answers one request at a time: {id, url} in, {id, ok, raw, t} out. `t` is this worker's own
// timing, so the page can report the fetch and the parse separately from the transfer back.
self.onmessage = async (e) => {
  const { id, url } = e.data || {}
  if (typeof id !== 'number' || typeof url !== 'string') return
  try {
    const t0 = performance.now()
    const res = await fetch(url, { credentials: 'same-origin' })
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
    const txt = await res.text()
    const t1 = performance.now()
    const raw = JSON.parse(txt)
    const t2 = performance.now()
    self.postMessage({
      id,
      ok: true,
      raw,
      t: { fetch: t1 - t0, parse: t2 - t1, bytes: txt.length, postedAt: performance.now() },
    })
  } catch (err) {
    self.postMessage({ id, ok: false, err: String(err), t: { postedAt: performance.now() } })
  }
}
