'use client'

import { useEffect, useState } from 'react'

/**
 * ?timing=1 — the page reports its own load numbers, in the corner, on whatever device it is opened
 * on. The harness this project is measured in has no CPU or network throttling, so a phone number
 * can only come from a phone: this is how one gets taken without a laptop in the loop.
 *
 * Three numbers, all from window.__t: document ready, the first drawn frame, and press to playable.
 * It waits for the last of them and then prints once; it does not poll, so it costs nothing after.
 */
export function TimingReadout() {
  const [lines, setLines] = useState<string[] | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const on = new URLSearchParams(window.location.search).get('timing') === '1'
    if (!on) return
    let stop = false
    const t0 = performance.now()
    const tick = () => {
      if (stop) return
      const t = ((window as unknown as Record<string, unknown>).__t as Record<string, number> | undefined) || {}
      // Print as soon as the world has drawn; the press line fills in when the visitor presses.
      // Waiting for both meant a visitor who never pressed saw nothing at all.
      if (t.firstFrame) {
        const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
        // Bytes actually transferred for this load. transferSize is 0 for anything the browser had
        // cached, so encodedBodySize stands in there: the total is what came down the wire, cache
        // included, and the readout says which it is.
        let bytes = (nav?.transferSize ?? 0) || (nav?.encodedBodySize ?? 0)
        let cached = 0
        for (const e of performance.getEntriesByType('resource') as PerformanceResourceTiming[]) {
          const n = e.transferSize || 0
          if (n) bytes += n
          else if (e.encodedBodySize) {
            bytes += e.encodedBodySize
            cached += 1
          }
        }
        setLines([
          `ready ${Math.round(nav?.domContentLoadedEventEnd ?? 0)} ms`,
          `world ${Math.round(t.firstFrame)} ms`,
          t.enter && t.press ? `press to play ${Math.round(t.enter - t.press)} ms` : 'press to play —',
          `${Math.round(bytes / 1024)} KB${cached ? ` (${cached} cached)` : ''}`,
        ])
        // keep polling until the press lands, then stop
        if (t.enter) return
        requestAnimationFrame(tick)
        return
      }
      if (performance.now() - t0 > 30000) return
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    return () => {
      stop = true
    }
  }, [])

  if (!lines) return null
  return (
    <div className="timing-readout" aria-live="polite">
      {lines.map((l) => (
        <div key={l}>{l}</div>
      ))}
    </div>
  )
}
