'use client'

import * as THREE from 'three'

/**
 * Street trees. One palm, built once, and one broadleaf canopy, both instanced.
 *
 * The trees used to be a cylinder with an icosahedron on top, and the palm was that same sphere
 * squashed flat: from any distance it reads as a placeholder, and a street of them undoes the work
 * on the walls. A palm reads as a palm from its silhouette, so this builds the silhouette: a trunk
 * that tapers over 7.4 m, and nine fronds that leave the crown nearly flat and droop at the tips.
 */

/** Trunk: 7.4 m, 0.22 m at the base tapering to 0.10 m under the crown, open ended, base at y=0. */
export function palmTrunkGeo() {
  const g = new THREE.CylinderGeometry(0.10, 0.22, 7.4, 7, 1, true)
  g.translate(0, 3.7, 0)
  return g
}

/** Crown: nine fronds of three segments each, drooping, plus a hub where they meet. */
export function palmCrownGeo() {
  const pos: number[] = []
  const FRONDS = 11
  for (let f = 0; f < FRONDS; f++) {
    const ang = (f / FRONDS) * Math.PI * 2 + (f % 2 ? 0.18 : -0.12)
    const L = 2.55 + (f % 3) * 0.22
    const dx = Math.cos(ang)
    const dz = Math.sin(ang)
    const px = -dz
    const pz = dx
    const SEG = 3
    for (let s = 0; s < SEG; s++) {
      const t0 = s / SEG
      const t1 = (s + 1) / SEG
      const r0 = L * t0
      const r1 = L * t1
      // droop: nearly flat at the crown, falling away at the tip
      const y0 = -0.16 * t0 * t0 * L
      const y1 = -0.16 * t1 * t1 * L
      const w0 = 0.46 * (1 - 0.70 * t0)
      const w1 = 0.46 * (1 - 0.70 * t1)
      const a = [dx * r0 + px * w0, y0, dz * r0 + pz * w0]
      const b = [dx * r0 - px * w0, y0, dz * r0 - pz * w0]
      const c = [dx * r1 + px * w1, y1, dz * r1 + pz * w1]
      const d = [dx * r1 - px * w1, y1, dz * r1 - pz * w1]
      pos.push(...a, ...b, ...c, ...b, ...d, ...c)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

/**
 * Broadleaf canopy: three lumps, not one. Each is an icosahedron with every vertex pushed in or out,
 * and they overlap, so the silhouette is ragged the way a canopy is. One lump on a stick still reads
 * as a blob however many facets it has.
 */
export function canopyGeo() {
  const lumps: [number, number, number, number][] = [
    [0, 0, 0, 1.15],
    [0.75, -0.35, 0.45, 0.95],
    [-0.62, -0.28, -0.5, 0.9],
    [0.1, 0.45, -0.35, 0.8],
  ]
  const pos: number[] = []
  for (const [ox, oy, oz, r] of lumps) {
    const g = new THREE.IcosahedronGeometry(r, 1).toNonIndexed()
    const p = g.getAttribute('position') as THREE.BufferAttribute
    const v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const h = Math.abs(Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719)) % 1
      v.multiplyScalar(0.84 + h * 0.32)
      pos.push(v.x + ox, v.y * 0.88 + oy, v.z + oz)
    }
    g.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.computeVertexNormals()
  return out
}

export const PALM_H = 7.4
