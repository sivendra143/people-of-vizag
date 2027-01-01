'use client'

import * as THREE from 'three'
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Portal } from '../../world/Portal'
import { plane } from '../../geometry'
import { poly, ribbon, merged, flat, texFlat, windowTex, wallPlaster, sandMap, wallBox } from './kit'
import type { DistrictData } from './data'
import { inPoly } from './data'
import type { V2 } from '../rkbeach/osm'
/** Photograph aid only: the filler wall mapping from before the metre UVs. Off unless asked for. */
const FILL_STRETCH = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('fillstretch')
const BOARDS_OFF = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('noboards')
import { player } from '../../people/bodies'
import type { Zone } from '../dwarakanagar/zone'
import { Avatar, type AvatarState } from '../../characters/Avatar'
import { useGLTF } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { StreetKit } from './CoastExtras'
import { palmTrunkGeo, palmCrownGeo, canopyGeo, PALM_H } from '../../trees'
import { Box, Sign } from '../../world/kit'
import type { ZoneBoard, ZoneShelter } from '../dwarakanagar/zone'
import { ClockTower } from '../jagadamba/ClockTower'

/** The zone block plan (signboards, facades, Diamond Park, the bus station) loads only for the district that has one. */
const ZoneDetail = lazy(() => import('../dwarakanagar/ZoneDetail').then((m) => ({ default: m.ZoneDetail })))

/** Walker hair-cap colours (dark, natural). */

/** Saree/long-skirt tones for the women walkers. */

/** Dashed centre line and roadside tree positions along the bigger roads. */
function streetKit(data: DistrictData) {
  const dashes: V2[][] = []
  const trees: { x: number; z: number; s: number }[] = []
  let n = 0
  for (const r of data.roads) {
    if (!['primary', 'secondary', 'tertiary'].includes(r.k)) continue
    let acc = 0
    let treeAcc = 0
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1]
      const [bx, bz] = r.p[i]
      const L = Math.hypot(bx - ax, bz - az)
      if (L < 0.1) continue
      const ux = (bx - ax) / L
      const uz = (bz - az) / L
      for (let t = 0; t < L; t += 1) {
        acc += 1
        treeAcc += 1
        if (acc % 5 === 0) dashes.push([[ax + ux * t, az + uz * t], [ax + ux * Math.min(t + 2, L), az + uz * Math.min(t + 2, L)]])
        if (treeAcc >= 16) {
          treeAcc = 0
          n++
          const side = n % 2 ? 1 : -1
          const off = r.w / 2 + 4.5
          const x = ax + ux * t - uz * off * side
          const z = az + uz * t + ux * off * side
          if (!data.BUILDINGS.some((b) => x > b.bb[0] - 2 && x < b.bb[1] + 2 && z > b.bb[2] - 2 && z < b.bb[3] + 2) && !data.isSea(x, z)) trees.push({ x, z, s: 0.8 + ((n * 37) % 10) / 25 })
        }
      }
    }
  }
  return { dashes, trees: trees.slice(0, 1500) }
}

