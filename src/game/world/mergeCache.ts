'use client'

import * as THREE from 'three'
import { applySurfaceKind, surfaceKind } from '../materials'

/**
 * A cached bake of one district, so a visit that is not the first can draw the merged
 * world without importing the district's data, building its kit, or merging anything.
 *
 * Measured on 0bb7d34, a switch into a mid-sized district blocked the main thread for about
 * 20 s in one piece with no typed-array allocation at all (the data chunk being loaded and
 * parsed as JavaScript) and then another 13 s while the bake copied every piece and merged
 * it. Neither of those happens on a cache hit: the entry below carries the merged geometry
 * and enough material description to rebuild the materials it needs.
 *
 * The key is the build hash plus the district, so a kit change invalidates the cache instead
 * of serving geometry that no longer matches the code. An entry also records how much of the
 * district it covers; anything that is not a full entry is refused for drawing, so a partial
 * bake can never be mistaken for a whole district.
 */

const DB_NAME = 'pov-merge'
const STORE = 'districts'
const FORMAT = 1

export type CachedMesh = {
  /** attribute name -> raw buffer plus its layout */
  attributes: Record<string, { array: ArrayBuffer; itemSize: number; normalized: boolean }>
  index: { array: ArrayBuffer; kind: 'u16' | 'u32' } | null
  material: MaterialDesc
  /** the merged mesh sits at the group origin, but the transform is kept so nothing is assumed */
  matrix: number[]
  castShadow: boolean
  receiveShadow: boolean
}

export type MaterialDesc = {
  kind: 'surface' | 'standard'
  /** for kind 'surface': the same key StaticMerge uses, which is enough to rebuild the material */
  surfaceKey?: string
  /** for kind 'standard': the properties that change how it draws */
  props?: {
    color: number
    roughness: number
    metalness: number
    emissive: number
    emissiveIntensity: number
    side: number
    transparent: boolean
    opacity: number
    vertexColors: boolean
    flatShading: boolean
    depthWrite: boolean
    /** which shader helper was applied, if any */
    surface?: string
    grade?: boolean
  }
  maps?: Record<string, { blob: Blob; colorSpace: string; wrapS: number; wrapT: number }>
}

export type CacheHeader = {
  format: number
  build: string
  district: string
  createdAt: number
  /** 'full' means every merged mesh in the district is in the entry */
  coverage: 'full' | 'partial'
  pieces: number
  meshes: number
  calls: number
  tris: number
  verts: number
  /** what the entry leaves out, when coverage is partial */
  missing?: string
}

export type CacheEntry = { header: CacheHeader; meshes: CachedMesh[] }

/** The build stamp the app ships with, so a new build never reads an old bake. */
export function buildHash(): string {
  if (typeof document === 'undefined') return 'server'
  return document.querySelector('meta[name="build"]')?.getAttribute('content') || 'dev'
}

const cacheKey = (district: string) => `${FORMAT}|${buildHash()}|${district}`

/**
 * The district whose world is being baked right now. DistrictWorld sets this before it renders a
 * world, so the bake can file its result under the right district without every kit component
 * having to know about the cache.
 */
