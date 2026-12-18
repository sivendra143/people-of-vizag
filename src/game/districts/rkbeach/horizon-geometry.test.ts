import { describe, expect, it } from 'vitest'
import raw from './horizon.json'
import { horizonGeometry, HORIZON_MIN_H, HORIZON_NEAR, type HorizonGrid } from './horizon-geometry'

const grid = raw as HorizonGrid

describe('RK Beach distant terrain', () => {
  const { pos } = horizonGeometry(grid)
  const tris = pos.length / 9
  const ys = Array.from({ length: pos.length / 3 }, (_, i) => pos[i * 3 + 1])

  it('draws one flat quad per accepted cell and nothing else', () => {
    const { x0, z0, step, nx, nz, h } = grid
    let kept = 0
    for (let j = 0; j < nz - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        if (h[j * nx + i] > HORIZON_MIN_H && Math.hypot(x0 + i * step, z0 + j * step) > HORIZON_NEAR) kept++
      }
    }
    expect(tris).toBe(kept * 2)
  })

  it('is a surface with no vertical or downward faces anywhere', () => {
    // The defect this guards: a vertical face on a cut edge, painted flat fog colour, standing
    // between a walker and the sky. A vertical face has a normal with no upward component, and a
    // downward face has a negative one, so every triangle must point up.
    let lowestNormalY = Infinity
    for (let t = 0; t < tris; t++) {
      const a = t * 9
      const ux = pos[a + 3] - pos[a], uz = pos[a + 5] - pos[a + 2]
      const vx = pos[a + 6] - pos[a], vz = pos[a + 8] - pos[a + 2]
      lowestNormalY = Math.min(lowestNormalY, uz * vx - ux * vz)
    }
    expect(lowestNormalY).toBeGreaterThan(0)
  })

  it('uses only real ground heights, so no skirt reaches down to the waterline', () => {
    // Every vertex is a GLO-30 node. The old skirt added a wall to -20 m on each cut edge, which is
    // outside the grid's own range, so any vertex outside that range is an artificial face.
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(Math.min(...grid.h))
    expect(Math.max(...ys)).toBeLessThanOrEqual(Math.max(...grid.h))
  })
})
