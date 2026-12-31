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
 * Three tests a candidate has to pass before it is scored at all, each one from a frame that got it
 * wrong:
 *
 * 1. It has to be *outside* every footprint. The first version only measured distance to the nearest
 *    building edge, and the middle of a large block is ten metres from every edge, so it passed and
 *    the visitor arrived inside the ground mesh with no horizon in the frame (HB Colony).
 * 2. Nothing may stand within six metres of it. A wall at arm's length fills half the screen and
 *    scores enormously on raw area, which is how PM Palem picked a spot with a red block in its face.
 * 3. It has to be within twelve metres of a carriageway. A compound behind a block can see plenty and
 *    is still not an arrival.
 *
 * What is scored is frontage *at a distance*: each building's area is capped so one large shed cannot
 * outweigh a row of shops, and weighted down as it gets closer, so the near wall that the old score
 * loved now contributes almost nothing. The count of buildings is a secondary term, and standing on the
 * carriageway is preferred over merely clearing a wall.
 */
export type GatePose = { x: number; z: number; face: number }

/** Nothing may stand closer than this, in metres: a wall at arm's length is not a street. */
const PERSONAL_SPACE = 6
/** Ring radii around the gate, in metres. Eight is outside the gate's own colliders. */
const RING = [8, 10, 12, 14, 16, 18]
/** How far ahead the opening view is counted, in metres. */
const SIGHT = 90
/** Half the horizontal field of view used for scoring, in radians (36 degrees each side). */
const HALF_FOV = Math.PI / 5
/** How far the standing point may sit from a carriageway. Past this it is standing in a yard. */
const ON_ROAD = 12
/** No single building may count for more than this much frontage, in m². */
const AREA_CAP = 300
/** A pole this close to the visitor fills the frame, whatever it is doing to the sight line. */
const POLE_REACH = 14
/** A pole whose shaft passes within this of the line to the gate covers it. Shaft radius is 0.2 m. */
const POLE_WIDTH = 0.6
/** A pole this close to the visitor fills the frame wherever it stands. Arm's reach, in metres. */
const POLE_NEAR = 2.5
/** At or beyond this distance a building counts in full; closer, it is weighted down. */
const FULL_WEIGHT = 30

/** Distance from a point to the nearest edge of one footprint. */
function edgeDistance(x: number, z: number, p: V2[]) {
  let best = Infinity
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
  return best
}

/**
 * Is the point inside this footprint?
 *
 * This is the test the first version was missing. A point in the middle of a block is far from every
 * edge, so a clearance measure alone says it is clear, and the visitor arrives inside the building.
 */
function inside(x: number, z: number, p: V2[]) {
  let hit = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i]
    const [xj, zj] = p[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit
  }
  return hit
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

/**
 * Does any footprint stand between the standing point and the gate?
 *
 * The gate is the one object every good arrival view has in it, so "can I see the gate" is a cheap and
 * honest test of a candidate - and it is the one the eye makes when it calls a frame a wall. Segment
 * against footprint edge, over the extract's own buildings.
 */
function occluded(px: number, pz: number, gx: number, gz: number, footprints: { p?: V2[] }[]) {
  for (const b of footprints) {
    const p = b.p
    if (!p || p.length < 3) continue
    for (let i = 0; i < p.length; i++) {
      const [ax, az] = p[i]
      const [bx, bz] = p[(i + 1) % p.length]
      if (crosses(px, pz, gx, gz, ax, az, bx, bz)) return true
    }
  }
  return false
}

/** Two segments crossing, by orientation signs. */
function crosses(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) {
  const o = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => {
    const v = (qy - py) * (rx - qx) - (qx - px) * (ry - qy)
    return v > 1e-9 ? 1 : v < -1e-9 ? -1 : 0
  }
  const a = o(ax, ay, bx, by, cx, cy)
  const b = o(ax, ay, bx, by, dx, dy)
  const c = o(cx, cy, dx, dy, ax, ay)
  const d = o(cx, cy, dx, dy, bx, by)
  return a !== b && c !== d
}

/** Distance to the nearest carriageway, and how wide it is there, skipping the ways a visitor cannot stand on. */
function roadInfo(roads: { k: string; w?: number; p: V2[] }[], x: number, z: number) {
  let best = Infinity
  let half = 3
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
      if (d < best) {
        best = d
        half = (r.w ?? 6) / 2
      }
    }
  }
  return { d: best, half }
}

/**
 * Where the street furniture stands: utility poles and street-light shafts, in metres, in district
 * coordinates.
 *
 * This mirrors the placement in coastkit.ts, which is what actually draws them: utility poles every
 * 34 m along residential, unclassified, service and living-street roads, alternating sides at half the
 * road width plus 1.1 m; twin-arm street lights every 42 m along primary, secondary and tertiary roads
 * at half the width plus 1.6 m. It is duplicated here because the arrival test needs the positions and
 * coastkit builds geometry, and because both sets are a pure function of the road list. If that
 * placement changes in coastkit.ts, change it here in the same commit - the arrival test is only as
 * honest as its copy of the world.
 */
