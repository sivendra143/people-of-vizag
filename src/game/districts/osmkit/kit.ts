import * as THREE from 'three'
import { rng } from '../../textures'
import type { V2 } from '../rkbeach/osm'
const SAND = '#E7D5A8'
const texCache = new Map<string, THREE.Texture>()
const geoCache = new Map<string, THREE.BufferGeometry>()
export function sandTex() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = SAND
  g.fillRect(0, 0, 256, 256)
  const r = rng(909)
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,246,220,0.16)' : 'rgba(170,140,90,0.12)'
    g.fillRect(r() * 256, r() * 256, 1.6, 1.6)
  }
  // faint wind ripples
  g.strokeStyle = 'rgba(180,150,100,0.10)'
  g.lineWidth = 2
  for (let y = 10; y < 256; y += 18) {
    g.beginPath()
    for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin(x / 22 + y) * 3)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/**
 * The facade: one 3.2 m room cell, drawn at 512 so a building does not read as a painted box.
 *
 * The window box is in the same place it has always been, because the night-lights shader masks it by
 * normalised position (0.27 to 0.73 across, 0.31 to 0.80 up) and a texture that moved it would light
 * the wall instead of the glass. Everything added here is detail inside that frame: a reveal, a sill
 * with its own shadow, a glass gradient, a frame bead and a grain in the plaster.
 */
export function windowTex(S = 1024) {
  // 1024 rather than 512: one tile is one 3.2 m room, so 512 gave 160 px per metre and a facade three
  // metres away was already at the top of its detail. At 1024 it is 320 px per metre. The tile is
  // generated at runtime, so this costs no download and about 5 MB of texture memory, not shipped bytes.
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const px = (v: number) => v * S
  g.fillStyle = '#FFFFFF'
  g.fillRect(0, 0, S, S)
  // plaster grain: a light tooth, so a wall at three metres is not one flat value. Count and rect size
  // follow the tile size, so the grain stays the same physical size (about a centimetre) at either
  // resolution instead of turning into visible speckle.
  const r = rng(4471)
  const grain = Math.round(26000 * (S / 512) * (S / 512))
  const dot = 1.6 * (S / 512)
  for (let i = 0; i < grain; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.035)'
    g.fillRect(r() * S, r() * S, dot, dot)
  }
  // Panel joint: one faint line on the tile edge, which is every 3.2 m of wall, so a long facade
  // reads as built panels rather than one poured sheet. Wraps with the tile, so it lands on both edges.
  g.fillStyle = 'rgba(0,0,0,0.07)'
  g.fillRect(0, 0, Math.max(1, Math.round(S / 512)), S)
  // floor band under the window
  g.fillStyle = 'rgba(0,0,0,0.10)'
  g.fillRect(0, px(0.922), S, px(0.078))
  // the sill: a lit top edge and the shadow it throws down the wall
  g.fillStyle = 'rgba(255,255,255,0.55)'
  g.fillRect(px(0.234), px(0.676), px(0.532), px(0.012))
  g.fillStyle = 'rgba(0,0,0,0.16)'
  g.fillRect(px(0.234), px(0.688), px(0.532), px(0.018))
  // chajja over the window, with its shadow beneath
  g.fillStyle = 'rgba(0,0,0,0.25)'
  g.fillRect(px(0.234), px(0.156), px(0.532), px(0.047))
  g.fillStyle = 'rgba(0,0,0,0.10)'
  g.fillRect(px(0.234), px(0.203), px(0.532), px(0.014))
  // the window reveal, then the glass inset inside it
  g.fillStyle = '#D8DEE4'
  g.fillRect(px(0.266), px(0.203), px(0.468), px(0.485))
  g.fillStyle = '#3B5568'
  g.fillRect(px(0.278), px(0.215), px(0.444), px(0.461))
  // sky in the glass, stronger at the top, so the pane reads as a surface and not a hole
  const grd = g.createLinearGradient(0, px(0.215), 0, px(0.676))
  grd.addColorStop(0, 'rgba(190,214,232,0.62)')
  grd.addColorStop(0.45, 'rgba(150,180,205,0.28)')
  grd.addColorStop(1, 'rgba(60,80,100,0.05)')
  g.fillStyle = grd
  g.fillRect(px(0.278), px(0.215), px(0.444), px(0.461))
  // Recess: a shadow under the head of the reveal and down its sides, so the glass sits behind the
  // wall rather than on it. This is the cue the eye reads as depth at ten metres.
  g.fillStyle = 'rgba(0,0,0,0.34)'
  g.fillRect(px(0.266), px(0.203), px(0.468), px(0.022))
  g.fillStyle = 'rgba(0,0,0,0.16)'
  g.fillRect(px(0.266), px(0.203), px(0.014), px(0.485))
  g.fillRect(px(0.720), px(0.203), px(0.014), px(0.485))
  // Sill: a light top face that catches the sky, and the shadow it throws down the wall.
  g.fillStyle = 'rgba(255,255,255,0.62)'
  g.fillRect(px(0.258), px(0.690), px(0.484), px(0.012))
  g.fillStyle = 'rgba(0,0,0,0.22)'
  g.fillRect(px(0.258), px(0.702), px(0.484), px(0.016))
  // frame bead and centre mullion
  g.fillStyle = 'rgba(0,0,0,0.35)'
  g.fillRect(px(0.266), px(0.203), px(0.468), px(0.010))
  g.fillRect(px(0.266), px(0.203), px(0.010), px(0.485))
  g.fillRect(px(0.492), px(0.215), px(0.016), px(0.461))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / 3.2, 1 / 3.2)
  // Facades are almost always seen at a grazing angle from the street, which is exactly where 4 mips
  // them into a flat colour a few metres out.
  t.anisotropy = 16
  return t
}

