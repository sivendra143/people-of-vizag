'use client'

import * as THREE from 'three'
import { Suspense, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Avatar, type AvatarState } from '../../characters/Avatar'
import { CITY_WALK_CHARS, CITY_WALK_NAMES, CITY_WALK_ROLES } from '../city/people'
import { atS, ROAD_LEN, LANE, MEDIAN, FOOTPATH } from './frontage'
import { BASE } from '../../layout'

// People on the promenade.
//
// The street is the thing this district is for, and an empty street is a model, not a place. These
// are the sample cast, not real members: they walk the two footpaths of Beach Road at walking pace,
// some alone and some in twos, and their name plates are the same plates the rest of the app draws,
// so a walker on this road reads like a person you could meet rather than decoration.
//
// Cost: fourteen bodies, one plate texture each, positions updated in a single useFrame. Nothing here
// touches the road geometry, the frontage or the lighting.

/** Footpath centre, measured out from the road centreline. */
const OFF = MEDIAN / 2 + LANE + FOOTPATH / 2 + 0.25
/** How far either side of the temple the walkers are spread, in metres of chainage. */
const FROM = 20
const TO = Math.min(ROAD_LEN - 20, 300)

type Walker = {
  s: number
  dir: 1 | -1
  sp: number
  /** +1 landward footpath, −1 seaward */
  side: 1 | -1
  /** how far off the footpath centre this one walks, so a pair does not overlap */
  lat: number
  char: string
  name: string
  role: string
  state: { current: AvatarState }
}

/** The same plate the app draws over a person: name in white, role in the app's amber, one sprite.
 *  Returns the TEXTURE. It used to return a hand-made THREE.Sprite handed to the scene with
 *  <primitive object={...}>, and re-parenting that sprite as each loading boundary resolved threw
 *  "Cannot read properties of null (reading 'matrixWorld')" every frame and froze the walkers. The
 *  sprite is JSX now, so React owns its lifetime and there is nothing to re-parent. */
function plateTex(name: string, role: string) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 96
  const g = c.getContext('2d')!
  g.fillStyle = 'rgba(8,10,14,0.66)'
  g.beginPath()
  const rr = (g as CanvasRenderingContext2D & { roundRect?: (x: number, y: number, w: number, h: number, r: number) => void }).roundRect
  if (rr) rr.call(g, 6, 10, 244, 76, 14)
  else g.rect(6, 10, 244, 76)
  g.fill()
  g.textAlign = 'center'
  g.fillStyle = '#FFFFFF'
  g.font = '700 30px system-ui, sans-serif'
  g.fillText(name, 128, 45)
  g.fillStyle = '#FFC24B'
  g.font = '600 19px system-ui, sans-serif'
  g.fillText(role, 128, 71)
  const tex = new THREE.CanvasTexture(c)
  tex.anisotropy = 2
  return tex
}

export function Pedestrians({ count = 14 }: { count?: number }) {
  const groups = useRef<(THREE.Group | null)[]>([])
  const walkers = useMemo<Walker[]>(() => {
    const span = TO - FROM
    return Array.from({ length: count }, (_, i) => {
      const pair = Math.floor(i / 2)
      // twos: every other body shares its partner's station and walks beside it
      const together = i % 4 === 1 || i % 4 === 3
      const s = FROM + ((pair * 2.37 + (i % 3) * 0.6) % 1) * span
      return {
        s: together ? FROM + ((Math.floor(pair / 2) * 2.37 + (i % 3) * 0.6) % 1) * span : s,
        dir: i % 3 === 0 ? -1 : 1,
        sp: 1.05 + ((i * 7) % 9) / 22,
        // most walk the sea-side footpath, which is the promenade people actually stroll: the
        // landward path is behind the frontage row and out of sight from the beach
        side: i % 5 === 0 ? 1 : -1,
        lat: together ? (i % 2 ? 0.42 : -0.42) : ((i * 13) % 5) / 5 - 0.4,
        // four bodies, not ten: every extra character is another model to fetch before the street
        // is populated, and at this distance four silhouettes read as a crowd
        char: CITY_WALK_CHARS[i % 4],
        name: CITY_WALK_NAMES[i % CITY_WALK_NAMES.length],
        role: (CITY_WALK_ROLES[CITY_WALK_CHARS[i % CITY_WALK_CHARS.length]] ?? 'LOCAL').toUpperCase(),
        state: { current: { mode: 'walk', speed: 1.1, waveUntil: 0 } as AvatarState },
      }
    })
  }, [count])
  const tags = useMemo(() => walkers.map((w) => plateTex(w.name, w.role)), [walkers])

  useFrame((_, dt) => {
    const step = Math.min(dt, 0.1)
    walkers.forEach((w, i) => {
      const g = groups.current[i]
      if (!g) return
      w.s += w.dir * w.sp * step
      if (w.s > TO) w.s = FROM
      if (w.s < FROM) w.s = TO
      const p = atS(w.s)
      const off = OFF * w.side + w.lat
      g.position.set(p.x + p.nx * off, BASE, p.z + p.nz * off)
      g.rotation.y = Math.atan2(p.tx * w.dir, p.tz * w.dir)
      w.state.current.speed = w.sp
    })
    // QA: the walkers were switched off for a night because no capture ever caught them, and there was
    // no way to tell "not drawn" from "not in front of the lens". This says both: how many are mounted,
    // how many actually carry a body and a plate, and where the first few are standing.
    ;(window as unknown as { __walkers?: unknown }).__walkers = {
      count: walkers.length,
      ready: groups.current.filter((g) => !!g && g.children.length > 1).length,
      at: walkers.map((_, i) => {
        const g = groups.current[i]
        return g ? [+g.position.x.toFixed(1), +g.position.z.toFixed(1)] : null
      }),
    }
  })

  return (
    <group>
      {walkers.map((w, i) => (
        // One Suspense boundary PER WALKER. A single boundary around the whole cast is why the
        // promenade stayed empty: the first character model that had not finished loading held the
        // fallback (null) for all twenty-six, so not one of them mounted and the street had no people
        // on it however long the capture waited. Per walker, each body appears as its model arrives.
        <Suspense key={i} fallback={null}>
          <group
            ref={(g) => {
              groups.current[i] = g
            }}
          >
            <Avatar id={w.char} state={w.state} />
            {/* The plate is a billboard, never a thing you can point at. Leaving it in the raycast set
                is what threw "Cannot read properties of null (reading 'matrixWorld')" twenty-five
                times a second once the cast was ready: the player's collision raycast walks the whole
                scene, and a Sprite inside that walk is the one object that cannot answer it. Proved
                by disabling this exact raycast on the live page - 75 errors in three seconds before,
                0 after. */}
            <sprite
              ref={(s) => {
                if (s) s.raycast = () => {}
              }}
              scale={[1.9, 0.71, 1]}
              position={[0, 2.15, 0]}
            >
              <spriteMaterial map={tags[i]} transparent depthWrite={false} />
            </sprite>
          </group>
        </Suspense>
      ))}
    </group>
  )
}
