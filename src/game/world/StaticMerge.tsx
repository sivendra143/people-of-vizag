'use client'

import * as THREE from 'three'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { applySurfaceKind, surfaceKind } from '../materials'
import { getCurrentDistrict, readEntry, rebuildMeshes, serializeMerged, writeEntry } from './mergeCache'

/**
 * The city is authored as thousands of small kit pieces. Once mounted, this
 * bakes every static mesh into one merged mesh per material PER CHUNK of the map,
 * so the GPU sees a few hundred draw calls instead of thousands — and, because each
 * chunk is small, everything behind the camera or outside the sun's shadow box is
 * skipped instead of drawn every frame.
 */
const PIECES_PER_FRAME = 900 // pieces copied per frame before yielding; ~4 ms of work each slice
const GROUPS_PER_FRAME = 24 // merged groups per frame (a merge is heavier than a copy)
const CHUNK = 240 // metres: bigger chunks mean fewer merged meshes and fewer draws, at the cost of drawing more of the street when only part of it is in view

/**
 * Plain painted materials differ only by colour. Those are baked into vertex colours
 * and share one material per surface type, so a chunk costs a handful of draws
 * instead of one per paint colour.
 */
function surfaceKey(m: THREE.Material): string | null {
  const s = m as THREE.MeshStandardMaterial
  if (s.type !== 'MeshStandardMaterial' || s.map || s.emissiveMap || s.vertexColors || s.transparent || s.opacity < 1) return null
  if (s.emissive.getHex() !== 0 || !s.depthWrite || s.polygonOffset) return null
  // painted walls and lit-room glass keep their shader on the merged copy
  return `surface|${s.roughness}|${s.metalness}|${s.envMapIntensity}|${s.side}|${s.flatShading}|${surfaceKind(s)}`
}
const surfaces = new Map<string, THREE.MeshStandardMaterial>()
function surfaceMaterial(key: string, like: THREE.MeshStandardMaterial) {
  let m = surfaces.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: like.roughness,
      metalness: like.metalness,
      envMapIntensity: like.envMapIntensity,
      side: like.side,
      flatShading: like.flatShading,
    })
    applySurfaceKind(m, surfaceKind(like))
    surfaces.set(key, m)
  }
  return m
}
// Dev-only: every kit piece's bounds before merging, for finding coplanar faces that z-fight.
type Piece = { box: THREE.Box3; mat: string; color: string; aligned: boolean; type: string; normal?: number[]; tris: number }
const debugPieces: Piece[] | null =
  process.env.NODE_ENV !== 'production' && typeof window !== 'undefined'
    ? (((window as unknown as { __dobPieces?: Piece[] }).__dobPieces = []) as Piece[])
    : null