export function sandMap() {
  const t = sandTex()
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / 14, 1 / 14)
  return t
}

export const poly = (pts: V2[]) => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))
export function ribbon(pts: V2[], w: number, y: number): THREE.BufferGeometry {
  const pos: number[] = []
  const idx: number[] = []
  const lat: number[] = []
  const len: number[] = []
  const h = w / 2
  let acc = 0
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1]
    const [bx, bz] = pts[i]
    const dx = bx - ax
    const dz = bz - az
    const L = Math.hypot(dx, dz) || 1
    const nx = (-dz / L) * h
    const nz = (dx / L) * h
    const o = pos.length / 3
    pos.push(ax + nx, y, az + nz, ax - nx, y, az - nz, bx + nx, y, bz + nz, bx - nx, y, bz - nz)
    lat.push(0, 1, 0, 1)
    len.push(acc, acc, acc + L, acc + L)
    acc += L
    idx.push(o, o + 2, o + 1, o + 2, o + 3, o + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aLat', new THREE.Float32BufferAttribute(lat, 1))
  g.setAttribute('aLen', new THREE.Float32BufferAttribute(len, 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function merged(geoms: THREE.BufferGeometry[]) {
  const nonIdx = geoms.map((g) => g.toNonIndexed())
  let n = 0
  for (const g of nonIdx) n += g.getAttribute('position').count
  const pos = new Float32Array(n * 3)
  const nor = new Float32Array(n * 3)
  const hasLat = nonIdx.length > 0 && nonIdx.every((g) => g.getAttribute('aLat'))
  const lat = hasLat ? new Float32Array(n) : null
  const len = hasLat ? new Float32Array(n) : null
  let o = 0
  for (const g of nonIdx) {
    pos.set(g.getAttribute('position').array as Float32Array, o * 3)
    nor.set(g.getAttribute('normal').array as Float32Array, o * 3)
    if (lat && len) {
      lat.set(g.getAttribute('aLat').array as Float32Array, o)
      len.set(g.getAttribute('aLen').array as Float32Array, o)
    }
    o += g.getAttribute('position').count
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  if (lat && len) {
    out.setAttribute('aLat', new THREE.BufferAttribute(lat, 1))
    out.setAttribute('aLen', new THREE.BufferAttribute(len, 1))
  }
  return out
}

export function flat(color: string, layer: number, rough = 0.92) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -layer })
}

export function worldTex(name: string) {
  let t = texCache.get(name)
  if (!t) {
    t = new THREE.TextureLoader().load(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/tex/${name}.jpg`)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.colorSpace = THREE.SRGBColorSpace
    // 16, not 4. These are sampled in world space across a 9 km ground plane and every road in the
    // district, which is a grazing angle almost everywhere: at 4 the mip chain collapses the whole
    // floor to one flat brown tone and the junction reads as bare earth. Same fix as the RK Beach
    // paving and road materials. Two numbers, nothing else in this file.
    t.anisotropy = 16
    texCache.set(name, t)
  }
  return t
}

export function texFlat(name: string, tint: string, layer: number, metres: number) {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -layer })
  const tex = worldTex(name)
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTex = { value: tex }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;\nuniform sampler2D uTex;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb *= texture2D(uTex, vW.xz / ${metres.toFixed(1)}).rgb * 1.5;`)
  }
  return m
}

export function wallPlaster(m: THREE.MeshStandardMaterial) {
  const tex = worldTex('worn_plaster_wall')
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTex = { value: tex }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;\nuniform sampler2D uTex;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n vec3 g = texture2D(uTex, vec2(vW.x + vW.z, vW.y) / 4.0).rgb;\n diffuseColor.rgb *= mix(vec3(1.0), g * 1.35, 0.4);
 float gf = 1.0 - smoothstep(2.9, 3.5, vW.y);
 // Upper floors: without these a facade is a blank slab above the shop band, which is what
 // makes a block read as unbuilt geometry from the air and at walking distance. Bays are
 // 3 m wide, floors 3.2 m, and the opening pattern comes from the building's own position so
 // two neighbours never share a rhythm.
 float upper = smoothstep(3.6, 4.0, vW.y);
 float fy = vW.y / 3.2;
 float bx = fract((vW.x + vW.z) / 3.0);
 float fl = fract(fy);
 float bay = fract(sin(dot(floor(vec2((vW.x + vW.z) / 3.0, fy)), vec2(12.9898, 78.233))) * 43758.5453);
 float win = step(0.20, bx) * step(bx, 0.74) * step(0.20, fl) * step(fl, 0.74) * step(0.18, bay);
 vec3 glass = vec3(0.17, 0.20, 0.23) * (0.75 + 0.5 * fract(bay * 7.31));
 diffuseColor.rgb = mix(diffuseColor.rgb, glass, win * upper * 0.92);
 // floor band: a thin shadow line at every slab level
 float band = smoothstep(0.0, 0.05, fl) * smoothstep(0.14, 0.05, fl);
 diffuseColor.rgb *= mix(1.0, 0.78, (1.0 - band) * upper);
 float shop = step(0.4, fract(sin(dot(floor(vec2(vW.x + vW.z, vW.x - vW.z) / 7.0), vec2(12.9898, 78.233))) * 43758.5453));
 float sh = step(0.5, fract((vW.x + vW.z) * 1.4));
 vec3 shut = mix(vec3(0.30, 0.36, 0.42), vec3(0.55, 0.22, 0.16), step(0.5, fract(sin(floor((vW.x + vW.z) / 7.0) * 91.7) * 4375.5)));
 diffuseColor.rgb = mix(diffuseColor.rgb, shut * (0.78 + 0.22 * sh), gf * shop);
 diffuseColor.rgb *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 1.0, vW.y));`)
  }
  return m
}


/**
 * A wall box whose window cells are the same size on every building, whatever the building measures.
 *
 * The filler material used to carry a hard-coded repeat of 3.6 by 2.1 over geometry whose UVs run 0 to 1
 * per face, so a 6 m patch got 1.7 m window cells and a 12 m patch got 3.3 m ones, and the height was
 * wrong the same way. One repeat cannot serve patches of different sizes; the UVs have to be in metres.
 *
 * Here each vertex's UV is set from its own position and normal: the dominant normal axis says which
 * face it is on, and the two other axes give the distance along that face in metres. Dividing by the
 * 3.2 m room cell makes one texture tile one room, so the texture is used with repeat 1 and the window
 * pattern is the same physical size everywhere.
 */
export function wallBox(w: number, h: number, d: number, radius?: number) {
  const key = `wallbox|${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${radius ?? 0}`
  const hit = geoCache.get(key)
  if (hit) return hit
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed()
  const pos = g.getAttribute('position')
  const nor = g.getAttribute('normal')
  const uv = new Float32Array(pos.count * 2)
  const CELL = 3.2
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const nx = Math.abs(nor.getX(i))
    const ny = Math.abs(nor.getY(i))
    const nz = Math.abs(nor.getZ(i))
    let u: number
    let v: number
    if (nx >= ny && nx >= nz) {
      u = z / CELL
      v = y / CELL
    } else if (ny >= nx && ny >= nz) {
      u = x / CELL
      v = z / CELL
    } else {
      u = x / CELL
      v = y / CELL
    }
    uv[i * 2] = u
    uv[i * 2 + 1] = v
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geoCache.set(key, g)
  return g
}
