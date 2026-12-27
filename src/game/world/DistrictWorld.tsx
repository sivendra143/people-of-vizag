'use client'

import { Component, lazy, useRef, type ReactNode } from 'react'
import { useGame } from '../store'
import { getOsm } from '../districts/osmkit/all'
import type { DistrictId } from '../districts/registry'
import { RKBeachWorld } from '../districts/rkbeach/World'

const CityWorld = lazy(() => import('../districts/city/CityWorld').then((m) => ({ default: m.CityWorld })))
const GenericWorld = lazy(() => import('../districts/osmkit/GenericWorld').then((m) => ({ default: m.GenericWorld })))
const HSRWorld = lazy(() => import('../districts/hsr/World').then((m) => ({ default: m.HSRWorld })))
const CoastExtras = lazy(() => import('../districts/osmkit/CoastExtras').then((m) => ({ default: m.CoastExtras })))

/**
 * A world is renderable when its own data is in memory. Anything else is not a reason to draw a
 * different city: the fallback used to be Koramangala's world, so a district whose data had not
 * landed yet showed a flat empty grey viewport while the HUD named the district the visitor had
 * chosen. That is the "switched and it never drew" report from the gate, and it is worse than an
 * empty screen because it is confidently wrong.
 */
const renderable = (id: DistrictId) => id === 'rkbeach' || id === 'cityvizag' || id === 'hsr' || !!getOsm(id)

/**
 * The world is the only thing on screen that can throw: it builds geometry from data. A throw here
 * used to take the whole app with it, because the nearest boundary is the framework's, and that
 * boundary is the error page - the map, the HUD and the visitor's place all gone. This one keeps the
 * app alive, puts the visitor back on the world they came from and says so.
 */
class WorldBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Only the active district is mounted - travelling unmounts the old one. */
export function DistrictWorld() {
  const district = useGame((s) => s.district)
  // The last district whose world actually had data. Held across renders so a switch that has not
  // landed yet keeps the map the visitor is standing on rather than clearing it.
  const lastGood = useRef<DistrictId>(district)
  const ok = renderable(district)
  if (ok) lastGood.current = district
  const show = ok ? district : lastGood.current
  const fallback = lastGood.current

  return (
    <WorldBoundary
      key={show}
      onFail={() => {
        // Back to the world they came from, with a word about it, instead of a dead page.
        if (fallback !== show) useGame.setState({ district: fallback })
        useGame.getState().showToast('THIS DISTRICT COULD NOT DRAW · YOU ARE STILL WHERE YOU WERE', 'bad')
      }}
    >
      {show === 'rkbeach' ? (
        <RKBeachWorld key="rkbeach" />
      ) : show === 'cityvizag' ? (
        <CityWorld key="cityvizag" />
      ) : show === 'hsr' ? (
        <HSRWorld key="hsr" />
      ) : (
        (() => {
          const osm = getOsm(show)
          if (!osm) return null
          const coast = show === 'lawsonsbay' || show === 'rushikonda'
          return (
            <>
              <GenericWorld key={show} data={osm.data} portal={osm.portal} zone={osm.zone} />
              {coast && <CoastExtras key={`${show}-coast`} data={osm.data} />}
            </>
          )
        })()
      )}
    </WorldBoundary>
  )
}
