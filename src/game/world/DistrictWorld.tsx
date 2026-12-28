'use client'

import { lazy, useEffect, useState } from 'react'
import { useGame } from '../store'
import { getOsm } from '../districts/osmkit/all'
import { setCurrentDistrict } from './mergeCache'
import { RKBeachWorld } from '../districts/rkbeach/World'

const CityWorld = lazy(() => import('../districts/city/CityWorld').then((m) => ({ default: m.CityWorld })))
const GenericWorld = lazy(() => import('../districts/osmkit/GenericWorld').then((m) => ({ default: m.GenericWorld })))
const HSRWorld = lazy(() => import('../districts/hsr/World').then((m) => ({ default: m.HSRWorld })))
const CoastExtras = lazy(() => import('../districts/osmkit/CoastExtras').then((m) => ({ default: m.CoastExtras })))

/**
 * The last district whose world actually had data. Kept at module level so it survives this
 * component unmounting, which it does on every switch.
 */
let lastDrawable: string | null = null

const hasWorld = (id: string) => id === 'rkbeach' || id === 'cityvizag' || id === 'hsr' || !!getOsm(id)

/** Only the active district is mounted — travelling unmounts the old one. */
export function DistrictWorld() {
  const district = useGame((s) => s.district)
  // One empty frame between the world that is leaving and the world that is arriving.
  //
  // Switching into RK Beach used to lose the WebGL context and fall to the error page every time
  // (7.5 s to 14.3 s), while entering it at page load was fine. The difference is what the GPU is
  // still holding: the old world unmounts and the new one mounts in the same commit, so the biggest
  // world in the build starts allocating on top of buffers that have been freed but not released.
  // Unmounting, letting a frame run with nothing in the scene, then mounting gives the driver that
  // frame to release. The travel wipe covers it, so nothing is visible to a visitor.
  const [show, setShow] = useState<string | null>(district)
  useEffect(() => {
    if (district === show) return
    setShow(null)
    let id = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setShow(district)
      }),
    )
    return () => cancelAnimationFrame(id)
  }, [district, show])
  // A district whose data has not landed must not draw a different city. The fallback at the bottom
  // of this function used to be Koramangala's world, so a switch whose data was missing showed a
  // flat empty grey viewport while the HUD named the district the visitor had chosen - the gate's
  // "switched and it never drew". Keep the map they were on until the new one can actually draw.
  if (hasWorld(district)) lastDrawable = district
  // During the gap frame there is deliberately no world at all.
  if (show === null) return null
  const district2 = hasWorld(show) ? show : lastDrawable ?? show
  // The bake files its result under the district being mounted, and a repeat visit reads it back.
  setCurrentDistrict(district2)
  if (district2 === 'rkbeach') return <RKBeachWorld key="rkbeach" />
  if (district2 === 'cityvizag') return <CityWorld key="cityvizag" />
  const osm = getOsm(district2)
  if (osm) {
    // The coast districts carry what the inland ones do not need: offshore boats, shoreline rocks, scrub.
    const coast = district2 === 'lawsonsbay' || district2 === 'rushikonda'
    return (
      <>
        <GenericWorld key={district2} data={osm.data} portal={osm.portal} zone={osm.zone} />
        {coast && <CoastExtras key={`${district2}-coast`} data={osm.data} />}
      </>
    )
  }
  if (district2 === 'hsr') return <HSRWorld key="hsr" />
  // Nothing of this district is in memory and there is no earlier world to keep: draw nothing rather
  // than another city's geometry in the wrong place.
  return null
}
