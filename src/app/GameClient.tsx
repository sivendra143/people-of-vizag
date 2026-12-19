'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { BootGuard } from '@/game/BootGuard'
import { bootState } from '@/game/boot'
import BootIntro from './BootIntro'

// WebGL world is client-only. Until it loads, the boot screen shows the intro's title in the same spot,
// so it reads as one screen; it's also the page's text for search engines (the game itself is a canvas).
const Game = dynamic(() => import('@/game/Game'), {
  ssr: false,
  // The intro is BootIntro's job now, and it is in this chunk rather than behind the dynamic import.
  // Anything painted here would sit on top of it (later sibling, fixed position), so this stays empty.
  loading: () => null,
})

/**
 * ?defer3d=1 keeps three.js off the first screen.
 *
 * The title, the tagline and the button already live in this chunk; what still downloads at mount is
 * the world itself, 429 KB of renderer on the wire. With the flag on, that download waits for the
 * visitor's press - the press is kept by `requestEnter`, so the world goes straight in - or for a
 * short delay, so someone who only watches still gets the city behind the title.
 *
 * Off by default. It changes what the intro is for the first seconds, and that is the owner's call.
 */
const DEFER =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('defer3d') === '1'
/** How long a visitor who only watches waits before the world is fetched anyway. `&watch=<seconds>`
 *  exists so the still first screen can be photographed without racing the fallback. */
const WATCH_S = (() => {
  if (typeof window === 'undefined') return 6
  const n = Number(new URLSearchParams(window.location.search).get('watch'))
  return Number.isFinite(n) && n >= 0 ? n : 6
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
    const watch = setTimeout(() => setMountGame(true), WATCH_S * 1000)
    return () => {
      clearInterval(press)
      clearTimeout(watch)
    }
  }, [])
  // BootGuard sits beside the dynamic import, not inside it: when the game's chunk is the thing that
  // 404s after a deploy, the guard is what is still running to recover the page.
  return (
    <>
      <BootGuard />
      {/* first chunk: the title screen, usable before the world has downloaded */}
      <BootIntro />
      {mountGame && <Game />}
    </>
  )
}
