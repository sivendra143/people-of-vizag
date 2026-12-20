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
  // One tile is now 4 by 4 rooms (12.8 m), not one room. A single-cell tile could only ever draw the
  // same window everywhere, and a facade where every cell holds an identical window reads as
  // wallpaper, which is half of why a street reads as a game. Within the tile most cells are the
  // standard window, and a few carry a variant: the shutter pulled down, a dark pane, a sky-lit pane.
  // The grid is unchanged, so rows still run straight; only the content of a cell varies.
  // 1024 over 12.8 m is 80 px per metre, and each 256 px cell is still more than a phone needs at
  // walking distance. Generated at runtime, so this costs no download.
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  g.fillStyle = '#FFFFFF'
  g.fillRect(0, 0, S, S)
  // plaster grain: a light tooth, so a wall at three metres is not one flat value. Count and rect size
  // follow the tile size, so the grain stays the same physical size at either resolution.
  const r = rng(4471)
  const grain = Math.round(26000 * (S / 512) * (S / 512))
  const dot = 1.6 * (S / 512)
  for (let i = 0; i < grain; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.035)'
    g.fillRect(r() * S, r() * S, dot, dot)
  }
  const N = 4
  const cs = S / N
  const hash = (a: number, b: number) => Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const ox = i * cs
      const oy = j * cs
      const px = (v: number) => ox + v * cs
      const py = (v: number) => oy + v * cs
      // The variant comes from the floor and a run of two columns, not from the cell. Random per cell
      // reads as static; a real facade varies in runs, because one floor or one column belongs to one
      // household: three dark panes together, then a lit one, then a run of shutters.
      const v = hash(Math.floor(i / 2) + 7, j + 3)
      // Panel joint: one faint line on the cell edge, every 3.2 m of wall, so a long facade reads as
      // built panels rather than one poured sheet. Wraps with the tile, so it lands on every edge.
      g.fillStyle = 'rgba(0,0,0,0.07)'
      g.fillRect(ox, oy, Math.max(1, Math.round(S / 512)), cs)
      // floor band under the window
      g.fillStyle = 'rgba(0,0,0,0.10)'
      g.fillRect(ox, py(0.922), cs, cs * 0.078)
      // The bottom row of cells is plain wall. The ground floor samples this row (its v runs from
      // about -0.23 to 0, which wraps into it), and it used to land on window cells, so the shop band
      // carried a dark pane with the plaster grain speckling through it. The ground floor is drawn by
      // the wall shader; all it wants from the map down here is plain plaster.
      if (j === N - 1) continue
      // the sill: a lit top edge and the shadow it throws down the wall
      g.fillStyle = 'rgba(255,255,255,0.55)'
      g.fillRect(px(0.234), py(0.676), cs * 0.532, cs * 0.012)
      g.fillStyle = 'rgba(0,0,0,0.16)'
      g.fillRect(px(0.234), py(0.688), cs * 0.532, cs * 0.018)
      // chajja over the window, with its shadow beneath
      g.fillStyle = 'rgba(0,0,0,0.25)'
      g.fillRect(px(0.234), py(0.156), cs * 0.532, cs * 0.047)
      g.fillStyle = 'rgba(0,0,0,0.10)'
      g.fillRect(px(0.234), py(0.203), cs * 0.532, cs * 0.014)
      // the window reveal
      g.fillStyle = '#D8DEE4'
      g.fillRect(px(0.266), py(0.203), cs * 0.468, cs * 0.485)
      if (v < 0.06) {
        // Shutter pulled down, and rare: it sits inside the reveal with a shadow across its head and
        // down both sides, so at street distance it reads as a closed bay rather than a dark hole.
        // Slats about 9 cm apart, the same shutter the ground floor uses.
        g.fillStyle = 'rgba(0,0,0,0.45)'
        g.fillRect(px(0.266), py(0.203), cs * 0.468, cs * 0.028)
        g.fillStyle = 'rgba(0,0,0,0.28)'
        g.fillRect(px(0.266), py(0.231), cs * 0.016, cs * 0.44)
        g.fillRect(px(0.718), py(0.231), cs * 0.016, cs * 0.44)
        g.fillStyle = '#545B61'
        g.fillRect(px(0.282), py(0.231), cs * 0.436, cs * 0.44)
        const slat = cs * 0.09
        for (let y = py(0.231); y < py(0.671); y += slat) {
          g.fillStyle = 'rgba(0,0,0,0.34)'
          g.fillRect(px(0.282), y, cs * 0.436, slat * 0.42)
          g.fillStyle = 'rgba(255,255,255,0.10)'
          g.fillRect(px(0.282), y + slat * 0.42, cs * 0.436, slat * 0.12)
        }
        g.fillStyle = 'rgba(0,0,0,0.20)'
        g.fillRect(px(0.282), py(0.640), cs * 0.436, cs * 0.031)
      } else {
        const dark = v < 0.26
        const lit = !dark && v < 0.40
        g.fillStyle = dark ? '#1B2430' : '#3B5568'
        g.fillRect(px(0.278), py(0.215), cs * 0.444, cs * 0.461)
        // sky in the glass, stronger at the top, so the pane reads as a surface and not a hole
        const grd = g.createLinearGradient(0, py(0.215), 0, py(0.676))
        if (dark) {
          grd.addColorStop(0, 'rgba(120,140,160,0.22)')
          grd.addColorStop(1, 'rgba(20,30,40,0.05)')
        } else if (lit) {
          grd.addColorStop(0, 'rgba(214,232,244,0.80)')
          grd.addColorStop(0.5, 'rgba(176,204,226,0.45)')
          grd.addColorStop(1, 'rgba(90,116,140,0.10)')
        } else {
          grd.addColorStop(0, 'rgba(190,214,232,0.62)')
          grd.addColorStop(0.45, 'rgba(150,180,205,0.28)')
          grd.addColorStop(1, 'rgba(60,80,100,0.05)')
        }
        g.fillStyle = grd
        g.fillRect(px(0.278), py(0.215), cs * 0.444, cs * 0.461)
      }
      // Recess: a shadow under the head of the reveal and down its sides, so the glass sits behind the
      // wall rather than on it. This is the cue the eye reads as depth at ten metres.
      g.fillStyle = 'rgba(0,0,0,0.34)'
      g.fillRect(px(0.266), py(0.203), cs * 0.468, cs * 0.022)
      g.fillStyle = 'rgba(0,0,0,0.16)'
      g.fillRect(px(0.266), py(0.203), cs * 0.014, cs * 0.485)
      g.fillRect(px(0.720), py(0.203), cs * 0.014, cs * 0.485)
      // Sill: a light top face that catches the sky, and the shadow it throws down the wall.
      g.fillStyle = 'rgba(255,255,255,0.62)'
      g.fillRect(px(0.258), py(0.690), cs * 0.484, cs * 0.012)
      g.fillStyle = 'rgba(0,0,0,0.22)'
      g.fillRect(px(0.258), py(0.702), cs * 0.484, cs * 0.016)
      // frame bead and centre mullion
      g.fillStyle = 'rgba(0,0,0,0.35)'
      g.fillRect(px(0.266), py(0.203), cs * 0.468, cs * 0.010)
      g.fillRect(px(0.266), py(0.203), cs * 0.010, cs * 0.485)
      g.fillRect(px(0.492), py(0.215), cs * 0.016, cs * 0.461)
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / 12.8, 1 / 12.8)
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
 // The facade above the shop band is the windowTex map, not a second drawn pattern. There used to be a
 // procedural window grid here too (3 m bays, 3.2 m floors, anchored to x+z) and it did not line up with
 // the map's own 3.2 m cells, so every wall carried two window grids at different pitches: the pale
 // offset rectangles the client read as a broken building. One window system only, and its pitch lives
 // in windowTex.
 float gf = 1.0 - smoothstep(2.9, 3.5, vW.y);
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
  const CELL = 12.8 // one windowTex tile is 4 by 4 rooms now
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
