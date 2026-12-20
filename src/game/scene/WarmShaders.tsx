'use client'

import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'

type Qa = Record<string, number>

/**
 * Compile the world's shader programs while the title is still up, a few at a time.
 *
 * Without this the first frame draws one program and the other eighty-odd compile one per frame
 * afterwards, each blocking the main thread for tens of milliseconds and one of them for two
 * seconds. A single blocking warm-up is no better: it moves the stall into the load, where the
 * visitor is looking at the button. So this spends a small budget per frame, in order, and stops
 * the moment the visitor is in.
 *
 * The probe scene is how three compiles one material without drawing the world: `gl.compile` walks
 * whatever scene you hand it, so a 1 cm plane carrying one material compiles exactly that material.
 */
export function WarmShaders() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const qa = (((window as unknown as Record<string, unknown>).__t as Qa) ||= {})
    let cancelled = false
    let raf = 0
    const entered = () => !!(window as unknown as { __enterAt?: number }).__enterAt

    const run = () => {
      const mats: THREE.Material[] = []
      const seen = new Set<string>()
      scene.traverse((o) => {
        const mesh = o as unknown as { isMesh?: boolean; material?: THREE.Material | THREE.Material[] }
        if (!mesh.isMesh || !mesh.material) return
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        for (const m of list) {
          if (!m || seen.has(m.uuid)) continue
          seen.add(m.uuid)
          mats.push(m)
        }
      })
      const probe = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01))
      const temp = new THREE.Scene()
      temp.add(probe)
      let i = 0
      let compiled = 0
      const t0 = performance.now()
      const step = () => {
        if (cancelled || entered()) return
        const budget = performance.now()
        while (i < mats.length && performance.now() - budget < 6) {
          probe.material = mats[i++]
          try {
            gl.compile(temp, camera)
          } catch {
            // A material that will not compile is a defect somewhere else; the real draw will show it.
          }
          compiled++
        }
        if (i < mats.length) {
          raf = requestAnimationFrame(step)
        } else {
          qa.warmCompiled = compiled
          qa.warmMs = Math.round(performance.now() - t0)
        }
      }
      raf = requestAnimationFrame(step)
    }

    // Two frames first: the district's own first frame must reach the screen before anything else
    // takes the main thread.
    let n = 0
    const wait = () => {
      n += 1
      if (n < 2) raf = requestAnimationFrame(wait)
      else run()
    }
    raf = requestAnimationFrame(wait)
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
    }
  }, [gl, scene, camera])

  return null
}
