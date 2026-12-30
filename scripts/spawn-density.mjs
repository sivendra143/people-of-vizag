// The spawn-density rule, as plain JS so it can be tested without a compiler.
//
// The visitor arrives where the district's buildings are, not at whatever point the extract happened
// to declare. The rule: take the median building centre, snap it to the nearest carriageway, and use
// that point only when it puts strictly more buildings within 250 m than the declared spawn. A
// district that would lose buildings keeps its spawn, so the rule can never regress one.
//
// Run: node scripts/spawn-density.mjs   (walks every src/game/districts/*/osm.json)
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export const SPAWN_NEAR = 250

/** Nearest point on a modelled carriageway. Mirrors nearestRoadPoint in osmkit/make.ts. */
export function nearestRoadPoint(roads, x, z) {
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

const median = (a) => {
  const s = [...a].sort((p, q) => p - q)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function countNear(centres, x, z, r = SPAWN_NEAR) {
  let n = 0
  for (const c of centres) if (Math.hypot(c[0] - x, c[1] - z) <= r) n++
  return n
}

/**
 * The spawn this district should use. Returns the declared point unless the dense candidate is
 * strictly better by buildings within SPAWN_NEAR.
 */
export function pickSpawn(buildings, roads, declared) {
  const centres = buildings.map((b) => [(b.bb[0] + b.bb[1]) / 2, (b.bb[2] + b.bb[3]) / 2])
  const before = countNear(centres, declared[0], declared[1])
  if (!centres.length || !roads.length) return { x: declared[0], z: declared[1], before, after: before, moved: false }
  const snap = nearestRoadPoint(roads, median(centres.map((c) => c[0])), median(centres.map((c) => c[1])))
  const after = countNear(centres, snap.x, snap.z)
  return after > before
    ? { x: snap.x, z: snap.z, before, after, moved: true }
    : { x: declared[0], z: declared[1], before, after: before, moved: false }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = join(process.cwd(), 'src/game/districts')
  const rows = []
  for (const id of readdirSync(root).sort()) {
    const f = join(root, id, 'osm.json')
    if (!existsSync(f)) continue
    const d = JSON.parse(readFileSync(f, 'utf8'))
    if (!d.spawn || !d.buildings?.length || !d.roads?.length) continue
    const buildings = d.buildings.map((b) => ({
      bb: [
        Math.min(...b.p.map((q) => q[0])),
        Math.max(...b.p.map((q) => q[0])),
        Math.min(...b.p.map((q) => q[1])),
        Math.max(...b.p.map((q) => q[1])),
      ],
    }))
    const pick = pickSpawn(buildings, d.roads, d.spawn)
    rows.push({ id, ...pick })
  }
  const moved = rows.filter((r) => r.moved)
  const sum = (a) => a.reduce((t, r) => t + r.after, 0)
  const totalBefore = rows.reduce((t, r) => t + r.before, 0)
  const totalAfter = rows.reduce((t, r) => t + Math.max(r.before, r.after), 0)
  const med = (a) => median(a)
  console.log(`${rows.length} districts measured, ${moved.length} move`)
  console.log(`buildings within ${SPAWN_NEAR} m: total ${totalBefore} -> ${totalAfter}, median ${med(rows.map((r) => r.before))} -> ${med(rows.map((r) => Math.max(r.before, r.after)))}`)
  for (const r of moved.sort((a, b) => b.after - b.before)) console.log(`  ${r.id.padEnd(18)} ${String(r.before).padStart(4)} -> ${String(r.after).padStart(4)}`)
  const regressions = rows.filter((r) => Math.max(r.before, r.after) < r.before)
  if (regressions.length) {
    console.error(`REGRESSED: ${regressions.map((r) => r.id).join(', ')}`)
    process.exit(1)
  }
  console.log('no district regresses')
}
