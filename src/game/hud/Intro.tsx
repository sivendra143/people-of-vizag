'use client'

import { isTouch } from '../device'

import { IntroBackdrop } from './IntroBackdrop'
import { ENTRY_DISTRICT, QA_DISTRICT } from '../districts'
import { useEffect, useState } from 'react'
import { INTRO_NOTE, INTRO_TAGLINE } from './introCopy'
import { entryTitle } from '../districts/entry'
import { requestLook } from '../player/input'
import { useProgress } from '@react-three/drei'
import { useGame } from '../store'
import { useDirectory } from '../people/directory'
import { homeDistrict } from '../districts/registry'
import { useAccess } from '../access'
import { useOnboarding } from '../onboarding'
import { clearEnterRequest, useBootFlag } from '../boot'

/** Title screen over a slow cinematic orbit of the block. */
export function Intro() {
  const phase = useGame((s) => s.phase)
  // `ready` is the strict signal - the loading manager is idle, every texture is in - and it is what
  // a capture must wait for. The button does not need it: the district has already drawn its first
  // frame by the time the title card is up, so waiting for the last texture kept the visitor on a
  // disabled ENTER for up to eighteen seconds on a cold load. `streetReady` lets them in as soon as
  // there is a street to stand on; anything still arriving pops in behind them.
  const fullReady = useGame((s) => s.ready)
  const streetReady = useGame((s) => s.streetReady)
  // The button appears when it always did - as soon as there is a street - but it does not open the
  // door until the shader compile has finished. Pressing ENTER in the middle of that compile is what
  // produced a live city with no controls for twenty-four seconds on a slow wire: the press mounted the
  // HUD and then the main thread went away to link programs, so nothing could paint it. The visitor
  // waited at the title instead, where a button that says it is finishing reads as waiting rather than
  // as broken. `compileWaited` is the belt: if the compile never reports back, the door opens anyway
  // after fifteen seconds rather than keeping anyone out for good.
  const compiling = useGame((s) => s.compiling)
  const shown = fullReady || streetReady
  const [compileWaited, setCompileWaited] = useState(false)
  useEffect(() => {
    if (!compiling) {
      setCompileWaited(false)
      return
    }
    const t = setTimeout(() => setCompileWaited(true), 15000)
    return () => clearTimeout(t)
  }, [compiling])
  const ready = shown && (!compiling || compileWaited)
  const enter = useGame((s) => s.enter)
  const me = useDirectory((s) => s.me)
  const { active, loaded, total, progress } = useProgress()
  const [entering, setEntering] = useState(false)

  const [entryError, setEntryError] = useState(false)
  const target = me && !QA_DISTRICT ? homeDistrict(me.location) : ENTRY_DISTRICT
  const title = entryTitle(target)
  const pct = ready ? 100 : Math.min(99, Math.round(progress))
  // invite landing (?invite=CODE): check the code while the city loads, greet them with who vouched
  const linkCode = useAccess((s) => s.linkCode)
  const codeState = useAccess((s) => s.codeState)
  const inviter = useAccess((s) => s.inviter)
  const invited = !me && !!linkCode && codeState === 'ok' && !!inviter

  useEffect(() => {
    const a = useAccess.getState()
    if (!a.linkCode || useDirectory.getState().me) return
    useAccess.setState({ code: a.linkCode })
    void a.checkCode()
  }, [])

  // QA: ?enter walks straight into the city, so a screenshot rig never has to click. A press on the
  // boot intro's button before the world was up counts the same way: it is a real press, kept, and
  // honoured here through the same start() a click uses rather than a second entry path.
  const earlyEnter = useBootFlag('enterRequested')
  const autoEnter = earlyEnter || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('enter'))
  useEffect(() => {
    if (!autoEnter || !ready) return
    const t = setTimeout(() => {
      clearEnterRequest()
      void start()
    }, 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoEnter, ready])

  const start = async () => {
    if (!ready || entering) return
    // QA: the press. Everything on the press path is stamped against this.
    if (typeof window !== 'undefined') {
      const qa = (((window as unknown as Record<string, unknown>).__t as Record<string, number>) ||= {})
      qa.press = performance.now()
    }
    setEntryError(false)
    setEntering(true)
    const landing = useGame.getState().setDistrict(target)
    requestLook() // still inside the click, so the browser grants the mouse
    // Bounded: if the district load stalls - a request blocked, a tile that never arrives - the
    // visitor must not be left on a button that appears to do nothing. Twelve seconds, then words.
    // The budget used to be twelve seconds, and a district switch legitimately takes twenty to sixty:
    // every slow success was reported as a failure, the card cleared and the visitor was left on the
    // map they started on, which reads exactly like "it switched and then went back". Wait for the
    // real outcome, and give a stalled load a budget that a real one cannot exceed.
    const ok = await Promise.race([landing, new Promise<boolean>((r) => setTimeout(() => r(false), 120000))])
    if (!ok) {
      setEntering(false)
      setEntryError(true)
      return
    }
    enter()
  }

  // straight into the gate, on the code step with the ✓ already showing
  const accept = () => {
    if (!ready) return
    enter()
    useOnboarding.getState().setStep(0)
    useGame.getState().startCreate()
  }

  // QA: ?hud=off drops the title card, so a screenshot rig sees the city itself.
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('hud') === 'off') return null
  if (phase !== 'intro') return null
  return (
    <div className={`intro${ready ? ' intro--ready' : ''}`}>
      <IntroBackdrop />
      <div className="intro-tag slant">
        <span className="unslant">CITY PREVIEW</span>
      </div>
      {/* Title and call to action in one flow column, so the district label and the tagline can
          never land on top of each other at any width. Absolute boxes did exactly that at 390 px. */}
      <div className="intro-bottom">
      {invited ? (
        <div className="intro-title intro-title--invite">
          <div className="intro-kicker">YOU’RE INVITED</div>
          <h1>{inviter.name.split(' ')[0].toUpperCase()} INVITED YOU</h1>
          {inviter.role && <p className="intro-invite-role">{inviter.role}</p>}
          <p>Walk the city of designers and builders. When you’re ready, you go live — no review.</p>
        </div>
      ) : (
        <div className="intro-title">
          <div className="intro-kicker">PEOPLE OF</div>
          <h1>VIZAG</h1>
          <p>{INTRO_TAGLINE}</p>
          <p className="intro-note">{INTRO_NOTE}</p>
        </div>
      )}
      <div className="intro-cta">
        {entryError && (
          <p role="alert">
            The city did not finish loading.{' '}
            <button className="intro-later" onClick={start}>
              TRY AGAIN
            </button>
          </p>
        )}
        {entering ? (
          <div className="loader slant" role="status"><span className="loader-label">ENTERING {title}…</span></div>
        ) : !ready && shown ? (
          /* The street is up and the compile is running. The door is here, at the moment it has always
             appeared, but it says what it is waiting for and the dots move, so ten seconds of compile
             look like ten seconds of work instead of a frozen button. */
          <>
            <div className="intro-cta-district">{title}</div>
            <button className="btn-primary slant" disabled aria-busy="true">
              <span className="unslant">
                FINISHING THE CITY
                <span className="intro-wait-dots" aria-hidden>
                  <span>.</span>
                  <span>.</span>
                  <span>.</span>
                </span>
              </span>
            </button>
          </>
        ) : ready ? (
          invited ? (
            <>
              <button className="btn-primary slant" onClick={accept} autoFocus>
                <span className="unslant">ACCEPT INVITE ▸</span>
              </button>
              <button className="intro-later" onClick={start}>
                LOOK AROUND FIRST
              </button>
            </>
          ) : (
            <>
              {/* the district on the line above, the door on the button: one label, one door */}
              <div className="intro-cta-district">{title}</div>
              <button className="btn-primary slant" onClick={start} autoFocus>
                <span className="unslant">ENTER ▸</span>
              </button>
              {/* A phone visitor has no pointer lock and no keys: the three gestures are the whole
                  instruction they need, and they belong under the door, not in a menu. */}
              {isTouch && (
                <p className="intro-touch-line">Tap ENTER, drag to look around, and tap a person to say hello.</p>
              )}
            </>
          )
        ) : (
          <div className="loader slant" role="progressbar" aria-label="Loading the city" aria-valuenow={active && total > 0 ? pct : undefined}>
            {active && total > 0 && <div className="loader-fill" style={{ width: `${pct}%` }} />}
            <span className="loader-label">loading the city</span>
          </div>
        )}
      </div>
      </div>
    </div>
  )
}

