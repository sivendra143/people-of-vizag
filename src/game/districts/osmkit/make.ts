import { registerDistrict } from '../active'
import { buildData, type Raw } from './data'
import { portalColliders } from '../koramangala'
import { gatePose } from './gate'
import type { DistrictId } from '../registry'
import type { V2 } from '../rkbeach/osm'
import type { Zone } from '../dwarakanagar/zone'

/** Register an OSM-built district. Data (c) OpenStreetMap contributors, ODbL. Heights INFERRED unless tagged. */
/** How far a spawn may sit from a modelled road before it is moved onto one. */
const SPAWN_ON_ROAD_MAX = 20

/**
 * How close the portal plaza may stand to a building wall.
 *
 * On 30 Dec a flat sheet of pavement with no street and no avatar was read as a rendering fault in the
 * "spawn where the buildings are" rule. It was neither: the rule picked -683.01, 629.61, a point that
 * renders a full street, and the portal was then placed fourteen metres east of it, unconditionally,
 * one metre from a wall. The visitor arrives at the portal, so the visitor arrived facing the wall.
 * Measured over the 40 extracts, six districts placed their portal inside six metres of a wall.
 */
const SPAWN_CLEARANCE = 6

/** Distance from a point to the nearest building edge, over the extract's own footprints. */
function clearanceFromBuildings(x: number, z: number, footprints: { p?: [number, number][] }[]) {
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

/**
 * Where the portal plaza goes, decided by what is actually there.
 *
 * In order: fourteen metres east of the spawn, as it always was, if that point clears the walls; the
 * spawn itself if that clears; then sixteen points on a ring, three metres apart from six to
 * twenty-four, first one that clears. Measured over the 40 extracts this leaves zero districts with a
 * portal within six metres of a wall, against six before, and moves six districts: five back to their
 * own spawn, gajuwaka to a ring point six metres out.
 */
function portalPoint(x: number, z: number, footprints: { p?: [number, number][] }[]) {
  const clears = (px: number, pz: number) => clearanceFromBuildings(px, pz, footprints) >= SPAWN_CLEARANCE
  if (clears(x + 14, z)) return { x: x + 14, z }
  if (clears(x, z)) return { x, z }
  // Ring out to forty metres. Sixteen points at three-metre steps left seethammadhara at 2.39 m and
  // dayalnagar at 4.31 m, because both spawns sit in blocks where every sampled point was still close
  // to a wall; at two-metre steps and twenty-four angles with the ring out to forty, seethammadhara
  // clears at 6.71 m thirty-eight metres out and dayalnagar at 6.78 m twenty-four metres out, and no
  // district of the forty is left inside six metres. Failing everything, the widest point found wins
  // rather than the spawn, so the number can only improve.
  let best = { x, z, d: clearanceFromBuildings(x, z, footprints) }
  for (let r = SPAWN_CLEARANCE; r <= 40; r += 2) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      const px = x + Math.cos(a) * r
      const pz = z + Math.sin(a) * r
      const d = clearanceFromBuildings(px, pz, footprints)
      if (d >= SPAWN_CLEARANCE) return { x: px, z: pz }
      if (d > best.d) best = { x: px, z: pz, d }
    }
  }
  return { x: best.x, z: best.z }
}

/**
 * The nearest point on a modelled carriageway.
 *
 * Two faults share this fix. An extract that declares no spawn at all falls back to its own origin,
 * and one extract - Bheemunipatnam - declares (0,0) with the nearest road 26.8 m away. Both leave the
 * visitor standing in a field or in the sea at the moment they arrive, which is the same bug wearing
 * two hats. Measured across all 40 districts that declare a spawn: every one but Bheemunipatnam sits
 * at 0.0 m from a road, so this rule touches exactly one district today and covers the next extract
 * that ships without a spawn.
 */
function nearestRoadPoint(roads: { k: string; p: [number, number][] }[], x: number, z: number) {
  let best = Infinity
  let bx = x
  let bz = z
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
      const px = ax + dx * t
      const pz = az + dz * t
      const d = Math.hypot(x - px, z - pz)
      if (d < best) {
        best = d
        bx = px
        bz = pz
      }
    }
  }
  return { x: bx, z: bz, d: best }
}

/** Buildings within this radius of a point: the measure the spawn rule is judged on. */
const SPAWN_NEAR = 250