function Trees({ list }: { list: { x: number; z: number; s: number }[] }) {
  const { trunk, palm, leaf, tm, fm, lm } = useMemo(() => ({
    trunk: palmTrunkGeo(),
    palm: palmCrownGeo(),
    leaf: canopyGeo(),
    tm: new THREE.MeshStandardMaterial({ color: '#6B4B2A', roughness: 1 }),
    fm: new THREE.MeshStandardMaterial({ color: '#3F7D36', roughness: 0.9, side: THREE.DoubleSide, flatShading: true }),
    lm: new THREE.MeshStandardMaterial({ color: '#4E8A3E', roughness: 0.95, flatShading: true }),
  }), [])
  const ref = useMemo(() => ({ t: null as THREE.InstancedMesh | null, p: null as THREE.InstancedMesh | null, l: null as THREE.InstancedMesh | null }), [])
  const set = (kind: 't' | 'p' | 'l') => (m: THREE.InstancedMesh | null) => {
    if (!m || ref[kind] === m) return
    ref[kind] = m
    const d = new THREE.Object3D()
    list.forEach((p, i) => {
      const isPalm = i % 3 === 0 // every third roadside tree is a coconut palm
      const h = PALM_H * p.s * (isPalm ? 1 : 0.35)
      if (kind === 't') {
        d.position.set(p.x, 0, p.z)
        d.scale.set(p.s * (isPalm ? 1 : 0.45), p.s * (isPalm ? 1 : 0.35), p.s * (isPalm ? 1 : 0.45))
      } else if (kind === 'p') {
        if (!isPalm) { d.position.set(p.x, -50, p.z); d.scale.setScalar(0.0001) } else { d.position.set(p.x, h, p.z); d.scale.setScalar(p.s) }
      } else {
        if (isPalm) { d.position.set(p.x, -50, p.z); d.scale.setScalar(0.0001) } else { d.position.set(p.x, h, p.z); d.scale.setScalar(p.s * 1.15) }
      }
      d.rotation.set(0, (i * 1.7) % 6.28, 0)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  }
  if (!list.length) return null
  return (
    <>
      <instancedMesh ref={set('t')} args={[trunk, tm, list.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={set('p')} args={[palm, fm, list.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={set('l')} args={[leaf, lm, list.length]} castShadow frustumCulled={false} />
    </>
  )
}

/** Moving traffic: buses, autos and bikes running up and down the bigger OSM roads (instanced, ~70 per district). */
function Traffic({ data, at }: { data: DistrictData; at: [number, number] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const sim = useMemo(() => {
    const roads = data.roads.filter((r) => ['primary', 'secondary', 'tertiary'].includes(r.k) && r.p.length > 1).map((r) => {
      const cum = [0]
      for (let i = 1; i < r.p.length; i++) cum.push(cum[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]))
      return { p: r.p, w: r.w, cum, len: cum[cum.length - 1] }
    }).filter((r) => r.len > 60 && r.p.some((q) => Math.hypot(q[0] - at[0], q[1] - at[1]) < 450))
    const kinds = [
      { l: 10, w: 2.5, h: 3.2, c: '#C8372D', sp: 6 }, // bus
      { l: 2.6, w: 1.4, h: 1.7, c: '#F2C230', sp: 7.5 }, // auto
      { l: 2, w: 0.7, h: 1.3, c: '#2E4A7D', sp: 9 }, // bike
    ]
    // Where a vehicle sits at a given distance along its road, before the lateral offset.
    const pointOn = (r: { p: [number, number][]; cum: number[] }, s2: number) => {
      let j = 1
      while (j < r.cum.length - 1 && r.cum[j] < s2) j++
      const [ax, az] = r.p[j - 1]
      const [bx, bz] = r.p[j]
      const L = r.cum[j] - r.cum[j - 1] || 1
      const t = Math.max(0, Math.min(1, (s2 - r.cum[j - 1]) / L))
      return [ax + (bx - ax) * t, az + (bz - az) * t] as [number, number]
    }
    const v = roads.length ? Array.from({ length: 68 }, (_, i) => {
      const r = roads[(i * 7) % roads.length]
      const k = kinds[i % 3 === 0 ? 0 : i % 3]
      let s2 = ((i * 97) % 1000) / 1000 * r.len
      // A bus standing in the lane where the visitor steps out is a wall they cannot walk through, and
      // that is what the flat salmon slab in two districts turned out to be: the bus is the only red
      // three-metre box in the world. Each vehicle walks up its road until it is 14 m clear of the
      // arrival, so the first seconds are quiet and the traffic arrives on its own rather than the
      // street reading as empty.
      for (let n = 0; n < 80; n++) {
        const [px, pz] = pointOn(r, s2)
        if (Math.hypot(px - at[0], pz - at[1]) > 14) break
        s2 = s2 + 12 <= r.len ? s2 + 12 : 0
      }
      return { r, k, s: s2, dir: i % 2 ? 1 : -1, speed: k.sp * (0.8 + ((i * 13) % 10) / 25) }
    }) : []
    return { v, geo: new THREE.BoxGeometry(1, 1, 1) }
  }, [data, at])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.6 }), [])
  const d = useMemo(() => new THREE.Object3D(), [])
  const col = useMemo(() => new THREE.Color(), [])
  useFrame((_, dt) => {
    const m = ref.current
    if (!m) return
    sim.v.forEach((a, i) => {
      a.s += a.dir * a.speed * Math.min(dt, 0.1)
      // Wrap, do not reverse. Reversing flipped the lane offset with the direction, so a vehicle that
      // reached the end of its street jumped to the far side of the road and drove backwards down it.
      // Wrapping keeps it on its own side and reads as traffic leaving one end and arriving at the other.
      if (a.s > a.r.len) a.s -= a.r.len
      else if (a.s < 0) a.s += a.r.len
      let j = 1
      while (j < a.r.cum.length - 1 && a.r.cum[j] < a.s) j++
      const [ax, az] = a.r.p[j - 1]
      const [bx, bz] = a.r.p[j]
      const L = a.r.cum[j] - a.r.cum[j - 1] || 1
      const t = (a.s - a.r.cum[j - 1]) / L
      const ux = (bx - ax) / L
      const uz = (bz - az) / L
      const off = a.r.w / 4 * a.dir // keep to the left of travel
      d.position.set(ax + (bx - ax) * t - uz * off, a.k.h / 2 + 0.1, az + (bz - az) * t + ux * off)
      d.rotation.set(0, Math.atan2(-uz * a.dir, ux * a.dir), 0)
      d.scale.set(a.k.l, a.k.h, a.k.w)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
      m.setColorAt(i, col.set(a.k.c))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  if (!sim.v.length) return null
  return <instancedMesh ref={ref} args={[sim.geo, mat, sim.v.length]} frustumCulled={false} castShadow />
}


/** Moving cars: real CC0 KayKit city car models (sedan, hatchback, station wagon, taxi, police) as instanced meshes, one draw per model. */
const CAR_MODELS = ['car_sedan', 'car_hatchback', 'car_stationwagon', 'car_taxi', 'car_police']
const withBasePath = (f: string) => (process.env.NEXT_PUBLIC_BASE_PATH || '') + f
const CAR_URLS = CAR_MODELS.map((m) => withBasePath(`/models/vehicles/${m}.gltf`))
function carGeometry(scene: THREE.Group) {
  const geos: THREE.BufferGeometry[] = []
  scene.updateMatrixWorld(true)
  scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const g = m.geometry.clone().applyMatrix4(o.matrixWorld)
    for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key)
    geos.push(g)
  })
  const merged = mergeGeometries(geos, false)!
  merged.computeBoundingBox()
  const bb = merged.boundingBox!
  const size = new THREE.Vector3()
  bb.getSize(size)
  const s = 4.3 / Math.max(size.x, size.z)
  merged.scale(s, s, s)
  merged.computeBoundingBox()
  merged.translate(0, -merged.boundingBox!.min.y + 0.02, 0)
  return merged
}
function TrafficCars({ data, at }: { data: DistrictData; at: [number, number] }) {
  const gltfs = useGLTF(CAR_URLS)
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  const sim = useMemo(() => {
    const roads = data.roads.filter((r) => ['primary', 'secondary', 'tertiary'].includes(r.k) && r.p.length > 1).map((r) => {
      const cum = [0]
      for (let i = 1; i < r.p.length; i++) cum.push(cum[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]))
      return { p: r.p, w: r.w, cum, len: cum[cum.length - 1] }
    }).filter((r) => r.len > 60 && r.p.some((q) => Math.hypot(q[0] - at[0], q[1] - at[1]) < 450))
      .map((r) => {
        let bi = 0, bd = 1e9
        r.p.forEach((q, k) => { const dd = Math.hypot(q[0] - at[0], q[1] - at[1]); if (dd < bd) { bd = dd; bi = k } })
        return { ...r, at: r.cum[bi], bd }
      }).sort((a, b) => a.bd - b.bd)
    const v = roads.length ? Array.from({ length: 34 }, (_, i) => {
      const close = i < 20
      const r = close ? roads[i % Math.min(roads.length, 4)] : roads[(i * 7 + 3) % roads.length]
      let s0v = close ? Math.max(0, Math.min(r.len, r.at + ((i * 23) % 90) - 45)) : ((i * 37) % 1000) / 1000 * r.len
      // Same rule as the buses: no vehicle starts within 14 m of where the visitor appears, so the first
      // frame of a district is a street rather than a car bonnet.
      for (let n = 0; n < 80; n++) {
        let j = 1
        while (j < r.cum.length - 1 && r.cum[j] < s0v) j++
        const [ax2, az2] = r.p[j - 1]
        const [bx2, bz2] = r.p[j]
        const L2 = r.cum[j] - r.cum[j - 1] || 1
        const t2 = Math.max(0, Math.min(1, (s0v - r.cum[j - 1]) / L2))
        if (Math.hypot(ax2 + (bx2 - ax2) * t2 - at[0], az2 + (bz2 - az2) * t2 - at[1]) > 14) break
        s0v = s0v + 12 <= r.len ? s0v + 12 : 0
      }
      return { r, m: i % CAR_MODELS.length, s: s0v, dir: i % 2 ? 1 : -1, speed: 8 * (0.8 + ((i * 13) % 10) / 25) }
    }) : []
    return { v }
  }, [data, at])
  const models = useMemo(() => gltfs.map((g) => {
    const geo = carGeometry(g.scene)
    let mat: THREE.Material | undefined
    g.scene.traverse((o) => { const m = o as THREE.Mesh; if (!mat && m.isMesh) mat = m.material as THREE.Material })
    return { geo, mat: mat ?? new THREE.MeshStandardMaterial() }
  }), [gltfs])
  const d = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, dt) => {
    sim.v.forEach((a, i) => {
      const m = refs.current[a.m]
      if (!m) return
      a.s += a.dir * a.speed * Math.min(dt, 0.1)
      // Wrap, do not reverse. Reversing flipped the lane offset with the direction, so a vehicle that
      // reached the end of its street jumped to the far side of the road and drove backwards down it.
      // Wrapping keeps it on its own side and reads as traffic leaving one end and arriving at the other.
      if (a.s > a.r.len) a.s -= a.r.len
      else if (a.s < 0) a.s += a.r.len
      let j = 1
      while (j < a.r.cum.length - 1 && a.r.cum[j] < a.s) j++
      const [ax, az] = a.r.p[j - 1]
      const [bx, bz] = a.r.p[j]
      const L = a.r.cum[j] - a.r.cum[j - 1] || 1
      const t = (a.s - a.r.cum[j - 1]) / L
      const ux = (bx - ax) / L
      const uz = (bz - az) / L
      const off = a.r.w / 4 * a.dir // keep to the left of travel
      d.position.set(ax + (bx - ax) * t - uz * off, 0.02, az + (bz - az) * t + ux * off)
      d.rotation.set(0, Math.atan2(-uz * a.dir, ux * a.dir) + Math.PI / 2, 0)
      d.scale.setScalar(1)
      d.updateMatrix()
      const per = sim.v.filter((x) => x.m === a.m)
      m.setMatrixAt(per.indexOf(a), d.matrix)
    })
    refs.current.forEach((m) => { if (m) m.instanceMatrix.needsUpdate = true })
  })
  if (!sim.v.length) return null
  const counts = CAR_MODELS.map((_, mi) => sim.v.filter((x) => x.m === mi).length)
  return (
    <group>
      {models.map((mm, mi) => counts[mi] > 0 && (
        <instancedMesh key={mi} ref={(r) => { refs.current[mi] = r }} args={[mm.geo, mm.mat, counts[mi]]} frustumCulled={false} castShadow />
      ))}
    </group>
  )
}

/** Generic local pedestrians: CC0 Quaternius GLB avatars (same roster as the player) walking footpath edges near the spawn. Not real people. */
const WALKER_CHARS = ['designer', 'developer', 'founder', 'maker', 'creative', 'pm', 'rockstar', 'investor', 'hero', 'moonshot']
function Walkers({ data }: { data: DistrictData }) {
  const sim = useMemo(() => {
    const near = (q: V2) => Math.hypot(q[0] - data.spawn[0], q[1] - data.spawn[1]) < 260
    const roads = data.roads.filter((r) => r.p.length > 1 && r.p.some(near)).map((r) => {
      const cum = [0]
      for (let i = 1; i < r.p.length; i++) cum.push(cum[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]))
      let bi = 0, bd = 1e9
      r.p.forEach((q, k) => { const dd = Math.hypot(q[0] - data.spawn[0], q[1] - data.spawn[1]); if (dd < bd) { bd = dd; bi = k } })
      return { p: r.p, w: r.w, cum, len: cum[cum.length - 1], bd, at: cum[bi] }
    }).filter((r) => r.len > 25).sort((a, b) => a.bd - b.bd)
    type Road = { p: V2[]; w: number; cum: number[]; len: number; bd: number; at: number }
    // Walkers 0-11 get re-anchored onto a crossing ring around the player's live position at runtime (see useFrame); the rest walk real road edges near the spawn.
    const v = roads.length ? Array.from({ length: 30 }, (_, i) => {
      const close = i < 24
      const r = close ? roads[i % Math.min(roads.length, 6)] : roads[(i * 11) % roads.length]
      const s0v = close ? Math.max(0, Math.min(r.len, r.at + ((i * 13) % 50) - 25)) : (((i * 53) % 1000) / 1000) * r.len
      return { r: r as Road, char: WALKER_CHARS[i % WALKER_CHARS.length], s: s0v, dir: i % 2 ? 1 : -1, sp: 1.0 + ((i * 7) % 10) / 14, h: 0.92 + ((i * 3) % 6) / 40, side: i % 3 === 0 ? -1 : 1, state: { current: { mode: 'walk', speed: 1.2, waveUntil: 0 } as AvatarState } }
    }) : []
    return { v }
  }, [data])
  const groups = useRef<(THREE.Group | null)[]>([])
  const anchor = useRef({ x: 0, z: 0, done: false })
  useFrame((st, dt) => {
    // Anchor 12 crossing walkers around where the player actually is (entry or after a teleport), 8-16 m out, all headings.
    if (player.pos) {
      const dx = player.pos.x - anchor.current.x
      const dz = player.pos.z - anchor.current.z
      if (!anchor.current.done || Math.hypot(dx, dz) > 60) {
        anchor.current = { x: player.pos.x, z: player.pos.z, done: true }
        for (let k = 0; k < 12 && k < sim.v.length; k++) {
          const th = (k / 12) * Math.PI * 2 + 0.35
          const rr = 9 + (k % 3) * 3
          const cx = anchor.current.x + Math.cos(th) * rr
          const cz = anchor.current.z + Math.sin(th) * rr
          const tx = -Math.sin(th)
          const tz = Math.cos(th)
          const a = sim.v[k]
          a.r = { p: [[cx - tx * 6, cz - tz * 6], [cx + tx * 6, cz + tz * 6]], w: 2, cum: [0, 12], len: 12, bd: 0, at: 6 }
          a.s = (k * 1.9) % 12
        }
      }
    }
    sim.v.forEach((a, i) => {
      const g = groups.current[i]
      if (!g) return
      a.s += a.dir * a.sp * Math.min(dt, 0.1)
      if (a.s > a.r.len) { a.s = a.r.len; a.dir = -1 } else if (a.s < 0) { a.s = 0; a.dir = 1 }
      let j = 1
      while (j < a.r.cum.length - 1 && a.r.cum[j] < a.s) j++
      const [ax, az] = a.r.p[j - 1]
      const [bx, bz] = a.r.p[j]
      const L = a.r.cum[j] - a.r.cum[j - 1] || 1
      const tt = (a.s - a.r.cum[j - 1]) / L
      const ux = (bx - ax) / L
      const uz = (bz - az) / L
      const off = (a.r.w / 2 + 1.2) * a.side
      const px = ax + (bx - ax) * tt - uz * off
      const pz = az + (bz - az) * tt + ux * off
      g.position.set(px, 0, pz)
      g.rotation.y = Math.atan2(ux * a.dir, uz * a.dir)
      g.scale.setScalar(a.h)
      a.state.current.speed = a.sp
    })
  })
  if (!sim.v.length) return null
  return (
    <group>
      {sim.v.map((a, i) => (
        <group key={i} ref={(g) => { groups.current[i] = g }}>
          <Avatar id={a.char} state={a.state} />
        </group>
      ))}
    </group>
  )
}

