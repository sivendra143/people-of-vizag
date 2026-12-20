'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { DISTRICTS, districtInfo, districtOfLocation, type DistrictId } from '../districts/registry'
import { getPeople, useDirectory } from '../people/directory'
import { requestLook } from '../player/input'
import { useGame } from '../store'
import { useNet } from '../net/useNet'
import { isTouch } from '../device'
import { prefetchWhenIdle } from '../districts/prefetch'

/**
 * THE CITY — every district in one screen.
 *
 * The portal picker already answers "where to?" once you have walked to a portal. That is the
 * right way to travel inside the world and the wrong way to find out what the world contains:
 * on a phone it means crossing the district to read a list, and a visitor who never walks to the
 * portal never learns that eleven other districts exist. This is the same journey offered from
 * where you already are: the district plate in the HUD, the pause menu, or G.
 *
 * It hands off to startTravel, so there is one travel transition (Travel.tsx), not a second one.
 * Nothing here loads a world itself; setDistrict does that behind the wipe, exactly as the portal
 * does, and a district that fails to load fails with the same toast.
 */

/** QA: ?city=1 opens the list on load, so the screen can be framed and fixed at 390. */
const QA_CITY = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('city')

/** A line icon per district, drawn here rather than borrowed: no emoji, no icon font. */
type IconKind = 'waves' | 'hills' | 'temple' | 'shops' | 'factory' | 'road' | 'towers'

const ICON: Partial<Record<DistrictId, IconKind>> = {
  rkbeach: 'waves',
  lawsonsbay: 'waves',
  rushikonda: 'hills',
  araku: 'hills',
  simhachalam: 'temple',
  jagadamba: 'shops',
  dwarakanagar: 'shops',
  mvpcolony: 'shops',
  maddilapalem: 'shops',
  gajuwaka: 'factory',
  nad: 'road',
  siripuram: 'towers',
  cityvizag: 'towers',
}

function DistrictIcon({ kind }: { kind: IconKind }) {
  return (
    <svg className="city-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {kind === 'waves' && (
        <>
          <path d="M2.5 8.5c2.2-2 4.4-2 6.6 0s4.4 2 6.6 0 4.4-2 6.6 0" />
          <path d="M2.5 13.5c2.2-2 4.4-2 6.6 0s4.4 2 6.6 0 4.4-2 6.6 0" />
          <path d="M2.5 18.5c2.2-2 4.4-2 6.6 0s4.4 2 6.6 0 4.4-2 6.6 0" />
        </>
      )}
      {kind === 'hills' && (
        <>
          <path d="M2 19l6.4-9 4.2 5.6 2.7-3.3L22 19z" />
          <path d="M2 19h20" />
        </>
      )}
      {kind === 'temple' && (
        <>
          <path d="M12 2.5v2" />
          <path d="M8.6 6.4 12 4.4l3.4 2" />
          <path d="M8.6 6.4h6.8V20H8.6z" />
          <path d="M10.6 20v-4.2h2.8V20" />
          <path d="M3.5 20h17" />
        </>
      )}
      {kind === 'shops' && (
        <>
          <path d="M4.6 9.4 6 4.6h12l1.4 4.8" />
          <path d="M3 9.4h18" />
          <path d="M4.6 9.4V20h14.8V9.4" />
          <path d="M9.6 20v-5h4.8v5" />
        </>
      )}
      {kind === 'factory' && (
        <>
          <path d="M3 20.5V11l4.6 2.9V11l4.6 2.9V8.4h2.4v12.1z" />
          <path d="M14.6 8.4V4.2h2.8v4.2" />
          <path d="M3 20.5h17.4" />
        </>
      )}
      {kind === 'road' && (
        <>
          <path d="M4 20.5 8.2 3.5" />
          <path d="M20 20.5 15.8 3.5" />
          <path d="M12 6.2v2.6M12 11.4v2.6M12 16.6v2.6" />
        </>
      )}
      {kind === 'towers' && (
        <>
          <path d="M3.5 20V8.6h6V20" />
          <path d="M14 20V4h6.5v16" />
          <path d="M3 20h18" />
          <path d="M6.5 12h.01M6.5 15.6h.01M17.2 7.4h.01M17.2 11h.01M17.2 14.6h.01" />
        </>
      )}
    </svg>
  )
}

