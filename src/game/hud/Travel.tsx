'use client'

import { useEffect } from 'react'
import { districtInfo, districtOfLocation } from '../districts/registry'
import { getPeople } from '../people/directory'
import { requestLook } from '../player/input'
import { useGame } from '../store'

// panels: 0.6s each, staggered 0.05s → fully closed at ~0.8s. Swap only once they all are.
const COVER = 900
const CARD = 1200 // on-screen time AFTER the new district has finished loading
const REVEAL = 900
/** However long the swap takes, the cover must come off by then. A modal card that never clears traps
 *  the visitor: no district list, no taps, nothing but a reload. */
const STALL = 60000

/**
 * Portal travel (design.md §14): slanted panels wipe in, the destination's
 * title card holds while the new district loads behind it, then the panels
 * wipe away. The card IS the loading screen.
 */
export function Travel() {
  const travel = useGame((s) => s.travel)
  const setTravelStage = useGame((s) => s.setTravelStage)

  // The cover can be dismissed at any moment. It is a loading screen, not a gate: skipping it reveals
  // the scene still loading behind it and leaves the swap to finish, so a slow district is slow rather
  // than a wait the visitor cannot end. Cancelling the travel is not what this does - the switch in
  // flight is untouched - so the only thing a skip can cost is the card.
  const skip = () => {
    if (useGame.getState().travel?.stage !== 'cover') return
    setTravelStage(null)
    requestLook()
  }

  useEffect(() => {
    if (travel?.stage !== 'cover') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (useGame.getState().travel?.stage !== 'cover') return
      setTravelStage(null)
      requestLook()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [travel?.stage])

  useEffect(() => {
    if (!travel) return
    const g = useGame.getState()
    let id: ReturnType<typeof setTimeout>
    if (travel.stage === 'cover') {
      // The cover is a loading screen, and a loading screen that never ends is a trap: the overlay is
      // modal, so a visitor whose district never finishes loading cannot open the district list, cannot
      // tap anything, and has to reload. So the cover is cleared on every failure path. setDistrict
      // resolves false when the world fails and is treated as a failure here; a rejected switch is
      // handled the same way instead of being left as an unhandled rejection; and a stall timer clears
      // the cover if nothing at all comes back, because a promise that never settles - a queued switch
      // behind a fetch that never answers - is exactly the shape this fault took in Akkayyapalem.
      const stall = setTimeout(() => {
        if (useGame.getState().travel?.stage !== 'cover') return
        setTravelStage(null)
        useGame.getState().showToast('DISTRICT IS TAKING TOO LONG · TRY AGAIN', 'bad')
      }, STALL)
      id = setTimeout(() => {
        // two frames so the closed panels are painted before the (heavy) world swap
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const fail = () => {
              if (useGame.getState().travel?.to !== travel.to) return
              clearTimeout(stall)
              setTravelStage(null)
              useGame.getState().showToast('DISTRICT COULD NOT LOAD · TRY AGAIN', 'bad')
            }
            void g.setDistrict(travel.to).then((ok) => {
              if (useGame.getState().travel?.to !== travel.to) return
              if (ok) { clearTimeout(stall); setTravelStage('card') }
              else fail()
            }, fail)
          }),
        )
      }, COVER)
      return () => {
        clearTimeout(id)
        clearTimeout(stall)
      }
    }
    else if (travel.stage === 'card') {
      // the swap just committed (that's the heavy frame); count the card's time from the next painted frame
      let raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          id = setTimeout(() => setTravelStage('reveal'), CARD)
        })
      })
      return () => {
        cancelAnimationFrame(raf)
        clearTimeout(id)
      }
    }
    else
      id = setTimeout(() => {
        setTravelStage(null)
        requestLook()
        if (travel.findId) setTimeout(() => useGame.getState().track(travel.findId!), 350)
        else useGame.getState().showToast(`WELCOME TO ${districtInfo(travel.to).title}`, 'info')
      }, REVEAL)
    return () => clearTimeout(id)
  }, [travel, setTravelStage])

  if (!travel) return null
  const d = districtInfo(travel.to)
  const n = getPeople().filter((p) => districtOfLocation(p.location).id === d.id).length
  return (
    <div
      className={`warp-overlay warp-overlay--${travel.stage}`}
      style={{ ['--accent' as string]: d.accent }}
      onClick={travel.stage === 'cover' ? skip : undefined}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="warp-panel" style={{ ['--i' as string]: i }} />
      ))}
      <div className="warp-card">
        <div className="warp-card-kicker">{travel.stage === 'cover' ? 'ARRIVING IN · TAP TO SKIP' : 'ARRIVING IN'}</div>
        <div className="warp-card-title">{d.title}</div>
        <div className="warp-card-kn">{d.kn}</div>
        <div className="warp-card-id">{d.identity}</div>
        <div className="warp-card-n">
          {/* What the number counts, in the site's own words. The crowd in the street is demo cast and is
              not counted here: this is real people who have made themselves visible, from the directory.
              "0 RESIDENTS LIVE HERE" beside a street full of people read as broken, so zero says what it
              means and points at the thing the visitor can do about it - the BECOME VISIBLE control they
              have already seen in the menu. */}
          <span className="np-dot" />{' '}
          {n === 0 ? 'NO ONE HAS GONE VISIBLE HERE YET' : `${n} RESIDENT${n === 1 ? '' : 'S'} LIVE HERE`}
        </div>
        <div className="warp-card-load" />
      </div>
    </div>
  )
}