/** Name boards for OSM-named buildings near the spawn. Text comes straight from OSM name tags. */
function Signs({ data }: { data: DistrictData }) {
  const list = useMemo(() => {
    const clean = (n: string) => n.split(';')[0].trim().slice(0, 28)
    return data.BUILDINGS.filter((b) => b.name)
      .map((b) => ({ x: (b.bb[0] + b.bb[1]) / 2, z: (b.bb[2] + b.bb[3]) / 2, y: b.h + 2.5, t: clean(b.name) }))
      .sort((a, b) => Math.hypot(a.x - data.spawn[0], a.z - data.spawn[1]) - Math.hypot(b.x - data.spawn[0], b.z - data.spawn[1]))
      .slice(0, 40)
  }, [data])
  const sprites = useMemo(() => list.map((p) => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 96
    const g = c.getContext('2d')!
    g.fillStyle = '#1B2236'
    g.fillRect(0, 0, 512, 96)
    g.fillStyle = '#F5B82E'
    g.fillRect(0, 88, 512, 8)
    g.fillStyle = '#FFFFFF'
    g.font = 'bold 44px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(p.t.toUpperCase(), 256, 44, 490)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }), [list])
  return (
    <>
      {list.map((p, i) => (
        <sprite key={i} position={[p.x, p.y, p.z]} scale={[8, 1.5, 1]}>
          <spriteMaterial map={sprites[i]} depthWrite={false} sizeAttenuation />
        </sprite>
      ))}
    </>
  )
}

/** Renders any OSM district: footprints extruded, roads, parks, beach and sea. (c) OpenStreetMap contributors. */
const seaTime = { value: 0 }
/** A bus shelter: two posts, a roof slab, a bench and the slat panel that carries the bay's name. */
function ZoneBusShelter({ s }: { s: ZoneShelter }) {
  const half = s.w / 2
  const posts: [number, number][] = [
    [-half + 0.2, -s.d / 2 + 0.2],
    [half - 0.2, -s.d / 2 + 0.2],
    [-half + 0.2, s.d / 2 - 0.2],
    [half - 0.2, s.d / 2 - 0.2],
  ]
  return (
    <group position={[s.x, 0, s.z]} rotation={[0, s.rot, 0]}>
      {posts.map(([px, pz], i) => (
        <Box key={`p${i}`} s={[0.09, s.h, 0.09]} p={[px, s.h / 2, pz]} c="#3A4149" metal={0.35} rough={0.5} grade={false} />
      ))}
      <Box s={[s.w, 0.12, s.d]} p={[0, s.h, 0]} c="#2B3138" rough={0.6} grade={false} />
      {/* the slat panel the bay's name is raised on */}
      <Box s={[s.w - 0.4, s.h - 0.5, 0.1]} p={[0, (s.h - 0.5) / 2 + 0.25, -s.d / 2 + 0.15]} c="#1B2025" rough={0.7} grade={false} />
      {Array.from({ length: 11 }).map((_, i) => (
        <Box
          key={`s${i}`}
          s={[0.07, s.h - 0.6, 0.04]}
          p={[-half + 0.5 + i * ((s.w - 1) / 10), (s.h - 0.6) / 2 + 0.3, -s.d / 2 + 0.21]}
          c="#333A41"
          rough={0.8}
          grade={false}
        />
      ))}
      <Box s={[s.w - 0.9, 0.08, 0.42]} p={[0, 0.46, -s.d / 2 + 0.5]} c="#4A5259" rough={0.7} grade={false} />
      <Box s={[s.w - 0.9, 0.06, 0.42]} p={[0, 0.86, -s.d / 2 + 0.5]} c="#4A5259" rough={0.7} grade={false} />
    </group>
  )
}

/** Real shop names on the fascia boards of the generic OSM buildings.
    The wall shader paints one board per bay on a world-anchored 3.2 m grid, so the text is laid on the
    same grid from the same seed: a name that does not sit on its own board reads as a sticker. The name
    comes from the business rows, and a bay only takes one when the business really belongs to it: inside
    this building's own footprint first, and failing that within 12 m. Blank beats wrong on a street the
    client knows. */
type GBiz = { name: string; nameTe?: string; x: number; z: number }
type GBuilding = { p: number[][]; h: number }
type GQuad = { pos: number[]; uv: number[]; nrm: number[] }

function gFascia(buildings: GBuilding[], rows: GBiz[]) {
  const out: GBiz[] = []
  const quads: GQuad[] = []
  const used = new Set<number>()
  const fr = (x: number) => x - Math.floor(x)
  for (const b of buildings) {
    if (b.h < 3.4) continue
    let bi = 0
    let bl = 0
    for (let k = 0; k < b.p.length; k++) {
      const q = b.p[k]
      const w = b.p[(k + 1) % b.p.length]
      const L = Math.hypot(w[0] - q[0], w[1] - q[1])
      if (L > bl) { bl = L; bi = k }
    }
    if (bl < 4) continue
    const q = b.p[bi]
    const w = b.p[(bi + 1) % b.p.length]
    const cx = b.p.reduce((s, p2) => s + p2[0], 0) / b.p.length
    const cz = b.p.reduce((s, p2) => s + p2[1], 0) / b.p.length
    let nx = -(w[1] - q[1]) / bl
    let nz = (w[0] - q[0]) / bl
    const mx = (q[0] + w[0]) / 2
    const mz = (q[1] + w[1]) / 2
    let flipped = false
    if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; flipped = true }
    const uxE = (w[0] - q[0]) / bl
    const uzE = (w[1] - q[1]) / bl
    const alongZ = Math.abs(nx) >= Math.abs(nz)
    const duAt = (x: number, z: number) => (alongZ ? z : x)
    const du0 = duAt(q[0], q[1])
    const du1 = duAt(w[0], w[1])
    const dSpan = du1 - du0
    if (Math.abs(dSpan) < 0.01) continue
    const lo = Math.min(du0, du1)
    const hi = Math.max(du0, du1)
    let bwB = 0
    for (const qq of b.p) bwB = Math.max(bwB, Math.abs(qq[0] - b.p[0][0]) + Math.abs(qq[1] - b.p[0][1]))
    const hshB = Math.abs(Math.sin(b.p[0][0] * 12.9898 + b.p[0][1] * 78.233)) % 1
    const vvB = bwB >= 12 ? 2 : Math.floor(((hshB * 7) % 1) * 2)
    for (let bxi = Math.floor(lo / 3.2); bxi <= Math.floor(hi / 3.2); bxi++) {
      const sd = fr(Math.sin((bxi + vvB * 13.7) * 12.9898 + (-1 + vvB * 13.7) * 78.233) * 43758.5453)
      if (fr(sd * 11.3) < 0.12) continue
      const gfA = 0.12 + sd * 0.10 + vvB * 0.02
      const gfB = 1.0 - (0.12 + fr(sd * 7.31) * 0.10 + vvB * 0.02)
      const gfTop = 2.30 + vvB * 0.08 + fr(sd * 3.7) * 0.36
      const dA = Math.max(lo, bxi * 3.2 + gfA * 3.2 + 0.12)
      const dB = Math.min(hi, bxi * 3.2 + gfB * 3.2 - 0.12)
      if (dB - dA < 0.5) continue
      const tm = ((dA + dB) / 2 - du0) / dSpan
      const bx = q[0] + uxE * bl * tm
      const bz = q[1] + uzE * bl * tm
      // Footprint first, distance second, blank third.
      let pick = -1
      let bd = 1e9
      for (let i = 0; i < rows.length; i++) {
        if (used.has(i)) continue
        if (!inPoly(rows[i].x, rows[i].z, b.p as unknown as V2[])) continue
        const dd = Math.hypot(rows[i].x - bx, rows[i].z - bz)
        if (dd < bd) { bd = dd; pick = i }
      }
      if (pick < 0) {
        bd = 12
        for (let i = 0; i < rows.length; i++) {
          if (used.has(i)) continue
          const dd = Math.hypot(rows[i].x - bx, rows[i].z - bz)
          if (dd < bd) { bd = dd; pick = i }
        }
      }
      if (pick < 0) continue
      used.add(pick)
      if (out.length >= 160) break
      const cell = out.length
      out.push(rows[pick])
      const t0 = (dA - du0) / dSpan
      const t1 = (dB - du0) / dSpan
      const yA = gfTop + 0.15
      const hg = 0.42
      let ax = q[0] + uxE * bl * t0
      let az = q[1] + uzE * bl * t0
      let bx2 = q[0] + uxE * bl * t1
      let bz2 = q[1] + uzE * bl * t1
      if (flipped) { const sx = ax, sz = az; ax = bx2; az = bz2; bx2 = sx; bz2 = sz }
      const off = 0.06
      const ax3 = ax + nx * off
      const az3 = az + nz * off
      const bx3 = bx2 + nx * off
      const bz3 = bz2 + nz * off
      const u0 = (cell % 4) / 4
      const v0 = 1 - (Math.floor(cell / 4) + 1) / 24
      quads.push({
        pos: [ax3, yA, az3, bx3, yA, bz3, bx3, yA + hg, bz3, ax3, yA, az3, bx3, yA + hg, bz3, ax3, yA + hg, az3],
        uv: [u0, v0, u0 + 0.25, v0, u0 + 0.25, v0 + 1 / 24, u0, v0, u0 + 0.25, v0 + 1 / 24, u0, v0 + 1 / 24],
        nrm: [nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz],
      })
    }
  }
  return { names: out, quads }
}

function GenericFascia({ buildings, pois }: { buildings: GBuilding[]; pois: { n: string; x: number; z: number; te?: string }[] }) {
  const rows = useMemo<GBiz[]>(() => pois.map((p) => ({ name: p.n, nameTe: p.te, x: p.x, z: p.z })), [pois])
  const built = useMemo(() => {
    if (!rows.length || !buildings.length || typeof document === 'undefined') return null
    const { names, quads } = gFascia(buildings, rows)
    if (!names.length) return null
    const COLS = 4
    const CW = 512
    const CH = 112
    const cv = document.createElement('canvas')
    cv.width = COLS * CW
    cv.height = 24 * CH
    const g = cv.getContext('2d')!
    g.clearRect(0, 0, cv.width, cv.height)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineWidth = 9
    g.strokeStyle = 'rgba(0,0,0,0.55)'
    g.fillStyle = '#FFFFFF'
    names.forEach((nm, i) => {
      const x = (i % COLS) * CW
      const yy = Math.floor(i / COLS) * CH
      const te = (nm.nameTe ?? '').trim()
      if (te) {
        g.font = 'bold 40px sans-serif'
        g.strokeText(te, x + CW / 2, yy + CH * 0.33, CW - 24)
        g.fillText(te, x + CW / 2, yy + CH * 0.33, CW - 24)
        g.font = 'bold 44px sans-serif'
        g.strokeText(nm.name.toUpperCase(), x + CW / 2, yy + CH * 0.72, CW - 24)
        g.fillText(nm.name.toUpperCase(), x + CW / 2, yy + CH * 0.72, CW - 24)
      } else {
        g.font = 'bold 62px sans-serif'
        g.strokeText(nm.name.toUpperCase(), x + CW / 2, yy + CH / 2, CW - 24)
        g.fillText(nm.name.toUpperCase(), x + CW / 2, yy + CH / 2, CW - 24)
      }
    })
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quads.flatMap((q) => q.pos)), 3))
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(quads.flatMap((q) => q.nrm)), 3))
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(quads.flatMap((q) => q.uv)), 2))
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.4, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    return { geo, mat, count: names.length }
  }, [rows, buildings])
  if (!built) return null
  return <mesh geometry={built.geo} material={built.mat} />
}

// A board cell is 512 px wide and the glyph is 94 px: a name that measures wider than the cell can
// hold has to go onto two or three lines, which means a taller board on that bay. The wall shader
// needs the same answer (it paints the board), so the test lives here, once, and both use it.
const BOARD_CELL_W = 512
const BOARD_GLYPH_ONE = 94
let boardMeasure: CanvasRenderingContext2D | null | undefined
function boardCtx() {
  if (boardMeasure === undefined) {
    boardMeasure = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null
  }
  return boardMeasure
}
function boardFitsOne(nm: string) {
  const c = boardCtx()
  if (!c) return true
  c.font = `bold ${BOARD_GLYPH_ONE}px sans-serif`
  return c.measureText(nm.toUpperCase()).width <= BOARD_CELL_W - 24
}
// A long name is wrapped at BOARD_GLYPH_MULTI px into as many lines as it needs, never sliced and
// never abbreviated: three lines or fewer sit on a 0.63 m board, four on a 0.84 m one, and a name
// that still overflows four lines is drawn smaller until it fits, not cut.
const BOARD_GLYPH_MULTI = 55
function boardLayout(nm: string) {
  const c = boardCtx()
  const label = nm.toUpperCase()
  if (!c) return { lines: [label], size: BOARD_GLYPH_MULTI }
  let size = BOARD_GLYPH_MULTI
  let lines: string[] = []
  for (; size >= 44; size -= 2) {
    c.font = `bold ${size}px sans-serif`
    lines = []
    let cur = ''
    for (const word of label.split(/\s+/).filter(Boolean)) {
      const t = cur ? cur + ' ' + word : word
      if (!cur || c.measureText(t).width <= BOARD_CELL_W - 24) cur = t
      else { lines.push(cur); cur = word }
    }
    if (cur) lines.push(cur)
    if (lines.length <= 4) break
  }
  return { lines, size: Math.max(44, size) }
}
function boardClass(nm: string) {
  if (boardFitsOne(nm)) return 0
  return boardLayout(nm).lines.length <= 3 ? 1 : 2
}

