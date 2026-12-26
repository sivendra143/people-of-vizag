'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { BootGuard } from '@/game/BootGuard'
import { bootState } from '@/game/boot'
import BootIntro from './BootIntro'
import { TimingReadout } from '@/game/hud/TimingReadout'

// WebGL world is client-only. Until it loads, the boot screen shows the intro's title in the same spot,
// so it reads as one screen; it's also the page's text for search engines (the game itself is a canvas).
const Game = dynamic(() => import('@/game/Game'), {
  ssr: false,
  // The intro is BootIntro's job now, and it is in this chunk rather than behind the dynamic import.
  // Anything painted here would sit on top of it (later sibling, fixed position), so this stays empty.
  loading: () => null,
})

/**
 * Three.js stays off the first screen: the title, tagline and button paint from this chunk, and the
 * world is fetched when the visitor presses (the press is kept by `requestEnter`) or after WATCH_S
 * seconds of watching.
 *
 * What would otherwise download at mount is the world itself: 429 KB of renderer on the wire, in
 * front of a title screen that needs none of it. The still behind the title is a render of the same
 * place at the same in-world hour, so the handover is invisible.
 */
const DEFER = (() => {
  if (typeof window === 'undefined') return false
  const q = new URLSearchParams(window.location.search)
  // `?defer3d=0` is the way back to the old behaviour: the world is fetched at mount.
  if (q.get('defer3d') === '0') return false
  // QA and screenshot paths ask for the city itself and must never be left on the title card:
  // ?enter walks in, ?hud=off drops the title for a plate, ?walkers and ?comp probe the world.
  if (q.has('enter') || q.get('hud') === 'off' || q.has('walkers') || q.has('comp')) return false
  return true
})()
/** How long a visitor who only watches waits before the world is fetched anyway. `&watch=<seconds>`
 *  exists so the still first screen can be photographed without racing the fallback. */
const WATCH_S = (() => {
  if (typeof window === 'undefined') return 6
  const n = Number(new URLSearchParams(window.location.search).get('watch'))
  return Number.isFinite(n) && n >= 0 ? n : 6
})()

/** A wire that cannot afford the world in the background. navigator.connection is Chrome-only, so
 *  where it is missing the old behaviour stands and nothing regresses on a browser that cannot tell. */
const SLOW_WIRE = (() => {
  if (typeof navigator === 'undefined') return false
  const c = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (!c) return false
  if (c.saveData) return true
  const t = c.effectiveType ?? ''
  return t === 'slow-2g' || t === '2g' || t === '3g'
})()

export default function GameClient() {
  // Mounted from an effect, not from the initial state: the server renders this shell too, and a
  // flag read at module scope differs between the two, which is a hydration mismatch waiting to
  // happen. One effect tick costs nothing and cannot disagree with the server.
  const [mountGame, setMountGame] = useState(false)
  useEffect(() => {
    if (!DEFER) {
      setMountGame(true)
      return
    }
    const press = setInterval(() => {
      if (bootState.enterRequested) setMountGame(true)
    }, 150)
    // On a slow wire the world is not mounted until she presses. The still behind the title is the same
    // place at the same in-world hour, so nothing looks missing, and 1.7 MB of models and textures stay
    // off her phone until she asks for them. Fast connections keep the six-second fallback.
    let watch: ReturnType<typeof setTimeout> | undefined
    if (!SLOW_WIRE) watch = setTimeout(() => setMountGame(true), WATCH_S * 1000)
    return () => {
      clearInterval(press)
      clearTimeout(watch)
    }
  }, [])
  // Warm the world chunk while the title is on screen. The press is the moment that matters: if
  // the 429 KB is still coming down then, the visitor stands in front of a button that looks dead.
  // Idle, after the first screen has painted, it competes with nothing; a visitor who never presses
  // still gets it, and the WATCH_S fallback would have fetched it anyway. The import is the same
  // specifier as the dynamic() above, so the press joins the fetch already in flight.
  useEffect(() => {
    // Nothing to warm on a slow wire: the press imports the world directly, behind the loader line.
    if (!DEFER || SLOW_WIRE) return
    let warmed = false
    const warm = () => {
      if (warmed) return
      warmed = true
      void import('@/game/Game')
    }
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    // Not until the title card has its own bytes. An idle callback with a 2.5 s timeout fires while the
    // fonts and the still are still coming down, so 1.5 MB of world chunk competes with the screen it
    // is meant to sit behind, and on a phone that is the difference between the title card appearing
    // and the phone feeling stuck. After load, the world warms into an idle slot and nobody waits.
    let idleId = 0
    // setTimeout is the DOM's here, but the file is typechecked with the Node globals in scope too,
    // where it hands back a Timeout object; keep the type honest instead of assuming a number.
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      if (w.requestIdleCallback) idleId = w.requestIdleCallback(warm, { timeout: 4000 })
      else timer = setTimeout(warm, 1500)
    }
    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })
    return () => {
      w.cancelIdleCallback?.(idleId)
      clearTimeout(timer)
      window.removeEventListener('load', schedule)
    }
  }, [])
  // BootGuard sits beside the dynamic import, not inside it: when the game's chunk is the thing that
  // 404s after a deploy, the guard is what is still running to recover the page.
  return (
    <>
      <BootGuard />
      {/* Outside the HUD on purpose: the HUD only mounts once the visitor is in, and ?timing=1 has to
          be readable on the title screen too, which is where a phone measurement gets taken. */}
      <TimingReadout />
      {/* first chunk: the title screen, usable before the world has downloaded */}
      <BootIntro />
      {mountGame && <Game />}
    </>
  )
}