/**
 * The visitor arrives where the district's buildings are.
 *
 * What this is for, measured across all 40 districts: the declared spawn sits a median 746 m from the
 * median building (max 4,382 m at malkapuram) and leaves the visitor a median 43 buildings within
 * 250 m. Taking the median building centre, snapping it to the nearest carriageway, and using that
 * point only where it puts strictly more buildings within 250 m moves 22 districts and takes the
 * total from 2,820 to 5,721 (median 43 to 77.5), with no district losing any.
 *
 * It is a placement improvement, not a bug fix: on 30 Dec it was blamed for a bare-ground frame that
 * turned out to be one observation in one browser, and the same-camera calibration cleared it (at
 * the dense pose both builds draw the same world, triangles within 5%).
 */
function denserSpawn(buildings: { bb: [number, number, number, number] }[], roads: { k: string; p: V2[] }[], x: number, z: number) {
  if (!buildings.length || !roads.length) return { x, z }
  const cx = (b: { bb: [number, number, number, number] }) => (b.bb[0] + b.bb[1]) / 2
  const cz = (b: { bb: [number, number, number, number] }) => (b.bb[2] + b.bb[3]) / 2
  const near = (px: number, pz: number) => buildings.reduce((n, b) => (Math.hypot(cx(b) - px, cz(b) - pz) <= SPAWN_NEAR ? n + 1 : n), 0)
  const med = (v: number[]) => {
    const s = [...v].sort((a, b) => a - b)
    const m = s.length >> 1
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
  }
  const snap = nearestRoadPoint(roads, med(buildings.map(cx)), med(buildings.map(cz)))
  return near(snap.x, snap.z) > near(x, z) ? { x: snap.x, z: snap.z } : { x, z }
}