export function GenericWorld({ data, portal, zone }: { data: DistrictData; portal: { x: number; z: number; face: number }; zone?: Zone }) {
  // QA: ?qaosm=1 exposes the lights and the materials of an OSM district, because the black
  // facades show here and ?comp=1 only exists in RK Beach. Read-only except paint() and hemi(),
  // which are how a probe tells an unlit face from a missing colour.
  const { scene } = useThree()
  useEffect(() => {
    if (typeof window === 'undefined' || !new URLSearchParams(window.location.search).has('qaosm')) return
    const w = window as unknown as Record<string, unknown>
    const lights = () => {
      const out: { t: string; i: number; c: string }[] = []
      scene.traverse((o) => {
        const l = o as unknown as THREE.Light
        if (l.isLight) out.push({ t: l.type, i: l.intensity, c: '#' + l.color.getHexString() })
      })
      return out
    }
    w.__osm = {
      lights,
      mats: () => {
        const seen = new Map<string, number>()
        scene.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
          for (const x of Array.isArray(m) ? m : m ? [m] : []) {
            const s = x as THREE.MeshStandardMaterial
            const k = `${x.type} color=${s.color ? '#' + s.color.getHexString() : '-'} vc=${!!s.vertexColors} map=${!!s.map}`
            seen.set(k, (seen.get(k) ?? 0) + 1)
          }
        })
        return [...seen.entries()]
      },
      paint: (hex: string) => {
        let n = 0
        scene.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial
          if (m && m.color && !m.vertexColors && m.color.getHex() < 0x111111) {
            m.color.set(hex)
            m.needsUpdate = true
            n++
          }
        })
        return n
      },
      hemi: (v: number) => {
        let n = 0
        scene.traverse((o) => {
          const l = o as unknown as THREE.HemisphereLight
          if (l.isHemisphereLight) {
            l.intensity = v
            n++
          }
        })
        return n
      },
    }
  }, [scene])
  useFrame((s) => {
    seaTime.value = s.clock.elapsedTime
  })
  const g = useMemo(() => {
    const roads = data.roads.filter((r) => !['footway', 'steps', 'cycleway', 'path'].includes(r.k))
    const paths = data.roads.filter((r) => ['footway', 'steps', 'cycleway', 'path'].includes(r.k))
    const wide = roads.filter((r) => ['primary', 'secondary', 'tertiary'].includes(r.k))
    const area = (k: string[]) => data.areas.filter((a) => k.includes(a.k))
    const rot = (x: THREE.BufferGeometry, y: number) => (x.rotateX(-Math.PI / 2), x.translate(0, y, 0), x)
    const C = data.coast
    let sea: THREE.BufferGeometry | null = null
    if (C.length > 2) {
      const [a, b] = [C[0], C[C.length - 1]]
      const dx = b[0] - a[0]
      const dz = b[1] - a[1]
      const L = Math.hypot(dx, dz) || 1
      const nx = (-dz / L) * 4000 // right of travel in x-east, z-south
      const nz = (dx / L) * 4000
      const ex = (dx / L) * 4000
      const ez = (dz / L) * 4000
      sea = rot(new THREE.ShapeGeometry(poly([[a[0] - ex, a[1] - ez], ...C, [b[0] + ex, b[1] + ez], [b[0] + ex + nx, b[1] + ez + nz], [a[0] - ex + nx, a[1] - ez + nz]] as V2[])), 0.03)
    }
    // Animated foam ribbon hugging the coastline: a strip from just landward of the
    // coast polyline to ~7m seaward, alpha pulsing along its length like surf.
    let foam: THREE.BufferGeometry | null = null
    if (C.length > 2) {
      const fpos: number[] = []
      const faT: number[] = []
      const faV: number[] = []
      const fidx: number[] = []
      let dist = 0
      for (let i = 0; i < C.length; i++) {
        const p = C[i]
        const q = C[Math.min(i + 1, C.length - 1)]
        const r = C[Math.max(i - 1, 0)]
        let ddx = q[0] - r[0]
        let ddz = q[1] - r[1]
        const LL = Math.hypot(ddx, ddz) || 1
        ddx /= LL
        ddz /= LL
        const fnx = -ddz // seaward side, matching the sea polygon above
        const fnz = ddx
        if (i > 0) dist += Math.hypot(p[0] - C[i - 1][0], p[1] - C[i - 1][1])
        fpos.push(p[0] - fnx * 1.5, 0, p[1] - fnz * 1.5)
        fpos.push(p[0] + fnx * 7, 0, p[1] + fnz * 7)
        faT.push(dist, dist)
        faV.push(0, 1)
        if (i > 0) {
          const b2 = i * 2
          fidx.push(b2 - 2, b2 - 1, b2, b2 - 1, b2 + 1, b2)
        }
      }
      const fg = new THREE.BufferGeometry()
      fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3))
      fg.setAttribute('aT', new THREE.Float32BufferAttribute(faT, 1))
      fg.setAttribute('aV', new THREE.Float32BufferAttribute(faV, 1))
      fg.setIndex(fidx)
      fg.translate(0, 0.045, 0)
      foam = fg
    }
    const kit = streetKit(data)
    const sideG: THREE.BufferGeometry[] = []
    const roofG: THREE.BufferGeometry[] = []
    for (const b of data.BUILDINGS) {
      const e = new THREE.ExtrudeGeometry(poly(b.p), { depth: b.h, bevelEnabled: false })
      e.rotateX(-Math.PI / 2)
      // Tone per building: the district data gives a base colour, but neighbours sharing it read as one
      // long wall. This jitters each building around its own colour, so the row varies without inventing
      // a palette the data does not have.
      const th = Math.abs(Math.sin(b.p[0][0] * 7.31 + b.p[0][1] * 3.77)) % 1
      const col = new THREE.Color(b.color).multiplyScalar(0.80 + th * 0.40)
      const roofCol = new THREE.Color('#9A9890').lerp(col, 0.25)
      for (const grp of e.groups) {
        const part = new THREE.BufferGeometry()
        for (const name of ['position', 'normal', 'uv'] as const) {
          const a = e.getAttribute(name)
          part.setAttribute(name, new THREE.BufferAttribute((a.array as Float32Array).slice(grp.start * a.itemSize, (grp.start + grp.count) * a.itemSize), a.itemSize))
        }
        const c = grp.materialIndex === 0 ? roofCol : col
        const cols = new Float32Array(grp.count * 3)
        for (let i = 0; i < grp.count; i++) cols.set([c.r, c.g, c.b], i * 3)
        part.setAttribute('color', new THREE.BufferAttribute(cols, 3))
        if (grp.materialIndex !== 0) {
          // Window rhythm and variant, chosen per footprint from its own position, so they are stable
          // across loads and two neighbours rarely share one.
          const hsh = Math.abs(Math.sin(b.p[0][0] * 12.9898 + b.p[0][1] * 78.233)) % 1
          // One window cell size for every building. Varying it per building made each row sit at its
          // own floor height, so neighbours' windows interleaved and the wall read as broken; rows and
          // columns line up only if the cell is the same everywhere.
          const cell = 3.2
          const uvs = part.getAttribute('uv') as THREE.BufferAttribute
          for (let k = 0; k < uvs.count; k++) uvs.setXY(k, uvs.getX(k) * (3.2 / cell), uvs.getY(k) * (3.2 / cell))
          // Painted band on every front wide enough to carry one, not on one building in three.
          let bw = 0
          for (const q of b.p) bw = Math.max(bw, Math.abs(q[0] - b.p[0][0]) + Math.abs(q[1] - b.p[0][1]))
          const vv = bw >= 12 ? 2 : Math.floor(((hsh * 7) % 1) * 2)
          // The high bit of aVar marks a building too short to carry its board at 3.50-4.20; the wall
          // shader reads it as vShort and the board and the awning below follow the same rule.
          const cls = b.shops.reduce((m, nm) => Math.max(m, boardClass(nm)), 0)
          const vvA = vv + (b.h < 4.4 ? 4 : 0) + (cls >= 1 ? 8 : 0) + (cls >= 2 ? 16 : 0)
          part.setAttribute('aVar', new THREE.BufferAttribute(new Float32Array(grp.count).fill(vvA), 1))
        }
        ;(grp.materialIndex === 0 ? roofG : sideG).push(part)
      }
    }
    // Awnings: slanted canvas strips on the longest edge of OSM commercial buildings
    // (building=commercial only, nearest 140 to the spawn). Deterministic colours.
    const awnG: THREE.BufferGeometry[] = []
    const shopG: THREE.BufferGeometry[] = []
    const AWN = ['#C8402A', '#2F5D8C', '#3F8F6B', '#D9783A', '#E3B341', '#7A9CC6']
    const inZoneBox = (x: number, z: number) => !!zone && x > zone.bounds[0] && x < zone.bounds[1] && z > zone.bounds[2] && z < zone.bounds[3]
    // zone C: any building that really holds shops gets a frontage, not just tagged commercial ones;
    // zone D: buildings inside a ZoneDetail box are built in detail there, so skip them here
    const commercial = data.BUILDINGS.filter(
      (b) => (b.t === 'commercial' || b.shops.length > 0) && b.h >= 3.4 && !inZoneBox((b.bb[0] + b.bb[1]) / 2, (b.bb[2] + b.bb[3]) / 2),
    )
      .map((b, i) => ({ b, i, d: Math.hypot((b.bb[0] + b.bb[1]) / 2 - data.spawn[0], (b.bb[2] + b.bb[3]) / 2 - data.spawn[1]) }))
      .sort((x, y) => x.d - y.d)
      .slice(0, 220)
    for (const { b, i } of commercial) {
      let bi = 0
      let bl = 0
      for (let k = 0; k < b.p.length; k++) {
        const q = b.p[k]
        const w = b.p[(k + 1) % b.p.length]
        const L = Math.hypot(w[0] - q[0], w[1] - q[1])
        if (L > bl) { bl = L; bi = k }
      }
      if (bl < 4) continue
      const q = b.p[bi]
      const w = b.p[(bi + 1) % b.p.length]
      const cx = b.p.reduce((s, p2) => s + p2[0], 0) / b.p.length
      const cz = b.p.reduce((s, p2) => s + p2[1], 0) / b.p.length
      let nx = -(w[1] - q[1]) / bl
      let nz = (w[0] - q[0]) / bl
      const mx = (q[0] + w[0]) / 2
      const mz = (q[1] + w[1]) / 2
      if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz }
      // AWNINGS, ONE PER SHOP AT THAT SHOP'S OWN WIDTH. A single strip across the whole front read as a
      // ribbon stuck on the wall above the openings, whatever the shops under it did. The wall shader
      // already decides each bay's opening width from that bay's own seed, so each awning follows the
      // same seed and the same 3.2 m cell: it spans its own opening and stops at its own pier.
      // A canopy never hangs in front of a board. On a building tall enough to carry its board at
      // 3.50-4.20 the canopy stays where it was, tucked just under that board. On a shorter one the
      // board keeps its old place, so the canopy drops below it instead: shallower and less deep,
      // because at this height a 2 m projection would be a lid over the pavement.
      const shortB = b.h < 4.4
      const out = shortB ? 1.4 : 2.0
      const y0 = shortB ? 0 : Math.min(b.h - 0.4, 3.45)
      const y1 = shortB ? 0 : y0 - 1.0
      const pale = new THREE.Color('#F0E9DA')
      const hshA = Math.abs(Math.sin(b.p[0][0] * 12.9898 + b.p[0][1] * 78.233)) % 1
      let bwid = 0
      for (const qq of b.p) bwid = Math.max(bwid, Math.abs(qq[0] - b.p[0][0]) + Math.abs(qq[1] - b.p[0][1]))
      const vv = bwid >= 12 ? 2 : Math.floor(((hshA * 7) % 1) * 2)
      const fract1 = (x: number) => x - Math.floor(x)
      const alongZ = Math.abs(nx) >= Math.abs(nz)
      const du0 = alongZ ? q[1] : q[0]
      const du1 = alongZ ? w[1] : w[0]
      const dSpan = du1 - du0
      const dLo = Math.min(du0, du1)
      const dHi = Math.max(du0, du1)
      const bayLo = Math.floor(dLo / 3.2)
      const bayHi = Math.floor(dHi / 3.2)
      for (let bxi = bayLo; bxi <= bayHi; bxi++) {
        // The same seed the wall shader gives this bay; shopCell.y is -1 at ground level.
        const seed = fract1(Math.sin((bxi + vv * 13.7) * 12.9898 + (-1 + vv * 13.7) * 78.233) * 43758.5453)
        const gfA = 0.12 + seed * 0.10 + vv * 0.02
        const gfB = 1.0 - (0.12 + fract1(seed * 7.31) * 0.10 + vv * 0.02)
        const gfTopB = 2.30 + vv * 0.08 + fract1(seed * 3.7) * 0.36
        const dA = Math.max(dLo, bxi * 3.2 + gfA * 3.2)
        const dB = Math.min(dHi, bxi * 3.2 + gfB * 3.2)
        if (dB - dA < 0.5) continue
        // Short building: the canopy hangs below its board, from the head of the opening outward.
        const yy0 = shortB ? gfTopB - 0.05 : y0
        const yy1 = shortB ? yy0 - 0.9 : y1
        const t0 = (dA - du0) / dSpan
        const t1 = (dB - du0) / dSpan
        const ax0 = q[0] + (w[0] - q[0]) * t0
        const az0 = q[1] + (w[1] - q[1]) * t0
        const ax1 = q[0] + (w[0] - q[0]) * t1
        const az1 = q[1] + (w[1] - q[1]) * t1
        // Canvas colour from the shop's own seed: some pale, some dyed, neighbours rarely alike.
        const main = new THREE.Color(AWN[Math.floor(fract1(seed * 5.77) * AWN.length) % AWN.length])
        const S = Math.max(2, Math.min(8, Math.floor((dB - dA) / 0.55)))
        const pos = new Float32Array(S * 18)
        const cols = new Float32Array(S * 18)
        const nrm = new Float32Array(S * 18)
        const anx = nx * 0.45
        const anz = nz * 0.45
        for (let s = 0; s < S; s++) {
          const u0 = s / S
          const u1 = (s + 1) / S
          const px0 = ax0 + (ax1 - ax0) * u0
          const pz0 = az0 + (az1 - az0) * u0
          const px1 = ax0 + (ax1 - ax0) * u1
          const pz1 = az0 + (az1 - az0) * u1
          pos.set([
            px0, yy0, pz0, px1, yy0, pz1, px1 + nx * out, yy1, pz1 + nz * out,
            px0, yy0, pz0, px1 + nx * out, yy1, pz1 + nz * out, px0 + nx * out, yy1, pz0 + nz * out,
          ], s * 18)
          const c = s % 2 ? pale : main
          for (let k = 0; k < 6; k++) {
            cols.set([c.r, c.g, c.b], s * 18 + k * 3)
            nrm.set([anx, 0.89, anz], s * 18 + k * 3)
          }
        }
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
        geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
        geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(S * 12), 2))
        geo.setAttribute('color', new THREE.BufferAttribute(cols, 3))
        awnG.push(geo)
      }
      // shopfront band: solid-coloured ground floor just outside the wall line
      const SHOP = ['#B84A39', '#33608C', '#3E7D5E', '#C77A35', '#D9C9A8', '#5E5480']
      const sc = new THREE.Color(SHOP[i % SHOP.length])
      for (let k = 0; k < b.p.length; k++) {
        const e0 = b.p[k]
        const e1 = b.p[(k + 1) % b.p.length]
        const L = Math.hypot(e1[0] - e0[0], e1[1] - e0[1])
        if (L < 0.6) continue
        let bnx = -(e1[1] - e0[1]) / L
        let bnz = (e1[0] - e0[0]) / L
        const emx = (e0[0] + e1[0]) / 2
        const emz = (e0[1] + e1[1]) / 2
        if ((emx - cx) * bnx + (emz - cz) * bnz < 0) { bnx = -bnx; bnz = -bnz }
        const band = new THREE.BoxGeometry(L, 3.0, 0.12)
        band.rotateY(-Math.atan2(e1[1] - e0[1], e1[0] - e0[0]))
        band.translate(emx + bnx * 0.07, 1.5, emz + bnz * 0.07)
        const bc = new Float32Array(band.getAttribute('position').count * 3)
        for (let m = 0; m < bc.length / 3; m++) bc.set([sc.r, sc.g, sc.b], m * 3)
        band.setAttribute('color', new THREE.BufferAttribute(bc, 3))
        band.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((bc.length / 3) * 2), 2))
        shopG.push(band)
      }
    }
    // Shop name boards: the real shop names OSM maps inside these footprints, hung on the shopfront they
    // belong to. One canvas atlas plus one merged quad mesh, so a street of shops costs a single draw call.
    const boardG: THREE.BufferGeometry[] = []
    const boardNames: string[] = []
    // PACKED ATLAS, ONE CELL WIDTH ONLY. A fixed grid of 96 cells of 512 px ran out partway down a
    // street, so cells are now packed into rows. The width stays 512 px for every cell: a wider cell
    // would be mapped onto the same ~2.1 m bay, which squashes the glyph sideways and thins every
    // stroke (a 1024 px cell drew strokes 1.8x thinner than they are tall). A name that does not fit
    // 488 px at the full glyph goes onto two or three lines in a 512 x 224 cell instead, and its bay
    // carries a taller board so the letters keep their height.
    const ATLAS_W = 2048
    const CELL_W = 512
    const CELL_H_ONE = 112
    const CELL_H_THREE = 168
    const CELL_H_FOUR = 224
    const GLYPH_ONE = Math.round(CELL_H_ONE * 0.84)
    const MAX_ROWS = 96
    const measureCtx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null
    if (measureCtx) measureCtx.font = `bold ${GLYPH_ONE}px sans-serif`
    type Cell = { x: number; y: number; w: number; h: number }
    const boardCells = new Map<string, Cell>()
    const boardQuads: { geo: THREE.BufferGeometry; rect: Cell }[] = []
    // One packer, rows of four cells, a row as tall as its tallest cell: a one-line cell in a row that
    // also holds a two-line one leaves half a cell empty, which is cheaper than two stacks that would
    // have to know each other's height before the first cell is placed.
    let cursorX = 0
    let cursorY = 0
    let rowH = 0
    let rows = 0
    const allocCell = (nm: string): Cell | null => {
      const cls = boardClass(nm)
      const h = cls === 0 ? CELL_H_ONE : cls === 1 ? CELL_H_THREE : CELL_H_FOUR
      if (cursorX + CELL_W > ATLAS_W) {
        if (rows >= MAX_ROWS) return null
        cursorX = 0
        cursorY += rowH || CELL_H_ONE
        rowH = 0
        rows++
      }
      const rect = { x: cursorX, y: cursorY, w: CELL_W, h }
      cursorX += CELL_W
      rowH = Math.max(rowH, h)
      return rect
    }
    {
      const withShops = data.BUILDINGS.filter((b) => b.shops.length > 0 && b.h >= 3.2)
        .map((b) => ({ b, d: Math.hypot((b.bb[0] + b.bb[1]) / 2 - data.spawn[0], (b.bb[2] + b.bb[3]) / 2 - data.spawn[1]) }))
        .sort((x, y) => x.d - y.d)
        .slice(0, 110)
      for (const { b } of withShops) {
        let bi = 0
        let bl = 0
        for (let k = 0; k < b.p.length; k++) {
          const q = b.p[k]
          const w = b.p[(k + 1) % b.p.length]
          const L = Math.hypot(w[0] - q[0], w[1] - q[1])
          if (L > bl) { bl = L; bi = k }
        }
        if (bl < 2.5) continue
        const q = b.p[bi]
        const w = b.p[(bi + 1) % b.p.length]
        const cx = b.p.reduce((s, p2) => s + p2[0], 0) / b.p.length
        const cz = b.p.reduce((s, p2) => s + p2[1], 0) / b.p.length
        let nx = -(w[1] - q[1]) / bl
        let nz = (w[0] - q[0]) / bl
        let flipped = false
        if (((q[0] + w[0]) / 2 - cx) * nx + ((q[1] + w[1]) / 2 - cz) * nz < 0) { nx = -nx; nz = -nz; flipped = true }
        const y = Math.max(2.95, Math.min(3.5, b.h - 0.7))
        // ONE NAME PER BAY, on that bay's own fascia board. The board is drawn by the wall shader on a
        // world-anchored 3.2 m grid, so the text is laid on the same grid from the same seed: a name
        // that does not sit on its own board reads as a sticker floating on the wall. A bay whose
        // building maps no business stays blank; an invented shop is worse than an empty board.
        if (b.shops.length) {
          const uxE = (w[0] - q[0]) / bl
          const uzE = (w[1] - q[1]) / bl
          const alongZ = Math.abs(nx) >= Math.abs(nz)
          const duAt = (x: number, z: number) => (alongZ ? z : x)
          const du0 = duAt(q[0], q[1])
          const du1 = duAt(w[0], w[1])
          const dSpan = du1 - du0
          if (Math.abs(dSpan) > 0.01) {
            const lo = Math.min(du0, du1)
            const hi = Math.max(du0, du1)
            let bwB = 0
            for (const qq of b.p) bwB = Math.max(bwB, Math.abs(qq[0] - b.p[0][0]) + Math.abs(qq[1] - b.p[0][1]))
            const hshB = Math.abs(Math.sin(b.p[0][0] * 12.9898 + b.p[0][1] * 78.233)) % 1
            const vvB = bwB >= 12 ? 2 : Math.floor(((hshB * 7) % 1) * 2)
            const fr = (x: number) => x - Math.floor(x)
            let si = 0
            for (let bxi = Math.floor(lo / 3.2); bxi <= Math.floor(hi / 3.2); bxi++) {
              const sd = fr(Math.sin((bxi + vvB * 13.7) * 12.9898 + (-1 + vvB * 13.7) * 78.233) * 43758.5453)
              if (fr(sd * 11.3) < 0.12) continue
              const gfA = 0.12 + sd * 0.10 + vvB * 0.02
              const gfB = 1.0 - (0.12 + fr(sd * 7.31) * 0.10 + vvB * 0.02)
              const gfTop = 2.30 + vvB * 0.08 + fr(sd * 3.7) * 0.36
              const dA = Math.max(lo, bxi * 3.2 + gfA * 3.2 + 0.12)
              const dB = Math.min(hi, bxi * 3.2 + gfB * 3.2 - 0.12)
              if (dB - dA < 0.5) continue
              const nm = b.shops[si % b.shops.length]
              si++
              let rect = boardCells.get(nm)
              if (!rect) {
                const made = allocCell(nm)
                if (!made) break
                rect = made
                boardCells.set(nm, rect)
                boardNames.push(nm)
              }
              const t0 = (dA - du0) / dSpan
              const t1 = (dB - du0) / dSpan
              // Tall buildings hang the name above the canopy; the short ones keep it on the low board.
              const yA = b.h < 4.4 ? gfTop + 0.15 : 3.65
              // A two-line cell carries a 0.84 m board, so its 70 px glyph is the same 0.26 m as a
              // 112 px cell's 94 px glyph on a 0.42 m board: 3.75 mm per px either way.
              const hg = rect.h === CELL_H_FOUR ? 0.84 : rect.h === CELL_H_THREE ? 0.63 : 0.42
              let ax = q[0] + uxE * bl * t0
              let az = q[1] + uzE * bl * t0
              let bx2 = q[0] + uxE * bl * t1
              let bz2 = q[1] + uzE * bl * t1
              if (flipped) { const sx = ax, sz = az; ax = bx2; az = bz2; bx2 = sx; bz2 = sz }
              const off = 0.05
              const ax3 = ax + nx * off
              const az3 = az + nz * off
              const bx3 = bx2 + nx * off
              const bz3 = bz2 + nz * off
              const quad = new THREE.BufferGeometry()
              quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
                ax3, yA, az3, bx3, yA, bz3, bx3, yA + hg, bz3,
                ax3, yA, az3, bx3, yA + hg, bz3, ax3, yA + hg, az3,
              ]), 3))
              quad.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz]), 3))
              quad.setAttribute('color', new THREE.BufferAttribute(new Float32Array(18).fill(1), 3))
              // A cell's rect is not final until every name is packed, because the atlas grows downward
              // as rows fill, so the uv is written after the loop when the atlas height is known.
              boardQuads.push({ geo: quad, rect })
              boardG.push(quad)
            }
          }
        }
      }
    }
    let boardAtlas: THREE.Texture | null = null
    const atlasH = Math.max(CELL_H_ONE, cursorY + (rowH || CELL_H_ONE))
    for (const { geo, rect } of boardQuads) {
      const u0 = rect.x / ATLAS_W
      const u1 = (rect.x + rect.w) / ATLAS_W
      const v1 = 1 - rect.y / atlasH
      const v0 = 1 - (rect.y + rect.h) / atlasH
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1]), 2))
    }
    if (boardNames.length && typeof document !== 'undefined') {
      const cv = document.createElement('canvas')
      cv.width = ATLAS_W
      cv.height = atlasH
      const cx2 = cv.getContext('2d')!
      // Text only, on a transparent cell: the board behind it is painted by the wall shader in the
      // shop's own colour, so the name sits on that board instead of on a dark plate over it.
      cx2.clearRect(0, 0, cv.width, cv.height)
      cx2.textAlign = 'center'
      cx2.textBaseline = 'middle'
      cx2.strokeStyle = 'rgba(0,0,0,0.55)'
      cx2.fillStyle = '#FFFFFF'
      boardNames.forEach((nm) => {
        const r = boardCells.get(nm)!
        const label = nm.toUpperCase()
        if (r.h !== CELL_H_ONE) {
          // Long name: two or three lines at 70 px, or the largest size down to 58 px that fits three.
          // 70 px on a 0.84 m board is the same 0.26 m of letter as 94 px on a 0.42 m board.
          const { lines, size } = boardLayout(label)
          cx2.font = `bold ${size}px sans-serif`
          cx2.lineWidth = Math.max(4, Math.round(size * 0.13))
          // Bottom-aligned: the board grew upward to fit the lines, so the name sits down near the
          // canopy rather than floating in the middle of the taller board.
          const last = r.y + r.h - Math.round(size * 0.55)
          const first = last - (lines.length - 1) * size
          lines.forEach((ln, k) => {
            cx2.strokeText(ln, r.x + r.w / 2, first + k * size, r.w - 24)
            cx2.fillText(ln, r.x + r.w / 2, first + k * size, r.w - 24)
          })
        } else {
          // One line: the glyph fills the cell. Height is what the eye needs, so the font starts at
          // 84% of the cell and shrinks only when the name does not fit the width it was given.
          cx2.font = `bold ${GLYPH_ONE}px sans-serif`
          const wide = cx2.measureText(label).width
          const size = wide > r.w - 24 ? Math.max(20, Math.round(GLYPH_ONE * ((r.w - 24) / wide))) : GLYPH_ONE
          cx2.font = `bold ${size}px sans-serif`
          cx2.lineWidth = Math.max(4, Math.round(size * 0.13))
          cx2.strokeText(label, r.x + r.w / 2, r.y + r.h / 2, r.w - 24)
          cx2.fillText(label, r.x + r.w / 2, r.y + r.h / 2, r.w - 24)
        }
      })
      const tex = new THREE.CanvasTexture(cv)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 8
      // Mipmapped text behind an alpha test speckles: as the mip averages the glyph with the
      // transparent cell, alpha drops under the test and the letters dissolve into scattered
      // pixels. No mips and a linear filter keep the glyph's own alpha intact.
      tex.generateMipmaps = false
      tex.minFilter = THREE.LinearFilter
      boardAtlas = tex
      // Read-out for the memory and coverage numbers: names that got a cell, rows used, and the atlas
      // in megapixels and megabytes at four bytes a pixel.
      ;(window as unknown as { __boardAtlas?: unknown }).__boardAtlas = {
        names: boardNames.length,
        oneLines: boardNames.filter((n) => boardCells.get(n)!.h === CELL_H_ONE).length,
        threeLine: boardNames.filter((n) => boardCells.get(n)!.h === CELL_H_THREE).length,
        fourLine: boardNames.filter((n) => boardCells.get(n)!.h === CELL_H_FOUR).length,
        rows,
        w: ATLAS_W,
        h: atlasH,
        mp: +((ATLAS_W * atlasH) / 1e6).toFixed(2),
        mb: +((ATLAS_W * atlasH * 4) / 1048576).toFixed(1),
      }
    }
    // Rooftop water tanks: the uniform flat tops read as unfinished; a dark tank
    // on ~45% of taller roofs (nearest 220 to the spawn) breaks the silhouette.
    const tankG: THREE.BufferGeometry[] = []
    const paraG: THREE.BufferGeometry[] = []
    {
      const tall = data.BUILDINGS.filter((b) => b.h >= 6)
        .map((b, i) => ({ b, i, d: Math.hypot((b.bb[0] + b.bb[1]) / 2 - data.spawn[0], (b.bb[2] + b.bb[3]) / 2 - data.spawn[1]) }))
        .sort((x, y) => x.d - y.d)
        .slice(0, 220)
      for (const { b, i } of tall) {
        if (((i * 2654435761) >>> 0) % 100 >= 45) continue
        let tx = b.p.reduce((s, p2) => s + p2[0], 0) / b.p.length
        let tz = b.p.reduce((s, p2) => s + p2[1], 0) / b.p.length
        if (!inPoly(tx, tz, b.p)) {
          tx = (tx + (b.bb[0] + b.bb[1]) / 2) / 2
          tz = (tz + (b.bb[2] + b.bb[3]) / 2) / 2
          if (!inPoly(tx, tz, b.p)) continue
        }
        const r = 0.7 + (((i * 37) % 10) / 10) * 0.4
        const tank = new THREE.CylinderGeometry(r, r, 1.2, 10)
        tank.translate(tx, b.h + 0.6, tz)
        tankG.push(tank)
      }
      // Parapets: a thin raised rim along each roof edge sharpens the flat tops.
      for (const { b } of tall) {
        for (let k = 0; k < b.p.length; k++) {
          const q = b.p[k]
          const w = b.p[(k + 1) % b.p.length]
          const L = Math.hypot(w[0] - q[0], w[1] - q[1])
          if (L < 0.6) continue
          const box = new THREE.BoxGeometry(L, 0.55, 0.3)
          box.rotateY(-Math.atan2(w[1] - q[1], w[0] - q[0]))
          box.translate((q[0] + w[0]) / 2, b.h + 0.28, (q[1] + w[1]) / 2)
          paraG.push(box)
        }
      }
    }
    const join = (arr: THREE.BufferGeometry[]) => {
      let n = 0
      for (const x of arr) n += x.getAttribute('position').count
      const out = new THREE.BufferGeometry()
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) {
        const buf = new Float32Array(n * size)
        let o = 0
        for (const x of arr) {
          const arrv = x.getAttribute(name).array as Float32Array
          buf.set(arrv, o)
          o += arrv.length
        }
        out.setAttribute(name, new THREE.BufferAttribute(buf, size))
      }
      // Per-building variant index: the wall shader uses it for the painted band. Absent on roofs and
      // on the other joined sets, so it defaults to zero there.
      const av = new Float32Array(n)
      let oa = 0
      for (const x of arr) {
        const a = x.getAttribute('aVar')
        if (a) av.set(a.array as Float32Array, oa)
        oa += x.getAttribute('position').count
      }
      out.setAttribute('aVar', new THREE.BufferAttribute(av, 1))
      return out
    }
    const shape = (k: string[], y: number) => merged(area(k).map((a) => rot(new THREE.ShapeGeometry(poly(a.p)), y)))
    const seaMat = new THREE.MeshStandardMaterial({ color: '#2E7EA6', roughness: 0.32, metalness: 0.15, dithering: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
    seaMat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = seaTime
      // One guarded declaration, the same rule as the beach world: a material that gets a second
      // handler stacked on it must not declare vW twice or its fragment shader will not compile.
      sh.vertexShader = sh.vertexShader.includes('varying vec3 vW;')
        ? sh.vertexShader
        : sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      sh.fragmentShader = sh.fragmentShader.includes('varying vec3 vW;')
        ? sh.fragmentShader
        : sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\nuniform float uT;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float wv = 0.0;
          wv += sin(dot(vW.xz, vec2(0.93, 0.37)) * 0.31 + uT * 0.8) * 0.55;
          wv += sin(dot(vW.xz, vec2(-0.41, 0.91)) * 0.53 + uT * 1.1) * 0.4;
          wv += sin(dot(vW.xz, vec2(0.71, -0.71)) * 1.1 + uT * 1.7) * 0.28;
          wv += sin(dot(vW.xz, vec2(0.2, 0.98)) * 2.3 + uT * 2.4) * 0.16;
          wv += sin(dot(vW.xz, vec2(0.6, 0.8)) * 3.7 + uT * 3.1) * 0.08;
          wv += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.22;
          float far = clamp(distance(vW.xz, cameraPosition.xz) / 260.0, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.82, diffuseColor.rgb * 1.22 + vec3(0.02, 0.06, 0.06), smoothstep(-1.05, 1.35, wv));
          float sp = pow(max(wv - 0.55, 0.0), 2.0) * (1.0 - far * 0.7);
          diffuseColor.rgb += vec3(0.9, 0.95, 1.0) * sp * 0.55;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.78, 0.86), far * 0.35);`,
        )
    }
    const sandMat = new THREE.MeshStandardMaterial({ map: sandMap(), roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    // Standard material so the foam dims with the city's clock, like the sea.
    const foamMat = new THREE.MeshStandardMaterial({ color: '#F4FAFC', roughness: 0.85, dithering: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
    foamMat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = seaTime
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aT; attribute float aV; varying float vFT; varying float vFV;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFT = aT; vFV = aV;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uT; varying float vFT; varying float vFV;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float fph = 0.5 + 0.5 * sin(uT * 1.15 - vFT * 0.055);
          float fph2 = 0.5 + 0.5 * sin(uT * 2.1 - vFT * 0.13 + 1.7);
          float fband = smoothstep(1.0, 0.08, vFV);
          diffuseColor.a *= fband * (0.16 + 0.5 * fph * fph + 0.18 * fph2);`,
        )
    }
    return {
      sea,
      seaMat,
      sandMat,
      foam,
      foamMat,
      baseMat: texFlat('concrete_pavement_02', '#B8B2A3', 0, 7),
      // One windowed wall for every filler patch. The texture is used at repeat 1 because the geometry
      // now carries UVs in metres (wallBox), so a window cell is 3.2 m on a six metre patch and on a
      // twenty metre one. The old hard-coded repeat stretched them with the patch size.
      // ?fillstretch=1 draws the filler the way the build before 480269d drew it: plain box UVs, repeat
      // 3.6 by 2.1, anisotropy 8. It is a photograph aid, off by default, and it is the only way to put
      // both mappings in front of one camera on one build, because that build is no longer served.
      fillerWall: (() => {
        const t = windowTex()
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.repeat.set(FILL_STRETCH ? 3.6 : 1, FILL_STRETCH ? 2.1 : 1)
        t.anisotropy = FILL_STRETCH ? 8 : 16
        return new THREE.MeshStandardMaterial({ map: t, color: '#B9AE96', roughness: 0.9 })
      })(),
      paveMat: texFlat('concrete_pavement_02', '#C9C2B2', 3, 4),
      roadMat: texFlat('asphalt_02', '#8A8C90', 4, 5),
      pave: merged([...wide.map((r) => ribbon(r.p, r.w + 4, 0.02)), ...paths.map((r) => ribbon(r.p, r.w, 0.025))]),
      kerb: merged(roads.filter((r) => r.w >= 6).map((r) => ribbon(r.p, r.w + 0.7, 0.03))),
      road: merged(roads.map((r) => ribbon(r.p, r.w, 0.04))),
      green: shape(['park', 'garden', 'pitch'], 0.015),
      pool: shape(['swimming_pool'], 0.035),
      beach: shape(['beach'], 0.011),
      trees: kit.trees,
      dash: kit.dashes.length ? merged(kit.dashes.map((d) => ribbon(d, 0.18, 0.07))) : null,
      sides: join(sideG),
      roofs: join(roofG),
      awnings: join(awnG),
      awnMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
      shops: join(shopG),
      shopMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
      boards: join(boardG),
      boardMat: new THREE.MeshStandardMaterial({ map: boardAtlas, vertexColors: true, roughness: 0.8, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide }),
      tanks: merged(tankG),
      tankMat: new THREE.MeshStandardMaterial({ color: '#2B2B33', roughness: 0.7 }),
      paras: merged(paraG),
      paraMat: new THREE.MeshStandardMaterial({ color: '#8A887F', roughness: 0.95 }),
      wall: (() => {
        const m = wallPlaster(new THREE.MeshStandardMaterial({ map: windowTex(), vertexColors: true, roughness: 0.85 }))
        // Same variation as the city layer: plinth course, a darker foot, long tonal mottling and a
        // painted band on one building in three. Rides on the merged geometry, so no extra draw call.
        const prev = m.onBeforeCompile as (sh: never, r: unknown) => void
        m.onBeforeCompile = (sh, r) => {
          prev(sh as never, r)
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nattribute float aVar;\nvarying float vVar;\nvarying float vShort;\nvarying float vTall63;\nvarying float vTall84;\nvarying vec3 vWPos;\nvarying vec3 vWNrm;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShort = step(3.5, mod(aVar, 8.0));\nvTall63 = step(7.5, mod(aVar, 16.0));\nvTall84 = step(15.5, aVar);\nvVar = mod(aVar, 4.0);\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNrm = normalize(mat3(modelMatrix) * objectNormal);')
            .replace('#include <uv_vertex>', `#include <uv_vertex>
  {
    // Window rows are anchored to the ground, not to this building's own roof. ExtrudeGeometry gives a
    // side face v = 1 - its own height, so two neighbours of different heights started their rows at
    // different heights and their windows interleaved. u runs along the face in world metres, v runs up
    // from the nameboard band, and the 3.2 m division is the same cell windowTex is drawn at.
    vec3 wq = (modelMatrix * vec4(position, 1.0)).xyz;
    vec3 wn = normalize(mat3(modelMatrix) * normal);
    float du = abs(wn.x) >= abs(wn.z) ? wq.z : wq.x;
    // Raised 1.16 m with the board: a tall building now carries its nameboard at 3.50 to 4.20, and
    // the first window row used to start at 3.89, so it would have been painted across the board.
    // The shift is the same on every building, so neighbours' rows still line up.
    vMapUv = vec2(du, wq.y - 4.06) / 12.8;
  }`)
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying float vVar;\nvarying float vShort;\nvarying float vTall63;\nvarying float vTall84;\nvarying vec3 vWPos;\nvarying vec3 vWNrm;')
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
{
  float wy = vWPos.y;
  vec2 cell = floor(vMapUv * 4.0);
  vec2 f = fract(vMapUv * 4.0);

  // SKY IN THE GLASS. Every pane was a near-black rectangle with a flat gradient, which is wrong for an
  // overcast afternoon: the sky is the brightest thing in the scene and the glass faces it. A cheap
  // reflection, not a cubemap: the view direction against the wall's own normal, tinted by the sky's
  // two colours, strongest where the glass is dark and where the wall is seen at a grazing angle. It
  // moves as the camera moves, which is the point.
  {
    vec3 Vd = normalize(cameraPosition - vWPos);
    vec3 Nd = normalize(vWNrm);
    float fres = pow(1.0 - clamp(dot(Nd, Vd), 0.0, 1.0), 3.0);
    vec3 Rd = reflect(-Vd, Nd);
    float up = clamp(Rd.y * 1.5 + 0.30, 0.0, 1.0);
    vec3 skyCol = mix(vec3(0.58, 0.63, 0.66), vec3(0.44, 0.57, 0.72), up);
    float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    float pane = step(0.27, f.x) * step(f.x, 0.73) * step(0.31, f.y) * step(f.y, 0.80);
    float dark = 1.0 - smoothstep(0.10, 0.42, lum);
    // Above the shop band only: the ground floor is a shutter or an interior, never a pane, and
    // tinting it made dark interiors speckle with the plaster grain.
    float glassUp = smoothstep(2.6, 3.2, wy);
    diffuseColor.rgb = mix(diffuseColor.rgb, skyCol, pane * dark * glassUp * (0.30 + 0.55 * fres));
  }
  // Age. A wall is not one flat value: two long bands at wall scale, and a darker foot where dust
  // and water collect. Free, because it rides on the colour the merge already wrote.
  float mot = sin(vWPos.x * 0.19 + vWPos.z * 0.23) * sin(wy * 0.31 + 1.7);
  diffuseColor.rgb *= 1.0 + mot * 0.13;
  // Surface at wall scale: each 3.2 m construction panel gets its own tone, with a thin joint line
  // where panels meet, so a facade is not one poured sheet. Above the shopfront only.
  vec2 upCell = floor(vMapUv * 4.0);
  float upPh = fract(sin(dot(upCell, vec2(12.9898, 78.233))) * 43758.5453);
  diffuseColor.rgb *= 0.950 + upPh * 0.10;
  float upJoint = (1.0 - step(0.020, fract(vMapUv.x * 4.0))) * step(2.6, wy);
  diffuseColor.rgb *= 1.0 - upJoint * 0.18;
  float foot = 1.0 - smoothstep(0.0, 2.4, wy);
  diffuseColor.rgb *= 1.0 - foot * 0.15;
  // A ground floor, not a wall with windows all the way down. Four bands, bottom to top: a plinth to
  // 1.2 m with a hard tone break, a painted dado on the piers between the openings, closed shutters in
  // the openings themselves, and a blank nameboard band above them where the business layer will put
  // shop names. Colours are fixed, not the wall colour darkened, because a shaded wall eats the latter.
  float plinth = 1.0 - step(1.2, wy);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.70, plinth);
  // The opening: gfU across the bay, gfV up it, 0 to 1 inside the reveal. Bay width, opening height
  // and board height all move with the building's variant, so a row of shops is not a row of identical
  // bays; the bay count follows the cell size each building already carries.
  vec2 shopCell = floor(vMapUv * 4.0);
  float shopSeed = fract(sin(dot(shopCell + vVar * 13.7, vec2(12.9898, 78.233))) * 43758.5453);
  // Widths differ from shop to shop: the opening takes between about 46 and 84 percent of the bay, so
  // the piers between shops are never the same width twice along a row.
  float gfA = 0.12 + shopSeed * 0.10 + vVar * 0.02;
  float gfB = 1.0 - (0.12 + fract(shopSeed * 7.31) * 0.10 + vVar * 0.02);
  float gfTop = 2.30 + vVar * 0.08 + fract(shopSeed * 3.7) * 0.36;
  // Dado course, broken at each pier. It used to run unbroken across the row, a stripe one metre lower
  // than the old fascia ribbon. Height and colour now come from the shop's own seed, so two neighbours
  // never share one.
  float dadoTop = 1.12 + fract(shopSeed * 5.3) * 0.55;
  float dadoPier = step(f.x, gfA - 0.01) + step(gfB + 0.01, f.x);
  float dado = step(1.02, wy) * (1.0 - step(dadoTop, wy)) * clamp(dadoPier, 0.0, 1.0);
  vec3 dadoCol = mix(vec3(0.42, 0.23, 0.14), vec3(0.20, 0.27, 0.25), fract(shopSeed * 2.7));
  diffuseColor.rgb = mix(diffuseColor.rgb, dadoCol, dado * 0.85);
  float gfU = (f.x - gfA) / (gfB - gfA);
  float gfV = (wy - 0.10) / (gfTop - 0.10);
  float gfOpen = step(0.0, gfU) * step(gfU, 1.0) * step(0.0, gfV) * step(gfV, 1.0);
  // Three kinds of shop, chosen per bay: shutter down about one in four, open and lit, open and dark.
  // A street where every bay is a closed grey shutter is the most artificial thing in the frame.
  float gfSlat = step(0.45, fract(wy / 0.09));
  float gfShut = step(0.75, shopSeed);
  float gfLit = step(0.45, shopSeed) * (1.0 - gfShut);
  vec3 gfShutCol = vec3(0.26, 0.27, 0.28) * (0.80 + 0.20 * gfSlat);
  // Open shop: a dark interior that deepens toward the floor, a lit back wall, a counter at about a
  // metre, and the shutter rolled up under the head as a band of slats.
  // A dim shop, not a black one. The dark variant used to sit at about 0.09, where the renderer's
  // dither stops averaging out and isolated bright pixels appear on black. Nothing at street level is
  // that dark anyway: a shop with its shutter up in daylight shows a floor and a back wall at low
  // light, and being able to see into it is more convincing than a hole.
  vec3 gfInner = vec3(0.36, 0.33, 0.29) * (0.82 + 0.30 * gfV);
  gfInner = mix(gfInner, vec3(0.44, 0.38, 0.30), smoothstep(0.45, 0.95, gfV) * 0.55);
  gfInner = mix(gfInner, vec3(0.58, 0.45, 0.30), gfLit * 0.85);
  float gfCounter = step(0.42, gfV) * step(gfV, 0.50);
  gfInner = mix(gfInner, vec3(0.20, 0.16, 0.13), gfCounter * 0.8);
  float gfRoll = step(0.88, gfV);
  gfInner = mix(gfInner, vec3(0.15, 0.16, 0.17) * (0.8 + 0.2 * gfSlat), gfRoll);
  vec3 gfFill = mix(gfInner, gfShutCol, gfShut);
  diffuseColor.rgb = mix(diffuseColor.rgb, gfFill, gfOpen);
  // A step at the threshold: a 12 cm tread lighter than the plinth, with its shadow on the riser above.
  float gfStep = step(0.10, wy) * (1.0 - step(0.22, wy)) * gfOpen;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.52, 0.50, 0.46), gfStep * 0.75);
  diffuseColor.rgb *= 1.0 - (step(0.22, wy) * (1.0 - step(0.27, wy)) * gfOpen) * 0.35;
  // Reveal bead round the opening and the shadow across its head: the cue that makes a shutter read as
  // set back rather than painted on.
  float gfBead = gfOpen * min(step(gfU, 0.055) + step(0.945, gfU) + step(0.955, gfV), 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.60, 0.56), gfBead);
  float gfHead = gfOpen * step(0.86, gfV) * (1.0 - step(0.955, gfV));
  diffuseColor.rgb *= 1.0 - gfHead * 0.55;
  // Nameboard: one board per shop, sitting on top of that shop's own opening and no wider than it.
  // It used to run the full width of the bay and across every bay, so a row of shops carried one
  // continuous band, which read as a ribbon stuck on the wall rather than a sign over a door.
  // A canopy never hangs in front of a board. A building tall enough to carry its board above the
  // canopy paints it at 3.50; a shorter one keeps the board where it always was and drops its canopy
  // below it instead, so the name still reads from a walking eye. vShort rides in aVar's high bit.
  float gfLo = mix(3.50, gfTop + 0.04, vShort);
  // A bay whose name needs two or three lines carries a taller board, so the glyph keeps its height.
  float gfHi = gfLo + mix(mix(0.70 + vVar * 0.06, 0.91, vTall63), 1.12, vTall84);
  float gfNbW = step(gfA - 0.015, f.x) * step(f.x, gfB + 0.015);
  float gfNbHas = step(0.12, fract(shopSeed * 11.3));
  float gfNb = step(gfLo, wy) * (1.0 - step(gfHi, wy)) * gfNbW * gfNbHas;
  // Painted, one colour per shop, the way a real board here is painted: hard green, red, blue, yellow.
  // A street of identical pale boards is the last thing on this band that still reads as a drawing.
  float nh = fract(shopSeed * 17.13);
  vec3 nbCol = nh < 0.22 ? vec3(0.62, 0.10, 0.09)
             : nh < 0.42 ? vec3(0.09, 0.20, 0.46)
             : nh < 0.58 ? vec3(0.09, 0.34, 0.19)
             : nh < 0.72 ? vec3(0.74, 0.44, 0.05)
             : nh < 0.86 ? vec3(0.29, 0.11, 0.36)
             : vec3(0.86, 0.79, 0.10);
  diffuseColor.rgb = mix(diffuseColor.rgb, nbCol, gfNb * 0.97);
  // Board edge and dirt: a thin darker frame all round, and a soft shadow where the board meets the
  // wall. A flat rectangle of colour with a hard edge still reads as a decal stuck on the wall.
  float nbFrame = gfNb * (1.0 - smoothstep(0.0, 0.055, min(wy - gfLo, gfHi - wy)));
  float nbSide = gfNb * (1.0 - smoothstep(0.0, 0.045, min(f.x - gfA, gfB - f.x)));
  diffuseColor.rgb *= 1.0 - clamp(max(nbFrame, nbSide), 0.0, 1.0) * 0.45;
  float nbDirt = step(gfLo - 0.14, wy) * (1.0 - step(gfLo, wy));
  diffuseColor.rgb *= 1.0 - nbDirt * 0.30;
  float gfNbTop = step(gfHi - 0.06, wy) * (1.0 - step(gfHi, wy));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.95, 0.88), gfNbTop * gfNb);
  float gfNbUnder = step(gfLo - 0.07, wy) * (1.0 - step(gfLo, wy));
  diffuseColor.rgb *= 1.0 - gfNbUnder * 0.45;
}`,
            )
        }
        m.customProgramCacheKey = () => 'osm-wall-variation'
        return m
      })(),
      roof: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    }
  }, [data, zone])
  return (
    <>
      <mesh geometry={plane(9000, 9000)} material={g.baseMat} position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      <mesh geometry={g.beach} material={g.sandMat} receiveShadow />
      <mesh geometry={g.green} material={texFlat('concrete_pavement_02', '#7C8C60', 2, 3)} receiveShadow />
      <mesh geometry={g.pool} material={flat('#4FB0D0', 2, 0.3)} />
      <mesh geometry={g.pave} material={g.paveMat} receiveShadow />
      <mesh geometry={g.kerb} material={flat('#9E9A91', 4)} receiveShadow />
      <mesh geometry={g.road} material={g.roadMat} receiveShadow />
      {g.dash && <mesh geometry={g.dash} material={flat('#F2EFE6', 6)} />}
      <Trees list={g.trees} />
      <StreetKit data={data} />
      <Suspense fallback={null}><Walkers data={data} /></Suspense>
      {/* Traffic keeps clear of the arrival, and the arrival is derived from the gate: data.spawn is the
          raw extract's spawn, which sits a median 746 m from where the visitor actually appears, so the
          clearance has to be measured from the portal or it protects a point nobody stands on. */}
      <Traffic data={data} at={[portal.x, portal.z] as [number, number]} />
      <Suspense fallback={null}><TrafficCars data={data} at={[portal.x, portal.z] as [number, number]} /></Suspense>
      {!zone && <Signs data={data} />}
      {zone?.detail === 'dwaraka' && (
        <Suspense fallback={null}>
          <ZoneDetail data={data} zone={zone} />
        </Suspense>
      )}
      {zone?.boards?.map((b, i) => (
        <Sign key={`zb${i}`} p={[b.x, b.y, b.z]} r={[0, b.rot, 0]} w={b.w} h={b.h} spec={b.spec} frame={b.frame} />
      ))}
      {zone?.shelter && <ZoneBusShelter s={zone.shelter} />}
      {zone?.filler?.map((f, i) => (
        // Filler massing: the district's own windowed wall, plus a shutter band at ground level on
        // the road-facing side, so it reads as a closed building rather than a blank slab. No board,
        // no name, no goods: it still claims to be nothing. Its reason lives in the zone's filler
        // file, not in the mesh.
        <group key={`fill${i}`} position={[f.x, 0, f.z]}>
          {FILL_STRETCH ? (
            <Box s={[f.w, f.h, f.d]} p={[0, f.h / 2, 0]} material={g.fillerWall} />
          ) : (
            <mesh geometry={wallBox(f.w, f.h, f.d)} material={g.fillerWall} position={[0, f.h / 2, 0]} castShadow receiveShadow />
          )}
          <Box s={[f.w - 1.2, 2.6, 0.12]} p={[0, 1.3, f.d / 2 + 0.06]} c="#4A4A4C" rough={0.8} grade={false} />
          <Box s={[f.w - 1.2, 2.6, 0.12]} p={[0, 1.3, -f.d / 2 - 0.06]} c="#4A4A4C" rough={0.8} grade={false} />
        </group>
      ))}
      {zone?.monuments?.map((m, i) =>
        m.kind === 'clocktower' ? <ClockTower key={`mon${i}`} x={m.x} z={m.z} rot={m.rot ?? 0} /> : null,
      )}
      {g.sea && <mesh geometry={g.sea} material={g.seaMat} />}
      {g.foam && <mesh geometry={g.foam} material={g.foamMat} renderOrder={2} />}
      <mesh geometry={g.sides} material={g.wall} castShadow receiveShadow />
      <mesh geometry={g.roofs} material={g.roof} castShadow receiveShadow />
      <mesh geometry={g.awnings} material={g.awnMat} castShadow />
      <mesh geometry={g.shops} material={g.shopMat} />
      {/* QA bisect: boards off to test whether the shop-board atlas is the speckle in the open bays. */}
      {g.boards && !BOARDS_OFF && <mesh geometry={g.boards} material={g.boardMat} />}
      {!BOARDS_OFF && zone?.pois?.length ? <GenericFascia buildings={data.BUILDINGS as unknown as GBuilding[]} pois={zone.pois} /> : null}
      <mesh geometry={g.tanks} material={g.tankMat} castShadow />
      <mesh geometry={g.paras} material={g.paraMat} castShadow />
      <Portal pose={portal} />
    </>
  )
}
