import { player } from '../people/bodies'

/** Inside this many metres the visitor is there: the row says so and the waypoint clears. */
export const ARRIVE_M = 3

const NAMES = ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west']

/** World x is east and z is south (geo.ts projectLatLon), so north is -z. */
export function metresAndCompass(x: number, z: number): { m: number; dir: string } | null {
  const me = player.pos
  if (!me) return null
  const dx = x - me.x
  const dz = z - me.z
  const deg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360
  return { m: Math.round(Math.hypot(dx, dz)), dir: NAMES[Math.round(deg / 45) % 8] }
}
