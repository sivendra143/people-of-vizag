'use client'

import { Portal } from './Portal'
import { active } from '../districts/active'
import { useGame } from '../store'

/**
 * The portal object for a world that does not draw its own.
 *
 * Every district carries a portal pose (`DistrictDef.portal`) and PortalController reads it: it
 * offers TRAVEL inside 3.2 m and lets a finder route walk you through. But a pose only becomes
 * something you can see where the world renders <Portal>. RK Beach, HSR, Koramangala and the
 * generic OSM worlds all do. The whole-city district does not, so its portal was a set of
 * coordinates with a prompt and nothing behind them: the traveller stood on an empty stretch of
 * road being asked WHERE TO?
 *
 * This lives outside World.tsx and CityWorld.tsx on purpose. The geometry work owns those files,
 * and a portal is a prop standing in the scene, not part of a merge or a quantisation pass. The
 * key is the district epoch, so a swap rebuilds it at the new district's pose rather than leaving
 * the last one's ring in the road.
 */
export function CityPortal() {
  const district = useGame((s) => s.district)
  const epoch = useGame((s) => s.districtEpoch)
  // Worlds that already draw their own portal: rkbeach/World.tsx, hsr/World.tsx,
  // world/World.tsx (Koramangala) and osmkit/GenericWorld.tsx. Add a world to this guard only
  // when its own file stops rendering one.
  if (district !== 'cityvizag') return null
  return <Portal key={`${district}-${epoch}`} pose={active.def.portal} />
}
