'use client'

import { useEffect, useState } from 'react'
import { useGame } from '../store'
import { ARRIVE_M, metresAndCompass } from './waypoint'

/** Distance, direction and Go for one Places row. Ticks twice a second while the list is open. */
export function PlaceGo({ name, x, z, onGo }: { name: string; x: number; z: number; onGo?: () => void }) {
  const [, tick] = useState(0)
  const mine = useGame((s) => s.waypoint?.name === name)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(t)
  }, [])
  const here = metresAndCompass(x, z)
  const there = !!here && here.m <= ARRIVE_M
  return (
    <span className="place-go">
      <span className="place-go-line">{there ? "You're here" : here ? `${here.m} m · ${here.dir}` : ''}</span>
      {!there && (
        <button
          type="button"
          className={`place-go-btn${mine ? ' is-on' : ''}`}
          onClick={() => {
            useGame.getState().setWaypoint({ name, x, z })
            onGo?.()
          }}
          aria-label={`Go to ${name}`}
        >
          Go
        </button>
      )}
    </span>
  )
}
