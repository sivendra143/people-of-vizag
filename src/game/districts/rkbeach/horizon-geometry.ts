/**
 * The distant hills, as plain arrays so a test can check the surface without a renderer.
 *
 * This is a heightfield: one quad per accepted grid cell, two triangles, no side faces. It used to
 * extrude a vertical skirt to -20 m along every edge that faced a cell it did not draw, on the
 * reasoning that the sea edge would otherwise show a gap. The near cut passes within a few dozen
 * metres of the promenade, so one of those walls stood 50 m from a walker at eye height, painted the
 * flat fog colour with fog off, and read as a pale diagonal slab across the sky beside Sonar Bangla.
 * A heightfield has no underside to hide: the water and the ground meshes own everything below it.
 */
export type HorizonGrid = { x0: number; z0: number; step: number; nx: number; nz: number; h: number[] }

/** Cells lower than this are city, not hill, and are not drawn. */
export const HORIZON_MIN_H = 8
/** Cells whose node is nearer than this to the district origin are the playable ground, not hill. */
export const HORIZON_NEAR = 700

export function horizonGeometry(grid: HorizonGrid) {
  const { x0, z0, step, nx, nz, h } = grid
  const H = (i: number, j: number) => h[j * nx + i]
  const X = (i: number) => x0 + i * step
  const Z = (j: number) => z0 + j * step
  const keep = (i: number, j: number) =>
    i >= 0 && j >= 0 && i < nx && j < nz && H(i, j) > HORIZON_MIN_H && Math.hypot(X(i), Z(j)) > HORIZON_NEAR
  const pos: number[] = []
  const col: number[] = []
  // base is the fog colour exactly; height darkens and cools it
  // The foot stays at the fog colour so the ridge comes out of the haze; the crest pulls away
  // from it so the skyline reads against the sky rather than fading into it. Squared so most of
  // the change happens high up, where the silhouette edge is.
  // Measured, not guessed: the first version ramped over 5 to 120 m, so the 38 m ridge at 1.1 km
  // came out at 96 per cent of the fog colour and was invisible at the one bearing where the
  // sightline is clear. A ridge only has to be tens of metres high to be the skyline here, so the
  // ramp is short and concave: 40 m already sits well away from the fog, and the crest of a 170 m
  // hill is the darkest thing in the frame after the buildings.
  const tone = (y: number) => {
    const t = Math.min(1, Math.max(0, (y - 5) / 70))
    const k = Math.pow(t, 0.8)
    return [1 - 0.55 * k, 1 - 0.5 * k, 1 - 0.44 * k]
  }
  const tri = (a: number[], b: number[], c: number[]) => {
    pos.push(...a, ...b, ...c)
    const y = (a[1] + b[1] + c[1]) / 3
    const t = tone(y)
    for (let k = 0; k < 3; k++) col.push(t[0], t[1], t[2])
  }
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      if (!keep(i, j)) continue
      const p00 = [X(i), H(i, j), Z(j)]
      const p10 = [X(i + 1), H(i + 1, j), Z(j)]
      const p11 = [X(i + 1), H(i + 1, j + 1), Z(j + 1)]
      const p01 = [X(i), H(i, j + 1), Z(j + 1)]
      // x increases east and z increases south. This order gives the surface an upward normal.
      // Only the top is terrain: a walker below the cut edge must not see its underside.
      tri(p00, p11, p10)
      tri(p00, p01, p11)
    }
  }
  return { pos, col }
}