function polePoints(roads: { k: string; w?: number; p: V2[] }[]): [number, number][] {
  const out: [number, number][] = []
  // Utility poles.
  let n = 0
  for (const r of roads) {
    if (!['residential', 'unclassified', 'service', 'living_street'].includes(r.k)) continue
    const w = r.w ?? 6
    let acc = 0
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1]
      const [bx, bz] = r.p[i]
      const L = Math.hypot(bx - ax, bz - az)
      if (L < 0.1) continue
      const ux = (bx - ax) / L
      const uz = (bz - az) / L
      for (let t = 0; t < L; t += 1) {
        acc += 1
        if (acc % 34) continue
        n++
        const side = n % 2 ? 1 : -1
        const off = w / 2 + 1.1
        out.push([ax + ux * t - uz * off * side, az + uz * t + ux * off * side])
      }
    }
  }
  // Street lights.
  for (const r of roads) {
    if (!['primary', 'secondary', 'tertiary'].includes(r.k)) continue
    const w = r.w ?? 6
    let acc = 0
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1]
      const [bx, bz] = r.p[i]
      const L = Math.hypot(bx - ax, bz - az)
      if (L < 0.1) continue
      const ux = (bx - ax) / L
      const uz = (bz - az) / L
      for (let t = 0; t < L; t += 1) {
        acc += 1
        if (acc % 42) continue
        out.push([ax + ux * t - uz * (w / 2 + 1.6), az + uz * t + ux * (w / 2 + 1.6)])
      }
    }
  }
  return out
}

/**
 * Is a pole standing between this candidate and the gate?
 *
 * The occlusion test above only knows building footprints, and a utility pole is not a footprint: two
 * districts arrived with a lamp post dead centre, splitting the gate down the middle, because nothing
 * in the test knew the pole was there. A pole counts when it is close enough to the visitor to fill
 * the frame and near enough to the line of sight that it covers the gate.
 */
function poleInTheWay(px: number, pz: number, gx: number, gz: number, poles: [number, number][]) {
  const dx = gx - px
  const dz = gz - pz
  const L2 = dx * dx + dz * dz || 1
  for (const [qx, qz] of poles) {
    const cx = qx - px
    const cz = qz - pz
    const d2 = cx * cx + cz * cz
    if (d2 > POLE_REACH * POLE_REACH) continue
    if (d2 < POLE_NEAR * POLE_NEAR) return true
    const t = Math.max(0, Math.min(1, (cx * dx + cz * dz) / L2))
    const ox = px + dx * t
    const oz = pz + dz * t
    if (Math.hypot(qx - ox, qz - oz) < POLE_WIDTH) return true
  }
  return false
}

