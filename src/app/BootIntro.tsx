'use client'

import { IntroBackdrop } from '@/game/hud/IntroBackdrop'
import { INTRO_NOTE, INTRO_TAGLINE } from '@/game/hud/introCopy'
import { bootState, requestEnter } from '@/game/boot'
import { useEffect, useState } from 'react'
import { LoaderLine } from '@/game/hud/LoaderLine'
import { PLACE_CARDS } from '@/game/hud/placeCards'

/**
 * The intro, in the first chunk.
 *
 * Why this exists: the world is 7.5 MB of JavaScript and the intro used to live inside it, so the
 * first screen anyone saw was the dynamic import's "LOADING VIZAG…" fallback for however long that
 * took. Measured on a 13 Mbit/s connection, the button appeared at 11.82 s. Nothing about a title
 * screen needs three.js.
 *
 * This renders the same markup and the same classes as the world's own Intro, so the handover is
 * invisible: it sits underneath, and it unmounts only when the world's intro is ready to show its
 * own button. If the visitor presses the button before the world is up, the press is kept
 * (`enterRequested`) and the world goes straight in as soon as it can, which is what makes the
 * button usable at two seconds rather than merely visible.
 *
 * The label is "ENTER THE CITY" rather than a district name: this shell cannot know which district
 * a returning member lives in without loading the world's data, and a wrong name would be worse
 * than a plain one. The world's intro takes over with the real name.
 */
/** The same test GameClient uses: a wire that cannot afford the world in the background. On that wire
 *  the world only mounts when somebody presses, so this screen must offer a real button - and it must
 *  say what pressing costs, because pressing is what downloads the city. */
const SLOW_WIRE = (() => {
  if (typeof navigator === 'undefined') return false
  const c = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (!c) return false
  if (c.saveData) return true
  const t = c.effectiveType ?? ''
  return t === 'slow-2g' || t === '2g' || t === '3g'
})()

export default function BootIntro() {
  // Polled rather than subscribed. The subscription was written correctly and still did not
  // re-render this component: the flag read true on window, three subscribers were registered, and
  // the shell stayed on screen with the city behind it. A 400 ms read of the same flag cannot fail
  // that way, and this is the door to the whole product.
  // One owner of the intro slot. The world's own Intro renders as soon as the world's React tree
  // mounts, which is long before the world is *ready*, so waiting for worldReady left both screens
  // on at once: at 1 s and at 2 s the DOM held two .intro-bottom blocks and the boot placeholder's
  // "loading the city" sat in the tagline slot under the real tagline. This shell now yields the
  // moment the real intro exists, so there is never a second copy underneath.
  const [taken, setTaken] = useState(false)
  const [worldReady, setWorldReady] = useState(() => bootState.worldReady)
  const [enterRequested, setEnterRequested] = useState(() => bootState.enterRequested)
  useEffect(() => {
    // Handover, observed rather than polled: a MutationObserver runs before the browser paints the
    // mutation that added the real intro, so the two screens cannot both be painted in one frame.
    const check = () => {
      if (!document.querySelector('.intro:not(.intro--boot)')) return
      // Hidden in the DOM as well as in state: the state change lands on React's next render, and a
      // single frame with both screens painted is still a second copy. This runs before paint.
      const root = document.querySelector('.intro--boot') as HTMLElement | null
      if (root) root.style.display = 'none'
      setTaken(true)
    }
    const mo = new MutationObserver(check)
    mo.observe(document.body, { childList: true, subtree: true })
    check()
    return () => mo.disconnect()
  }, [])
  useEffect(() => {
    const t = setInterval(() => {
      setWorldReady(bootState.worldReady)
      setEnterRequested(bootState.enterRequested)
    }, 400)
    return () => clearInterval(t)
  }, [])

  if (worldReady || taken) return null
  // QA: ?hud=off drops the title card for the screenshot rig, exactly as the world's intro does
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('hud') === 'off') return null
  return (
    <div className="intro intro--boot">
      <IntroBackdrop />
      <div className="intro-tag slant"><span className="unslant">CITY PREVIEW</span></div>
      {/* The same flow column the world's intro uses. Without it this screen's title and button
          were laid out by nothing at all: at 390 the title sat at the top left with its right edge
          under the credit strip and the temperature pill, and the button landed on the mission
          card. One column definition for both screens is also what makes the handover invisible,
          which is the whole point of this shell. */}
      <div className="intro-bottom">
      <div className="intro-title">
        <div className="intro-kicker">PEOPLE OF</div>
        <h1>VIZAG</h1>
        <p>{INTRO_TAGLINE}</p>
          <p className="intro-note">{INTRO_NOTE}</p>
      </div>
      {/* The city's own places, in type, not pictures: we hold no photographs of any of them and
          will not borrow any. They cost a few kilobytes of HTML and no requests, which is the only
          reason a landing that shows the city can still be the fast thing a door used to be. */}
      <div className="intro-places" aria-label="Places in the city" style={{
        display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 6, marginBottom: 14,
        scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch',
      }}>
        {PLACE_CARDS.map((c) => (
          <div key={c.name} style={{
            flex: '0 0 auto', minWidth: 132, maxWidth: 168, padding: '10px 12px',
            borderRadius: 10, background: 'rgba(12,13,20,.72)',
            border: '1px solid rgba(255,196,60,.35)',
          }}>
            <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '.02em', color: '#fff', lineHeight: 1.25 }}>
              {c.name}
            </div>
            <div style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: '#ffc43c', marginTop: 4 }}>
              {c.kind}
            </div>
            <div style={{ fontSize: 10, color: '#9a9aa6', marginTop: 2 }}>{c.area}</div>
          </div>
        ))}
      </div>

      <div className="intro-cta">
        {SLOW_WIRE && !enterRequested ? (
          <>
            {/* A slow wire gets a real door, because on a slow wire nothing else will open the city:
                GameClient skips its auto-mount and waits for this press. It says what the press costs
                rather than pretending the wait is the same as being stuck. */}
            <button className="btn-primary slant" onClick={requestEnter} autoFocus>
              <span className="unslant">ENTER ▸</span>
            </button>
            <p className="intro-touch-line">
              Tap ENTER to step onto RK Beach.
            </p>
          </>
        ) : (
          /* On a wire that can carry the world, no button is painted before the city can be entered:
             a door that appears, vanishes and comes back was the first thing two testers saw. What is
             shown is the work, moving, in the same place the door will appear. */
          <div className="loader slant" role="status" aria-live="polite">
            <div className="loader-fill" style={{ width: '40%', animation: 'warp-load 1.2s cubic-bezier(0.6, 0, 0.4, 1) infinite' }} />
            <span className="loader-label">PREPARING THE CITY…</span>
          </div>
        )}
      </div>
      </div>
    </div>
  )
}