let currentDistrict: string | null = null
export function setCurrentDistrict(d: string | null) {
  currentDistrict = d
}
export function getCurrentDistrict(): string | null {
  return currentDistrict
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function withStore<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = fn(tx.objectStore(STORE))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

/** Serialise the merged meshes StaticMerge produced. Returns null when something cannot be reproduced. */
export function serializeMerged(
  district: string,
  meshes: THREE.Mesh[],
  pieces: number,
  tris: number,
  verts: number,
): CacheEntry | null {
  const out: CachedMesh[] = []
  const missing: string[] = []
  for (const mesh of meshes) {
    const geo = mesh.geometry
    const attributes: CachedMesh['attributes'] = {}
    for (const name of Object.keys(geo.attributes)) {
      const a = geo.attributes[name] as THREE.BufferAttribute
      if (!a || !a.array) {
        missing.push(`${name} not a buffer attribute`)
        continue
      }
      const copy = new Float32Array(a.array as ArrayLike<number>)
      // keep the exact element type: index and colour buffers are not float
      const typed = (a.array as unknown as { constructor: { name: string } }).constructor.name
      let buf: ArrayBuffer
      if (typed === 'Uint8Array') buf = new Uint8Array(a.array as ArrayLike<number>).buffer
      else if (typed === 'Uint16Array') buf = new Uint16Array(a.array as ArrayLike<number>).buffer
      else if (typed === 'Uint32Array') buf = new Uint32Array(a.array as ArrayLike<number>).buffer
      else buf = copy.buffer
      attributes[name] = { array: buf, itemSize: a.itemSize, normalized: !!a.normalized }
    }
    let index: CachedMesh['index'] = null
    if (geo.index && geo.index.array) {
      const arr = geo.index.array as ArrayLike<number>
      if (geo.index.array instanceof Uint32Array) index = { array: new Uint32Array(arr).buffer, kind: 'u32' }
      else index = { array: new Uint16Array(arr).buffer, kind: 'u16' }
    }
    const material = describeMaterial(mesh.material as THREE.Material)
    if (!material) {
      missing.push('material not describable')
      continue
    }
    out.push({
      attributes,
      index,
      material,
      matrix: mesh.matrix.toArray(),
      castShadow: mesh.castShadow,
      receiveShadow: mesh.receiveShadow,
    })
  }
  const header: CacheHeader = {
    format: FORMAT,
    build: buildHash(),
    district,
    createdAt: Date.now(),
    coverage: missing.length === 0 && out.length === meshes.length ? 'full' : 'partial',
    pieces,
    meshes: out.length,
    calls: out.length,
    tris,
    verts,
    missing: missing.length ? missing.slice(0, 8).join('; ') : undefined,
  }
  return { header, meshes: out }
}

function describeMaterial(m: THREE.Material): MaterialDesc | null {
  const s = m as THREE.MeshStandardMaterial
  if (m.type !== 'MeshStandardMaterial' && m.type !== 'MeshBasicMaterial') return null
  const key = surfaceKeyOf(m)
  if (key) return { kind: 'surface', surfaceKey: key }
  const maps: MaterialDesc['maps'] = {}
  for (const slot of ['map', 'emissiveMap', 'alphaMap'] as const) {
    const tex = (s as unknown as Record<string, THREE.Texture | null>)[slot]
    if (tex) {
      const blob = textureToBlob(tex)
      if (!blob) return null
      maps[slot] = { blob, colorSpace: tex.colorSpace || 'srgb', wrapS: tex.wrapS, wrapT: tex.wrapT }
    }
  }
  return {
    kind: 'standard',
    props: {
      color: s.color ? s.color.getHex() : 0xffffff,
      roughness: s.roughness ?? 0.8,
      metalness: s.metalness ?? 0,
      emissive: s.emissive ? s.emissive.getHex() : 0,
      emissiveIntensity: s.emissiveIntensity ?? 1,
      side: s.side,
      transparent: s.transparent,
      opacity: s.opacity,
      vertexColors: s.vertexColors,
      flatShading: s.flatShading,
      depthWrite: s.depthWrite,
      surface: surfaceKind(s) || undefined,
    },
    maps: Object.keys(maps).length ? maps : undefined,
  }
}

/** Same key StaticMerge builds, kept here so a cached entry can be rebuilt without the kit. */
function surfaceKeyOf(m: THREE.Material): string | null {
  const s = m as THREE.MeshStandardMaterial
  if (s.type !== 'MeshStandardMaterial' || s.map || s.emissiveMap || s.vertexColors || s.transparent || s.opacity < 1) return null
  if (s.emissive.getHex() !== 0 || !s.depthWrite || s.polygonOffset) return null
  return `surface|${s.roughness}|${s.metalness}|${s.envMapIntensity}|${s.side}|${s.flatShading}|${surfaceKind(s)}`
}

function surfaceMaterialFromKey(key: string): THREE.MeshStandardMaterial {
  const [, rough, metal, env, side, flat, kind] = key.split('|')
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: Number(rough),
    metalness: Number(metal),
    envMapIntensity: Number(env),
    side: Number(side) as THREE.Side,
    flatShading: flat === 'true',
  })
  applySurfaceKind(m, (kind || '') as Parameters<typeof applySurfaceKind>[1])
  return m
}

function textureToBlob(tex: THREE.Texture): Blob | null {
  const img = tex.image as HTMLCanvasElement | ImageBitmap | HTMLImageElement | undefined
  if (!img) return null
  const w = (img as HTMLCanvasElement).width || (img as ImageBitmap).width
  const h = (img as HTMLCanvasElement).height || (img as ImageBitmap).height
  if (!w || !h) return null
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(img as CanvasImageSource, 0, 0)
  const dataUrl = canvas.toDataURL('image/png')
  const base64 = dataUrl.split(',')[1]
  const bin = atob(base64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: 'image/png' })
}

