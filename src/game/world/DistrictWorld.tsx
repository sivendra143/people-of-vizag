'use client'

import { lazy } from 'react'
import { useGame } from '../store'
import { getOsm } from '../districts/osmkit/all'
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
  // A district whose data has not landed must not draw a different city. The fallback at the bottom
  // of this function used to be Koramangala's world, so a switch whose data was missing showed a
  // flat empty grey viewport while the HUD named the district the visitor had chosen - the gate's
  // "switched and it never drew". Keep the map they were on until the new one can actually draw.
  if (hasWorld(district)) lastDrawable = district
  const district2 = hasWorld(district) ? district : lastDrawable ?? district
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
