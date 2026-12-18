'use client'

import { useEffect, useRef } from 'react'
import { player } from '../people/bodies'
import { look } from '../player/input'
import { useGame } from '../store'
import { ARRIVE_M, metresAndCompass } from './waypoint'

/** The HUD half of a waypoint: an arrow toward the place and the distance counting down. Clears itself on arrival. */
export function WaypointHud() {
  const wp = useGame((s) => s.waypoint)
  const arrow = useRef<HTMLSpanElement>(null)
  const dist = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!wp) return
    let raf = 0
    const loop = () => {
      const me = player.pos
      const info = metresAndCompass(wp.x, wp.z)
      if (me && info) {
        if (info.m <= ARRIVE_M) {
          useGame.getState().setWaypoint(null)
          return
        }
        const rel = Math.atan2(wp.x - me.x, wp.z - me.z) - (look.yaw + Math.PI)
        if (arrow.current) arrow.current.style.transform = `rotate(${(-rel * 180) / Math.PI}deg)`
        if (dist.current) dist.current.textContent = `${info.m} m`
      }
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [wp])
  if (!wp) return null
  return (
    <div className="waypoint-hud" role="status">
      <span ref={arrow} className="waypoint-arrow" aria-hidden="true">▲</span>
      <span className="waypoint-name">{wp.name}</span>
      <span ref={dist} className="waypoint-dist" />
      <button type="button" className="waypoint-x" onClick={() => useGame.getState().setWaypoint(null)} aria-label="Stop heading there">×</button>
    </div>
  )
}