export function makeOsmDistrict(id: DistrictId, raw: unknown, label: string, zone?: Zone) {
  const data = buildData(raw as Raw)
  if (zone) {
    // Real OSM building:levels for the zone's blocks, matched to the footprint centres.
    for (const b of data.BUILDINGS) {
      const cx = (b.bb[0] + b.bb[1]) / 2
      const cz = (b.bb[2] + b.bb[3]) / 2
      let best: { x: number; z: number; l: number | null; h: number | null } | null = null
      let bd = 7
      for (const o of zone.heights) {
        const d = Math.hypot(o.x - cx, o.z - cz)
        if (d < bd) {
          bd = d
          best = o
        }
      }
      if (best) {
        const h = best.h ?? (best.l ? best.l * 3.2 + 0.6 : 0)
        if (h > 0) {
          b.h = h
          b.inferred = false
        }
      }
    }
  }
  // A spawn has to be on the street the visitor can walk. An extract with no spawn falls back to its
  // own origin, which may be a field or the sea; Bheemunipatnam declares (0,0) with the nearest road
  // 26.8 m away. Both are moved onto the nearest carriageway rather than left where they land.
  const declared = (data.spawn ?? [0, 0]) as [number, number]
  const road = nearestRoadPoint(data.roads, declared[0], declared[1])
  const onRoad = !zone && road.d > SPAWN_ON_ROAD_MAX ? [road.x, road.z] : declared
  // ...and it has to be where the buildings are, not wherever the extract declared (see denserSpawn).
  const dense = denserSpawn(data.BUILDINGS, data.roads, onRoad[0], onRoad[1])
  const sx = dense.x
  const sz = dense.z
  const xs: number[] = [sx]
  const zs: number[] = [sz]
  const eat = (p: V2[]) => p.forEach((q) => { xs.push(q[0]); zs.push(q[1]) })
  data.roads.forEach((r) => eat(r.p))
  data.areas.forEach((a) => eat(a.p))
  data.buildings.forEach((b) => eat((b as unknown as { p: V2[] }).p || []))
  const M = 80
  const bbox: [number, number, number, number] = [Math.min(...xs) - M, Math.max(...xs) + M, Math.min(...zs) - M, Math.max(...zs) + M]
  // The portal plaza hangs off the district's own spawn, not off the raw extract's, because a zone
  // district may place its spawn inside its zone box while the extract's centre sits elsewhere.
  // The plaza hangs off the district's own spawn, and now it is placed by what is there rather than by
  // a fixed fourteen metres east. A zone district keeps its own spawn: the zone box is authored.
  const pp = zone ? { x: zone.spawn.x + 14, z: zone.spawn.z } : portalPoint(sx, sz, data.buildings)
  const portal = { x: pp.x, z: pp.z, face: Math.PI }
  // Where the visitor stands and what they look at. Derived from the gate for every OSM district, and
  // kept as it was for a zone district, whose box is authored. See gate.ts for why the gate is the
  // answer: it is the one object already placed where the road and the buildings are.
  const arrival = zone ? { x: portal.x, z: portal.z - 6.5, face: Math.PI } : gatePose(portal, data.buildings, data.roads)
  const at = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('at') : null // QA: ?at=x,z,face
  const atv = at ? at.split(',').map(Number) : null
  const home = zone ? zone.spawn : arrival
  const spawn = atv && atv.length >= 2 && atv.every(Number.isFinite) ? { x: atv[0], z: atv[1], face: atv[2] ?? home.face } : home
  const slot = (dx: number, dz: number): [number, number, number] => [spawn.x + dx, spawn.z + dz, 0]
  // Names straight from OSM tags (as mapped by contributors, not independently verified).
  const clean = (n: string) => n.split(';')[0].trim().toUpperCase().slice(0, 40)
  /**
   * Some OSM footprints are named after the note a mapper left: "missing building", "misshing", "missed".
   * They are real tags, and they were reaching the screen: PM Palem's arrival showed a landmark chip
   * reading MISSING BUILDING, which reads as a fault in our build rather than as a note in someone's
   * survey. A name that says a building is missing is not a name for a landmark.
   */
  const JUNK = /(^|\s)(missing|misshing|missed|yes|no|unknown|n\/a|test|building|none|appartment|apartment)(\s|$)/i
  const named = [
    ...data.BUILDINGS.filter((b) => b.name && !JUNK.test(b.name.trim())).map((b) => ({ x: (b.bb[0] + b.bb[1]) / 2, z: (b.bb[2] + b.bb[3]) / 2, r: 22, label: clean(b.name) })),
    ...data.areas.filter((a) => a.n && a.p.length > 3).map((a) => ({ x: a.p.reduce((t, q) => t + q[0], 0) / a.p.length, z: a.p.reduce((t, q) => t + q[1], 0) / a.p.length, r: 40, label: clean(a.n) })),
  ].slice(0, 250)
  registerDistrict({
    id,
    bbox,
    colliders: [
      ...data.colliders,
      ...portalColliders(portal.x, portal.z, portal.face),
      // A monument is solid: without this a player walks through the clock tower's plinth.
      ...(zone?.monuments ?? []).map((m) => {
        const h = m.half ?? 3
        return { min: [m.x - h, 0, m.z - h] as [number, number, number], max: [m.x + h, 20, m.z + h] as [number, number, number] }
      }),
      // Filler massing is drawn as one solid box per patch (GenericWorld) and carried no collider, so
      // a visitor walked through the walls of exactly the blocks that fill the gaps between OSM
      // buildings: Jagadamba measured 0 of 76 drawn wall points solid against 15,863 colliders cut
      // from its OSM footprints. Each patch is drawn as w x h x d at (x, z), so the collider is that
      // same box and nothing more. No bounding box round a block plan, so no doorway is sealed (a
      // patch has no doorway); and no double count, because the filler file places every patch more
      // than 12 m from any OSM polygon by construction.
      ...(zone?.filler ?? []).map((f) => ({
        min: [f.x - f.w / 2, 0, f.z - f.d / 2] as [number, number, number],
        max: [f.x + f.w / 2, f.h, f.z + f.d / 2] as [number, number, number],
      })),
    ],
    ground: () => 0,
    blocked: (x, z) => data.isSea(x, z),
    surface: (x, z) => data.surface(x, z),
    landmarks: [
      { x: portal.x, z: portal.z, r: 8, label: 'PORTAL PLAZA' },
      ...(zone?.extraLandmarks ?? []),
      ...(zone
        ? [
            { x: (zone.park ? zone.park.reduce((t, q) => t + q[0], 0) / zone.park.length : zone.spawn.x), z: (zone.park ? zone.park.reduce((t, q) => t + q[1], 0) / zone.park.length : zone.spawn.z), r: 55, label: 'DIAMOND PARK' },
            { x: (zone.terminal[0] + zone.terminal[1]) / 2, z: (zone.terminal[2] + zone.terminal[3]) / 2, r: 70, label: 'RTC COMPLEX' },
          ]
        : []),
      ...named,
      { x: spawn.x, z: spawn.z, r: 600, label },
    ],
    places: zone?.extraLandmarks ?? [],
    area: label,
    spawn,
    portal,
    arrival,
    spots: { [`${id}-road`]: { label, blurb: 'On the main road', slots: [slot(4, 2), slot(9, 0), slot(-5, 4)] } },
    breaks: [],
    trees: [],
    radio: null,
    orbit: [spawn.x, 8, spawn.z - 20],
  })
  return { data, portal, zone }
}
