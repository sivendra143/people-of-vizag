import type { V2 } from '../rkbeach/osm'

/**
 * Where a visitor stands when a district opens, derived from the portal gate.
 *
 * Two faults were photographed in the same night and they are the same fault. Nine districts opened
 * with the gate, the road and the buildings *behind* the visitor: the heading pointed at the one empty
 * direction in the extract. Five more opened with a shopfront shutter filling the frame, because the
 * standing point sat inside or hard against a building. Rotating those only shows a different wall, so
 * the heading alone cannot fix them: the position has to move as well.
 *
 * The portal gate is the one object in every district that is already placed where the street is. It is
 * computed from the footprints by portalPoint(), it is on or beside a carriageway, and it is where the
 * road and the buildings are by construction. So the arrival is not searched for from scratch: it is a
 * point on a ring around the gate, facing the gate, and the only thing left to decide is which point on
 * the ring has something to see.
 *
 * A candidate has to pass two tests before it is scored at all: it has to stand clear of the walls, and
 * it has to be on a road, because a compound behind a block can see plenty and is still not an arrival.
 * What is scored is the building area inside the opening cone, which is what the visitor actually looks
 * at, with the count of buildings as a secondary term so a row of small shops beats one large shed.
 */
export type GatePose = { x: number; z: number; face: number }

/** How far the standing point must clear every wall, in metres. */
const CLEARANCE = 5.5
/** Ring radii around the gate, in metres. Eight is outside the gate's own colliders. */
const RING = [8, 10, 12, 14, 16, 18]
/** How far ahead the opening view is counted, in metres. */
const SIGHT = 90
/** Half the horizontal field of view used for scoring, in radians (36 degrees each side). */
const HALF_FOV = Math.PI / 5
/** How far the standing point may sit from a carriageway. Past this it is standing in a yard. */
const ON_ROAD = 12

/** Distance from a point to the nearest building edge, over the extract's own footprints. */
function clearance(x: number, z: number, footprints: { p?: V2[] }[]) {
  let best = Infinity
  for (const b of footprints) {
    const p = b.p
    if (!p || p.length < 3) continue
    for (let i = 0; i < p.length; i++) {
      const [ax, az] = p[i]
      const [bx, bz] = p[(i + 1) % p.length]
      const dx = bx - ax
      const dz = bz - az
      const L2 = dx * dx + dz * dz || 1
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2))
      const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t))
      if (d < best) best = d
    }
  }
  return best
}

/** Footprint area in m² (shoelace). */
function area(p: V2[]) {
  let a = 0
  for (let i = 0; i < p.length; i++) {
    const [x1, z1] = p[i]
    const [x2, z2] = p[(i + 1) % p.length]
    a += x1 * z2 - x2 * z1
  }
  return Math.abs(a) / 2
}

/** Distance to the nearest carriageway, skipping the ways a visitor cannot stand on. */
function roadDistance(roads: { k: string; p: V2[] }[], x: number, z: number) {
  let best = Infinity
  for (const r of roads) {
    if (r.k === 'footway' || r.k === 'steps' || r.k === 'cycleway' || r.k === 'path') continue
    const p = r.p
    for (let i = 1; i < p.length; i++) {
      const [ax, az] = p[i - 1]
      const [cx, cz] = p[i]
      const dx = cx - ax
      const dz = cz - az
      const L2 = dx * dx + dz * dz || 1
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2))
      const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t))
      if (d < best) best = d
    }
  }
  return best
}

/**
 * The arrival pose for a district, from its gate.
 *
 * The heading convention is the one Player.tsx already uses: facing f looks along (sin f, cos f). The
 * old arrival was `{ x: portal.x, z: portal.z - 6.5, face: Math.PI }`, which stands six and a half
 * metres south of the gate and looks along (0, -1) - straight away from it, into whatever happens to
 * be behind. That single sign is most of the sweep's thin-arrival list.
 */
export function gatePose(
  portal: { x: number; z: number },
  footprints: { p?: V2[] }[],
  roads: { k: string; p: V2[] }[],
): GatePose {
  const legacy: GatePose = { x: portal.x, z: portal.z - 6.5, face: Math.PI }
  let best: GatePose = legacy
  let bestScore = -Infinity
  // The pose every district used before this rule is a candidate too, and it only loses where it is
  // beaten. That is what keeps this a fix rather than a reshuffle: a district whose arrival already
  // shows a street keeps it, and only the ones standing in a wall or looking at nothing move.
  const poses: GatePose[] = [legacy]
  for (const r of RING) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      poses.push({ x: portal.x + Math.sin(a) * r, z: portal.z + Math.cos(a) * r, face: 0 })
    }
  }
  for (const pose of poses) {
    if (clearance(pose.x, pose.z, footprints) < CLEARANCE) continue
    const on = roadDistance(roads, pose.x, pose.z)
    // The legacy pose is where visitors already stand, so it is judged on what it sees and not on the
    // road test: pedagantyada's own arrival is 27 m from a carriageway and still shows 919 m² of
    // frontage, and moving it for the sake of the rule would be a regression, not a fix.
    if (on > ON_ROAD && pose !== poses[0]) continue
    // Every candidate looks at the gate; the legacy pose keeps its own heading.
    const face = pose === poses[0] ? pose.face : Math.atan2(portal.x - pose.x, portal.z - pose.z)
    const fx = Math.sin(face)
    const fz = Math.cos(face)
    let seen = 0
    let count = 0
    for (const b of footprints) {
      const p = b.p
      if (!p || p.length < 3) continue
      let cx = 0
      let cz = 0
      for (const q of p) {
        cx += q[0]
        cz += q[1]
      }
      cx /= p.length
      cz /= p.length
      const dx = cx - pose.x
      const dz = cz - pose.z
      const d = Math.hypot(dx, dz)
      if (d > SIGHT || d < 1) continue
      const cos = (dx * fx + dz * fz) / d
      if (cos < Math.cos(HALF_FOV)) continue
      seen += Math.min(area(p), 400)
      count++
    }
    // Area is what fills the frame; the count keeps a row of shops ahead of one big shed; the road
    // term prefers a point that stands on the carriageway over one that just clears a wall.
    const score = seen + count * 10 - on * 2
    if (score > bestScore) {
      bestScore = score
      best = { x: pose.x, z: pose.z, face }
    }
  }
  return best
}