/**
 * The still, kept on screen until the district has drawn its first frame.
 *
 * The intro unmounts on enter(), and the canvas underneath is blank for as long as the district
 * takes to compile: measured on 31 Dec, 9.18 s of shader compilation for 86 programs, after 11.5 s
 * of parse and execute. A visitor who pressed the button looked at an empty canvas for that whole
 * time. This keeps the same still the title used, fades it only once the district has finished
 * building and a frame has been drawn, and never stays longer than twelve seconds.
 */
export function EnterCurtain() {
  const phase = useGame((s) => s.phase)
  const [state, setState] = useState<'off' | 'on' | 'out'>('off')
  useEffect(() => {
    if (phase === 'intro') {
      setState('off')
      return
    }
    setState('on')
    const t0 = performance.now()
    let raf = 0
    let done = false
    const finish = () => {
      if (done) return
      done = true
      setState('out')
      setTimeout(() => setState('off'), 500)
    }
    const tick = () => {
      const t = ((window as unknown as Record<string, unknown>).__t as Record<string, number> | undefined) || {}
      if ((t.districtEnd && t.districtEnd > t0) || performance.now() - t0 > 12000) {
        requestAnimationFrame(() => requestAnimationFrame(finish))
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      done = true
      cancelAnimationFrame(raf)
    }
  }, [phase])
  if (state === 'off') return null
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        pointerEvents: 'none',
        opacity: state === 'out' ? 0 : 1,
        transition: 'opacity 0.45s ease',
      }}
    >
      <IntroBackdrop />
    </div>
  )
}