/** Distance to the nearest carriageway. */
function roadDistance(roads: { k: string; w?: number; p: V2[] }[], x: number, z: number) {
  return roadInfo(roads, x, z).d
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
  portal: { x: number; z: number; face: number },
  footprints: { p?: V2[] }[],
  roads: { k: string; p: V2[] }[],
): GatePose {
  const legacy: GatePose = { x: portal.x, z: portal.z - 6.5, face: Math.PI }
  let best: GatePose = legacy
  let bestScore = -Infinity
  // Only the ring is scored. The pose every district used before this rule - six and a half metres
  // south of the gate, looking away from it - is kept as a last resort and nothing else, because
  // letting it compete on score is what put two districts back on the wrong side of their own gate:
  // once the lane penalty made every ring candidate expensive, the old pose won by default and the
  // visitor arrived looking away from the portal (Pedagantyada, Dayal Nagar). A visitor who can see
  // the gate is the point of this whole function, so nothing that faces away may win.
  // The gate has a front. Its ring and its board face one way, and standing behind it shows a bare
  // column - which is what Malkapuram and Pedagantyada looked like once the arrival stopped facing
  // away: the portal was there all along, the visitor was on the wrong side of it. So candidates are
  // taken only from the half-plane the gate faces, and "look at the gate" then means "look at its
  // face", not "look at its back".
  // A half-plane is 180 degrees wide and its boundary runs straight through the gate along the
  // gate's own face, so a candidate near that boundary looks along the plane of the gate: legally in
  // front, visually beside it. That is the edge-on composition Dayal Nagar and PM Palem arrived in.
  // The candidates are therefore taken from a cone around the gate's normal, not from the half-plane,
  // and the cone is widened only if it is empty (never back to the pose behind the gate).
  const nx = Math.sin(portal.face)
  const nz = Math.cos(portal.face)
  // Only the poles that could matter: the ring reaches 18 m and a pole is only tested within 14 m of
  // the visitor, so anything further than that from the gate can never block the view of it. On a
  // dense extract this turns twelve thousand candidates into a handful.
  const reach = Math.max(...RING) + POLE_REACH
  const poles = polePoints(roads).filter(
    ([px, pz]) => Math.abs(px - portal.x) <= reach && Math.abs(pz - portal.z) <= reach,
  )
  const buildPoses = (cone: number): GatePose[] => {
    const out: GatePose[] = []
    for (const r of RING) {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2
        const x = portal.x + Math.sin(a) * r
        const z = portal.z + Math.cos(a) * r
        const dot = (x - portal.x) * nx + (z - portal.z) * nz
        if (dot <= 0) continue
        if (dot < r * Math.cos(cone)) continue
        out.push({ x, z, face: 0 })
      }
    }
    return out
  }
  let poses = buildPoses(Math.PI / 4)
  if (poses.length === 0) poses = buildPoses(Math.PI / 3)
  if (poses.length === 0) poses = buildPoses((Math.PI * 5) / 12)
  for (const pose of poses) {
    const on = roadDistance(roads, pose.x, pose.z)
    if (on > ON_ROAD) continue
    // Every candidate looks at the gate.
    const face = Math.atan2(portal.x - pose.x, portal.z - pose.z)
    const fx = Math.sin(face)
    const fz = Math.cos(face)
    let seen = 0
    let count = 0
    let blocked = false
    for (const b of footprints) {
      const p = b.p
      if (!p || p.length < 3) continue
      // Inside it, or close enough to fill the frame. Either way this is not a place to stand.
      if (inside(pose.x, pose.z, p) || edgeDistance(pose.x, pose.z, p) < PERSONAL_SPACE) {
        blocked = true
        break
      }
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
      // Frontage at a distance: a wall three metres away is worth a fraction of the same wall seen
      // from across the road, which is the difference between PM Palem's red block and a street.
      seen += Math.min(area(p), AREA_CAP) * Math.min(1, d / FULL_WEIGHT)
      count++
    }
    if (blocked) continue
    // The gate has to be in the picture: a candidate with a building between it and the gate is a
    // candidate that opens on a wall, whatever the score says.
    if (occluded(pose.x, pose.z, portal.x, portal.z, footprints)) continue
    // Nothing may stand in front of the gate either, pole included.
    if (poleInTheWay(pose.x, pose.z, portal.x, portal.z, poles)) continue
    // Standing in the carriageway is where the traffic is, and arriving inside a passing bus is what
    // the flat salmon slab in two districts turned out to be: the bus is a 10 m red box that runs the
    // primary and secondary roads. So a point inside the road's own width pays a price that no amount
    // of frontage can outweigh, and the kerb beside it wins.
    const lane = roadInfo(roads, pose.x, pose.z)
    const inLane = lane.d < lane.half + 0.6
    // Area is what fills the frame; the count keeps a row of shops ahead of one big shed; the road
    // term prefers a point that stands beside the carriageway over one that just clears a wall, and a
    // point inside the lane pays a price it has to earn back with frontage rather than a wall of
    // penalty that no street can beat. 400 was absolute: every ring candidate in a narrow lane lost,
    // and the old pose won by default.
    // Within the cone, prefer the candidate that stands nearest the gate's own normal: at eight
    // metres a point on the cone's edge still sees the gate at forty-five degrees.
    const bearing = Math.hypot(pose.x - portal.x, pose.z - portal.z)
    const align = bearing > 0 ? ((pose.x - portal.x) * nx + (pose.z - portal.z) * nz) / bearing : 1
    const score = seen + count * 10 - on * 2 - (inLane ? 150 : 0) + align * 25
    if (score > bestScore) {
      bestScore = score
      best = { x: pose.x, z: pose.z, face }
    }
  }
  // Nothing cleared. Rather than fall back to the pose that is inside a wall, take the least-bad
  // candidate: the same ring judged with a tighter personal space and no occlusion test, so a dense
  // district still lands somewhere that is not a shutter.
  if (bestScore === -Infinity) {
    let fallback = legacy
    let fallbackScore = -Infinity
    for (const pose of poses.slice(1)) {
      let edge = Infinity
      for (const b of footprints) {
        const p = b.p
        if (!p || p.length < 3) continue
        if (inside(pose.x, pose.z, p)) {
          edge = 0
          break
        }
        edge = Math.min(edge, edgeDistance(pose.x, pose.z, p))
      }
      if (edge > fallbackScore) {
        fallbackScore = edge
        fallback = { x: pose.x, z: pose.z, face: Math.atan2(portal.x - pose.x, portal.z - pose.z) }
      }
    }
    return fallback
  }
  return best
}
