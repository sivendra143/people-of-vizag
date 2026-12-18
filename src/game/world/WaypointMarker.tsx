'use client'

import { useGame } from '../store'
import { active } from '../districts/active'

/** The world half of a waypoint: a saffron ring and a thin beam standing at the place. Gone when the waypoint clears. */
export function WaypointMarker() {
  const wp = useGame((s) => s.waypoint)
  if (!wp) return null
  const y = active.def.ground(wp.x, wp.z)
  return (
    <group position={[wp.x, y, wp.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <ringGeometry args={[0.9, 1.2, 40]} />
        <meshBasicMaterial color="#FFB020" transparent opacity={0.95} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 6, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 12, 8]} />
        <meshBasicMaterial color="#FFB020" transparent opacity={0.6} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