export function StaticMerge({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null!)
  const [merged, setMerged] = useState<THREE.Mesh[]>([])

  useLayoutEffect(() => {
    const t0 = performance.now()
    const root = ref.current
    // The bake is hundreds of milliseconds of synchronous work: on a district swap that is a frozen
    // screen the user reads as a hang. It is sliced across frames instead, so the loader keeps
    // animating and the page keeps answering while the pieces are copied and merged.
    let cancelled = false
    const out: THREE.Mesh[] = []
    const retired: THREE.Object3D[] = []
    // Every kit piece this bake consumed. Held out here so the cleanup can dispose their GPU
    // resources when the district leaves: they are built with useMemo and passed as props, so
    // React-three-fiber never disposes them itself. Measured on 36b6bcb, a district unmounting
    // left about 3300 geometries allocated on the GPU with nothing in the scene pointing at them.
    const sources: THREE.Object3D[] = []
    const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

    const run = async () => {
      // A district that has been baked before is drawn straight from the cache: no traversal, no
      // per-piece copy, no merge. Measured on 0bb7d34 the bake was about 13 s of a 45 s switch, and
      // that is what this removes. The kit still mounts (people, the portal and the horizon live
      // outside this component), so the district's data still loads; that block is a separate fix.
      const district = getCurrentDistrict()
      if (district) {
        const entry = await readEntry(district)
        if (entry && !cancelled) {
          try {
            const cachedMeshes = await rebuildMeshes(entry)
            if (!cancelled) {
              setMerged(cachedMeshes)
              root.visible = false
              const W = window as unknown as { __phase?: unknown[] }
              ;(W.__phase ??= []).push({ n: 'merge:cache', ms: Math.round(performance.now() - t0), meshes: entry.header.meshes, pieces: entry.header.pieces })
              return
            }
            cachedMeshes.forEach((m) => m.geometry.dispose())
          } catch {
            // a broken or stale entry falls through to the bake below rather than drawing nothing
          }
        }
      }
      try { performance.mark('merge:bake:start') } catch {}
      root.updateMatrixWorld(true)
      const inv = root.matrixWorld.clone().invert()
      const tmp = new THREE.Matrix4()
      const groups = new Map<string, { mat: THREE.Material; cast: boolean; geos: THREE.BufferGeometry[] }>()

      const candidates: THREE.Mesh[] = []
      root.traverse((o) => {
        const m = o as THREE.Mesh
        // Everything that draws is remembered for disposal, including the pieces the bake skips:
        // people, vehicles and effects are skinned or instanced, they are built per mount and passed
        // as props, and they were the ~88 geometries a district still left behind per visit after the
        // merged pieces were being disposed.
        if (m.isMesh) sources.push(m)
        if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return
        if (Array.isArray(m.material) || m.userData.noMerge) return
        candidates.push(m)
      })

      let sliced = 0
      for (const m of candidates) {
      if (cancelled) return
      if (Array.isArray(m.material)) continue // already filtered when collected; keeps the narrow here
      m.geometry.boundingSphere ?? m.geometry.computeBoundingSphere()
      const center = m.geometry.boundingSphere!.center.clone().applyMatrix4(m.matrixWorld)
      // huge pieces (ground, roads) stay whole; everything else goes to its map chunk
      const big = m.geometry.boundingSphere!.radius * m.matrixWorld.getMaxScaleOnAxis() > CHUNK
      const cell = big ? 'all' : `${Math.floor(center.x / CHUNK)},${Math.floor(center.z / CHUNK)}`
      const surface = surfaceKey(m.material)
      // castShadow is deliberately NOT part of the key: a piece that does not cast and a piece that
      // does share a material and a chunk, and the merged mesh casts for both. Splitting them doubled
      // the mesh count for a shadow difference of a few centimetres on a kerb.
      const key = `${surface ?? m.material.uuid}|${cell}`
      let g = groups.get(key)
      if (!g) {
        const mat = surface ? surfaceMaterial(surface, m.material as THREE.MeshStandardMaterial) : m.material
        g = { mat, cast: true, geos: [] }
        groups.set(key, g)
      }
      // plain copy: RoundedBoxGeometry.clone() first builds a whole default rounded box
      // (~0.2 ms each × 11k pieces = seconds of frozen screen on every district swap)
      const geo = new THREE.BufferGeometry().copy(m.geometry)
      geo.applyMatrix4(tmp.multiplyMatrices(inv, m.matrixWorld))
      if (surface) {
        // bake this piece's paint colour into its vertices (linear, like material.color)
        const col = (m.material as THREE.MeshStandardMaterial).color
        const n = geo.getAttribute('position').count
        // One flat colour per piece, so 8 bits per channel is a tone shift of at most 0.2 percent and
        // nothing to see; as float32 this attribute was 8.9 MB of the district's vertex buffers.
        const arr = new Uint8Array(n * 3)
        const r8 = Math.round(col.r * 255)
        const g8 = Math.round(col.g * 255)
        const b8 = Math.round(col.b * 255)
        for (let i = 0; i < n; i++) (arr[i * 3] = r8), (arr[i * 3 + 1] = g8), (arr[i * 3 + 2] = b8)
        geo.setAttribute('color', new THREE.BufferAttribute(arr, 3, true))
      }
      if (debugPieces) {
        geo.computeBoundingBox()
        const e = m.matrixWorld.elements
        const axisAligned = [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]].every((v) => Math.abs(v) < 1e-4 || Math.abs(Math.abs(v) - 1) < 1e-4)
        const c = (m.material as THREE.MeshStandardMaterial).color
        const normal = m.geometry.type === 'PlaneGeometry' ? new THREE.Vector3(0, 0, 1).transformDirection(m.matrixWorld).toArray().map(Math.round) : undefined
        debugPieces.push({ box: geo.boundingBox!.clone(), mat: m.material.uuid, color: c ? '#' + c.getHexString() : '?', aligned: axisAligned, type: m.geometry.type, normal, tris: (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3 })
      }
      g.geos.push(geo)
      sources.push(m)
      if (++sliced % PIECES_PER_FRAME === 0) await nextFrame()
      }
      if (cancelled) return

    let mergedGroups = 0
    for (const g of groups.values()) {
      if (cancelled) return
      const hasColor = g.geos.every((x) => x.getAttribute('color'))
      // a window's own lit threshold travels with the merged geometry; a piece that has none gets 1.0
      // (dark), so a room material can never light a window that never asked to be lit
      const hasLit = g.geos.some((x) => x.getAttribute('aLit'))
      if (hasLit)
        for (const x of g.geos)
          if (!x.getAttribute('aLit')) {
            const n = x.getAttribute('position').count
            x.setAttribute('aLit', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1))
          }
      const keep = new Set(['position', 'normal', 'uv', ...(hasColor ? ['color'] : []), ...(hasLit ? ['aLit'] : [])])
      let geos = g.geos.map((x) => {
        for (const name of Object.keys(x.attributes)) if (!keep.has(name)) x.deleteAttribute(name)
        if (!x.getAttribute('uv')) x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(x.getAttribute('position').count * 2), 2))
        x.morphAttributes = {}
        x.clearGroups()
        return x
      })
      // mergeGeometries needs all-indexed or all-not. Give the rare unindexed piece a
      // trivial index (cheap) rather than un-indexing every box in the group (slow + heavier)
      for (const x of geos)
        if (!x.index) {
          const n = x.getAttribute('position').count
          const idx = n > 65535 ? new Uint32Array(n) : new Uint16Array(n)
          for (let i = 0; i < n; i++) idx[i] = i
          x.setIndex(new THREE.BufferAttribute(idx, 1))
        }
      const geo = mergeGeometries(geos, false)
      g.geos.forEach((x) => x.dispose())
      if (!geo) continue
      geo.computeBoundingSphere()
      const mesh = new THREE.Mesh(geo, g.mat)
      mesh.castShadow = g.cast
      mesh.receiveShadow = true
      mesh.matrixAutoUpdate = false
      out.push(mesh)
      if (++mergedGroups % GROUPS_PER_FRAME === 0) await nextFrame()
    }
    if (cancelled) return

    if (cancelled) return
    try {
      performance.mark('merge:bake:end')
      performance.measure('merge:bake', 'merge:bake:start', 'merge:bake:end')
      const W = window as unknown as { __phase?: unknown[] }
      ;(W.__phase ??= []).push({ n: 'merge:bake', ms: Math.round(performance.now() - t0), baked: sources.length, out: out.length, frames: Math.ceil(sliced / PIECES_PER_FRAME) + Math.ceil(out.length / GROUPS_PER_FRAME) })
    } catch {}
    // Retire the originals. Any branch made ONLY of merged pieces is hidden and dropped
    // from per-frame matrix updates as a whole — otherwise three.js still walks ~13k
    // hidden nodes every frame. Branches holding live things (people, effects) stay.
    const merged = new Set<THREE.Object3D>(sources)
    const done = (o: THREE.Object3D): boolean => {
      if (merged.has(o)) return true
      if ((o as THREE.Mesh).isMesh || o.children.length === 0) return false
      let all = true
      for (const c of o.children) if (!done(c)) all = false // visit every child (fills `merged`)
      if (all) merged.add(o)
      return all
    }
    done(root)
    root.traverse((o) => {
      if (o !== root && merged.has(o) && (o.parent === root || !merged.has(o.parent!))) retired.push(o)
    })
    for (const o of retired) {
      o.visible = false
      o.matrixWorldAutoUpdate = false
    }
    for (const s of sources) s.matrixAutoUpdate = false
    if (cancelled) return
    setMerged(out)
    if (district) {
      let tris = 0
      let verts = 0
      for (const m of out) {
        const pos = m.geometry.getAttribute('position')
        verts += pos ? pos.count : 0
        tris += (m.geometry.index ? m.geometry.index.count : pos ? pos.count : 0) / 3
      }
      const entry = serializeMerged(district, out, sources.length, Math.round(tris), verts)
      if (entry) void writeEntry(district, entry)
    }
    }

    void run()
    return () => {
      cancelled = true
      for (const o of retired) {
        o.visible = true
        o.matrixWorldAutoUpdate = true
      }
      out.forEach((m) => m.geometry.dispose())
      // The world is gone by now, so nothing can still be drawing these. Shared kit geometries and
      // materials are module-level, and disposing one only frees its GPU buffers: three uploads it
      // again the next time another district uses it, which costs a re-upload rather than a break.
      for (const o of sources) {
        const m = o as THREE.Mesh
        if (!m.isMesh) continue
        m.geometry?.dispose()
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
        for (const mat of mats) {
          for (const value of Object.values(mat as unknown as Record<string, unknown>)) {
            if (value && (value as THREE.Texture).isTexture) (value as THREE.Texture).dispose()
          }
          mat.dispose()
        }
      }
      sources.length = 0
    }
  }, [])

  return (
    <>
      <group ref={ref}>{children}</group>
      {merged.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
    </>
  )
}
