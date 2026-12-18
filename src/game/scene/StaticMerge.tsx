'use client'

import * as THREE from 'three'
import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Merge the city's static meshes into a handful of draw calls.
 *
 * Measured, not guessed: on RK Beach the frame interval falls in exact proportion to the number of
 * drawn meshes - 13,813 meshes 259 ms, 6,907 meshes 134 ms, 3,453 meshes 73 ms, 1,727 meshes 42 ms -
 * while the JavaScript that issues those draws takes only 7 to 10 ms. The cost is per draw call, paid
 * by the driver and the GPU, so the fix is fewer objects, not less detail.
 *
 * What is merged: opaque, untransparent, static meshes that share a material and the same vertex
 * attributes. What is not: skinned people, instanced meshes, anything transparent or animated (sky,
 * clouds, lamp glow, light pools), the terrain and far shore, the portal, the player and the trail.
 *
 * Merging throws away per-object identity, so every merged mesh keeps a member list with each source
 * object's name and world bounding box. A tap can raycast those boxes and still say which building it
 * hit, which is what the business layer needs.
 */
export const MERGE_STATIC = false

const KEEP_CHAIN = /player|avatar|person|people|portal|trail|cloud|sky|hud|marker|blob/i
const SKIP_MATERIAL = /ShaderMaterial/

type Member = { name: string; box: [number, number, number, number, number, number] }

const signature = (g: THREE.BufferGeometry) => Object.keys(g.attributes).sort().join(',')

export function StaticMerge({ enabled = MERGE_STATIC }: { enabled?: boolean }) {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    if (!enabled) return
    if (typeof window === 'undefined') return
    if (new URLSearchParams(window.location.search).get('merge') === '0') return
    // The district mounts after this component, inside Suspense: merging on the first effect would
    // walk an empty scene. Wait until the world has posted its mesh count, then merge exactly once.
    let done = false
    const timer = window.setInterval(() => {
      const counts = (window as unknown as { __sceneCounts?: { meshes?: number } }).__sceneCounts
      if (done || !counts || (counts.meshes ?? 0) < 500) return
      done = true
      window.clearInterval(timer)
      run()
    }, 500)
    const stop = window.setTimeout(() => window.clearInterval(timer), 25000)
    return () => { window.clearInterval(timer); window.clearTimeout(stop) }
  }, [scene, enabled])

  const run = () => {
    if (typeof window === 'undefined') return
    const groups = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; members: Member[]; sources: THREE.Mesh[] }>()
    const victims: THREE.Mesh[] = []
    const mergedSources: THREE.Mesh[] = []
    const box = new THREE.Box3()
    scene.traverse((o) => {
      const m = o as THREE.Mesh & { isSkinnedMesh?: boolean; isInstancedMesh?: boolean }
      if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh) return
      if (!m.geometry || Array.isArray(m.material) || !m.material) return
      const mat = m.material as THREE.Material
      if (mat.transparent || SKIP_MATERIAL.test(mat.type)) return
      if ((mat as THREE.MeshBasicMaterial).opacity < 1) return
      if (mat.depthWrite === false) return
      if (!m.geometry.attributes.position || !m.geometry.attributes.normal) return
      if (m.userData?.dynamic) return
      const chain: string[] = []
      let q: THREE.Object3D | null = m
      while (q && chain.length < 6) {
        if (KEEP_CHAIN.test(q.name || '')) return
        q = q.parent
      }
      const key = `${mat.uuid}|${signature(m.geometry)}`
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld)
      box.setFromObject(m)
      const entry = groups.get(key) ?? { mat, geos: [], members: [], sources: [] }
      entry.geos.push(g)
      entry.sources.push(m)
      entry.members.push({
        name: m.name || (m.parent?.name ?? '') || 'unnamed',
        box: [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z].map((n) => +n.toFixed(2)) as Member['box'],
      })
      groups.set(key, entry)
      victims.push(m)
    })
    let merged = 0
    let calls = 0
    for (const { mat, geos, members, sources } of groups.values()) {
      if (geos.length < 4) {
        for (const g of geos) g.dispose()
        continue
      }
      const geo = mergeGeometries(geos, false)
      for (const g of geos) g.dispose()
      if (!geo) continue
      geo.computeBoundingSphere()
      const mesh = new THREE.Mesh(geo, mat)
      mesh.name = `merged:${(mat as THREE.Material).name || mat.type}`
      mesh.userData = { merged: true, members }
      mesh.frustumCulled = true
      scene.add(mesh)
      mergedSources.push(...sources)
      merged++
      calls++
    }
    // Only hide the sources that actually went into a merged mesh: a group of three or fewer is left
    // alone, and hiding those would have deleted geometry nobody replaced.
    for (const m of mergedSources) m.visible = false
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __merge?: unknown }).__merge = {
        mergedMeshes: merged,
        sourcesHidden: mergedSources.length,
        materials: groups.size,
        members: [...groups.values()].reduce((n, g) => n + g.members.length, 0),
      }
    }
  }
  return null
}