/** Rebuild one cached mesh. Throws if the entry is not usable; callers fall back to the build path. */
export async function rebuildMeshes(entry: CacheEntry): Promise<THREE.Mesh[]> {
  const out: THREE.Mesh[] = []
  for (const cm of entry.meshes) {
    const geo = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(cm.attributes)) {
      const buf = a.array
      const arr =
        name === 'color' || name === 'aLit'
          ? new Uint8Array(buf)
          : new Float32Array(buf)
      geo.setAttribute(name, new THREE.BufferAttribute(arr as unknown as Float32Array, a.itemSize, a.normalized))
    }
    if (cm.index) {
      geo.setIndex(new THREE.BufferAttribute(cm.index.kind === 'u32' ? new Uint32Array(cm.index.array) : new Uint16Array(cm.index.array), 1))
    }
    const mat = await materialFromDesc(cm.material)
    if (!mat) {
      geo.dispose()
      throw new Error('cached material could not be rebuilt')
    }
    const mesh = new THREE.Mesh(geo, mat)
    mesh.matrix.fromArray(cm.matrix)
    mesh.matrixAutoUpdate = false
    mesh.castShadow = cm.castShadow
    mesh.receiveShadow = cm.receiveShadow
    out.push(mesh)
  }
  return out
}

async function materialFromDesc(d: MaterialDesc): Promise<THREE.Material | null> {
  if (d.kind === 'surface' && d.surfaceKey) return surfaceMaterialFromKey(d.surfaceKey)
  if (!d.props) return null
  const p = d.props
  const m = new THREE.MeshStandardMaterial({
    color: p.color,
    roughness: p.roughness,
    metalness: p.metalness,
    emissive: p.emissive,
    emissiveIntensity: p.emissiveIntensity,
    side: p.side as THREE.Side,
    transparent: p.transparent,
    opacity: p.opacity,
    vertexColors: p.vertexColors,
    flatShading: p.flatShading,
    depthWrite: p.depthWrite,
  })
  if (d.maps) {
    for (const [slot, info] of Object.entries(d.maps)) {
      const tex = await blobToTexture(info.blob, info.wrapS, info.wrapT, info.colorSpace)
      if (!tex) continue
      ;(m as unknown as Record<string, THREE.Texture>)[slot] = tex
    }
  }
  return m
}

function blobToTexture(blob: Blob, wrapS: number, wrapT: number, colorSpace: string): Promise<THREE.Texture | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      const tex = new THREE.Texture(img)
      tex.wrapS = wrapS as THREE.Wrapping
      tex.wrapT = wrapT as THREE.Wrapping
      tex.colorSpace = colorSpace as THREE.ColorSpace
      tex.needsUpdate = true
      URL.revokeObjectURL(url)
      resolve(tex)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(null)
    }
    img.src = url
  })
}

/** Read a full entry for this build and district, or null. A partial or foreign entry is refused. */
export async function readEntry(district: string): Promise<CacheEntry | null> {
  if (typeof indexedDB === 'undefined') return null
  try {
    const entry = await withStore<CacheEntry | undefined>('readonly', (s) => s.get(cacheKey(district)) as IDBRequest<CacheEntry | undefined>)
    if (!entry || !entry.header) return null
    if (entry.header.format !== FORMAT) return null
    if (entry.header.build !== buildHash()) return null
    if (entry.header.district !== district) return null
    // a partial bake must never be drawn as a district
    if (entry.header.coverage !== 'full') return null
    return entry
  } catch {
    return null
  }
}

export async function writeEntry(district: string, entry: CacheEntry): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  if (entry.header.coverage !== 'full') return
  try {
    await withStore('readwrite', (s) => s.put(entry, cacheKey(district)) as IDBRequest<unknown>)
  } catch {
    // a cache that cannot be written is not a failure the visitor should see
  }
}

/** Throw away entries for other builds so the store does not grow without limit. */
export async function pruneOtherBuilds(): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  try {
    const keys = await withStore<IDBValidKey[]>('readonly', (s) => s.getAllKeys() as IDBRequest<IDBValidKey[]>)
    const mine = buildHash()
    for (const k of keys) {
      if (typeof k !== 'string') continue
      const [, build] = k.split('|')
      if (build && build !== mine) await withStore('readwrite', (s) => s.delete(k) as IDBRequest<unknown>)
    }
  } catch {
    // best effort
  }
}