/** "The city" — every district, one screen, from anywhere. */
export function CityList() {
  const phase = useGame((s) => s.phase)
  const open = useGame((s) => s.cityOpen)
  const here = useGame((s) => s.district)
  const setOpen = useGame((s) => s.setCityOpen)
  const startTravel = useGame((s) => s.startTravel)
  const me = useDirectory((s) => s.me)
  const liveCounts = useNet((s) => (s.status === 'live' ? s.cityCounts : null))
  const [sel, setSel] = useState(0)
  /**
   * How many places each district actually holds. A tile that says OPEN TO VISIT when the district
   * has no places is a promise the district cannot keep: nine of the thirteen carry a places list
   * and four carry streets only, and a visitor who taps one of those lands on PLACES (0) with no
   * warning. Loaded at idle after play starts, not with the boot chunk: it is 69 KB.
   */
  const [places, setPlaces] = useState<Partial<Record<DistrictId, number>> | null>(null)
  /** Where the visitor came from, so the way back is where they were, not the default district. */
  const backTo = useRef<DistrictId>('rkbeach')

  // Everything you can travel to. The district you are standing in is not one of them.
  const choices = useMemo(() => DISTRICTS.filter((d) => d.built && d.id !== here), [here])
  const built = useMemo(() => DISTRICTS.filter((d) => d.built), [])

  // Residents per district, counted once per open rather than per row.
  const residents = useMemo(() => {
    const n: Partial<Record<DistrictId, number>> = {}
    for (const p of getPeople()) {
      const id = districtOfLocation(p.location).id
      n[id] = (n[id] ?? 0) + 1
    }
    return n
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const close = () => {
    setOpen(false)
    requestLook()
  }
  const go = (id: DistrictId) => startTravel(id)

  useEffect(() => {
    if (phase !== 'play' || places) return
    let live = true
    const load = () =>
      void import('../districts/osmkit/places.json').then((m) => {
        if (!live) return
        const counts: Partial<Record<DistrictId, number>> = {}
        for (const [k, rows] of Object.entries(m.default as Record<string, unknown[]>)) counts[k as DistrictId] = rows.length
        setPlaces(counts)
      })
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
    if (ric) ric(load, { timeout: 2500 })
    else setTimeout(load, 600)
    return () => {
      live = false
    }
  }, [phase, places])

  useEffect(
    () =>
      useGame.subscribe((s, p) => {
        if (s.district !== p.district) backTo.current = p.district
      }),
    [],
  )

  /**
   * Warm a district's chunk while the visitor is reading the list, never before it opens: someone
   * who never opens the city list downloads nothing extra, and someone who opens it and closes it
   * still only spends the bandwidth of the first district. Hover and keyboard focus move the
   * prefetch to whichever district they are actually considering.
   */
  useEffect(() => {
    if (!open || !choices.length) return
    prefetchWhenIdle(choices[0].id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!QA_CITY) return
    const t = setTimeout(() => useGame.getState().setCityOpen(true), 1200)
    return () => clearTimeout(t)
  }, [])

  // G opens and closes the list. It is not M (mute), T (view) or any key the HUD already spends.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyG' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const g = useGame.getState()
      if (g.phase !== 'play' || g.travel) return
      if (g.paused || g.searchOpen || g.openId || g.profileOpen || g.statusOpen || g.connectOpen || g.invitesOpen || g.portalOpen) return
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      e.preventDefault()
      g.setCityOpen(!g.cityOpen)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!open) return
    setSel(0)
    const onKey = (e: KeyboardEvent) => {
      // The grid is read in order, so every arrow is one step. Two columns on a phone and three
      // on a desktop mean ±2 for up and down is wrong at one width or the other.
      if (e.code === 'Escape') {
        e.preventDefault()
        return close()
      }
      if (e.code === 'ArrowDown' || e.code === 'ArrowRight' || e.code === 'KeyS' || e.code === 'KeyD') {
        e.preventDefault()
        setSel((s) => Math.min(choices.length - 1, s + 1))
      }
      if (e.code === 'ArrowUp' || e.code === 'ArrowLeft' || e.code === 'KeyW' || e.code === 'KeyA') {
        e.preventDefault()
        setSel((s) => Math.max(0, s - 1))
      }
      if (e.code === 'Enter' && choices[sel]) {
        e.preventDefault()
        go(choices[sel].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  })

  if (phase !== 'play') return null

  /**
   * A district with no places yet says so where the visitor is standing, not only in the list they
   * have already left. One tap takes them back to where they came from, and the copy says the
   * district is being built rather than that it is broken, because that is the truth: the streets
   * are there, the shops and landmarks are not.
   */
  const hereThin = places !== null && (places[here] ?? 0) === 0
  const back = districtInfo(backTo.current)

  return (
    <>
      {hereThin && !open && (
        <div className="thin-note" role="status">
          <span className="thin-note-t">
            <b>{districtInfo(here).title} IS STILL BEING BUILT</b>
            <span>The streets are laid out but not lit yet, and the shops, landmarks and people are still going in.</span>
          </span>
          <button className="thin-note-b" onClick={() => startTravel(backTo.current)}>
            BACK TO {back.title}
          </button>
        </div>
      )}
      {open && (
    <div
      className="city"
      role="dialog"
      aria-modal="true"
      aria-label="Districts of Vizag"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div className="city-card">
        <header className="city-bar">
          <span className="city-tag">
            <span className="warp-ring" /> THE CITY
          </span>
          <span className="city-count">{built.length} DISTRICTS</span>
          <button className="find-esc" onClick={close} aria-label="Close the district list">
            {isTouch ? <span className="city-x" aria-hidden>×</span> : <span className="keycap">ESC</span>}
          </button>
        </header>

        {/* A guest is not a second-class visitor here: the whole city is open to them. The only
            thing an account changes is whether anyone else can see them, so the copy says that
            and nothing more. */}
        {!me && (
          <p className="city-guest">
            <b>You are walking as a guest.</b> Some districts are still going in. The ones that are open
            have their residents in them already. Make yourself visible when you want people to see you.
          </p>
        )}

        <div className="city-grid">
          {DISTRICTS.map((d) => {
            const isHere = d.id === here
            const idx = choices.findIndex((c) => c.id === d.id)
            const on = idx >= 0 && idx === sel
            const n = residents[d.id] ?? 0
            const online = liveCounts?.[d.id] ?? 0
            const known = places !== null
            const count = places?.[d.id] ?? 0
            const thin = known && count === 0
            return (
              <button
                key={d.id}
                className={`city-tile${on ? ' city-tile--sel' : ''}${isHere ? ' city-tile--here' : ''}${thin ? ' city-tile--thin' : ''}`}
                style={{ ['--accent' as string]: d.accent }}
                disabled={!d.built || isHere || thin}
                onMouseEnter={() => {
                  if (idx < 0) return
                  setSel(idx)
                  prefetchWhenIdle(d.id)
                }}
                onFocus={() => idx >= 0 && prefetchWhenIdle(d.id)}
                onClick={() => go(d.id)}
                aria-current={isHere ? 'true' : undefined}
                aria-label={`${d.title}. ${d.identity}. ${known ? `${count} place${count === 1 ? '' : 's'}` : 'place count loading'}${n > 0 ? `, ${n} resident${n === 1 ? '' : 's'}` : ''}. ${isHere ? 'You are here.' : thin ? 'Not open to visitors yet.' : 'Travel here.'}`}
              >
                <span className="city-tile-head">
                  <DistrictIcon kind={ICON[d.id] ?? 'towers'} />
                  <span className="city-tile-title">{d.title}</span>
                </span>
                <span className="city-tile-kn">{d.kn}</span>
                <span className="city-tile-id">{d.identity}</span>
                <span className="city-tile-foot">
                  {isHere
                    ? 'YOU ARE HERE'
                    : !known
                      ? 'PLACES…'
                      : thin
                        ? 'NO PLACES YET'
                        : `${count} PLACE${count === 1 ? '' : 'S'}`}
                  {!isHere && online > 0 && <b className="city-online">{online} ONLINE</b>}
                  {!isHere && !thin && <span className="city-go">TRAVEL ▸</span>}
                </span>
              </button>
            )
          })}
        </div>

        <footer className="city-foot">
          {isTouch ? (
            <span>TAP A DISTRICT TO TRAVEL</span>
          ) : (
            <>
              <span>
                <span className="keycap">↑</span>
                <span className="keycap">↓</span> CHOOSE
              </span>
              <span>
                <span className="keycap keycap--wide">ENTER</span> TRAVEL
              </span>
              <span>
                <span className="keycap keycap--wide">ESC</span> STAY HERE
              </span>
            </>
          )}
        </footer>
      </div>
    </div>
      )}
    </>
  )
}
