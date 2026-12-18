import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { daylight } from '../../scene/time'
import raw from './horizon.json'
import { horizonGeometry, type HorizonGrid } from './horizon-geometry'

/**
 * The hills behind the city, on their own far pass.
 *
 * Why they are not ordinary scene geometry: the district fogs out by 1,100 m and the camera's far
 * plane in play was 1,200 m, so the ridge at 1.3 km and Kailasagiri at 4.73 km could not be drawn at
 * all. The crest arithmetic is the reason this is a backdrop and not a fix: a 178 m hill at 4.73 km
 * is 2.09 degrees, while a two-storey block 110 m away is 5.7 m, which is 2.97 degrees. The hill sits
 * below the roofline of any built street near the sand, in Vizag as much as here, so it reads where
 * the sightline clears the row, over the water, and from raised views.
 *
 * What this is: the GLO-30 terrain within 6 km of the district origin, one node per 150 m, at its
 * true world position and true height, so bearing, parallax and elevation are real and not painted.
 *
 * Kailasagiri, checked against the source rather than read off this grid: the highest GLO-30 cell
 * whose centre falls inside the mapped park (OSM way 1261303120) is about 178 m above EGM2008, at
 * 17.750000 N 83.340278 E, with no higher sampled cell within 1 km. This grid's own node there reads
 * 178.1 m, so the hill is already at the source height. Two limits travel with that number: GLO-30 is
 * a SURFACE model, so the cell includes structures and vegetation and the cell centre is not a
 * surveyed summit; and the 164 m drop to the lowest sampled cell within 500 m is surface relief, not
 * street-relative height and not bare ground. RK Beach's own ridge height is unresolved.
 * The material takes no fog, and its colour is set every frame to the scene's own fog colour, so the
 * foot of the ridge comes out of the hazed horizon instead of sitting on it as a cutout. Height
 * darkens and cools the vertex colour, which is the tonal step that separates the ridge from the sky.
 *
 * This is a heightfield, not a closed solid. Do not extrude vertical faces along the mask
 * boundaries: the near-field cut passes close to the promenade, and those artificial faces can
 * cover the sky when viewed at street level. The water and ground meshes supply the foreground.
 */

export function Horizon() {
  const grid = raw as HorizonGrid
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        fog: false,
        side: THREE.FrontSide,
        depthWrite: true,
        toneMapped: false,
      }),
    [],
  )
  const geom = useMemo(() => {
    const { pos, col } = horizonGeometry(grid)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.computeBoundingSphere()
    return g
  }, [grid])
  const ref = useRef<THREE.Mesh>(null)
  useFrame(() => {
    mat.color.set(daylight.look.fog)
  })
  // renderOrder 1, not -1. Drawn first, the sky dome (520 m, depthWrite off) paints over the ridge
  // wherever its depth test passes, which is everywhere, so the hills were invisible at every
  // bearing and the faint band in earlier frames was the dome's own horizon gradient, not this mesh.
  // Drawn after the dome and with depthTest on, the ridge paints over the sky and buildings still
  // occlude it because they wrote depth before it.
  return <mesh name="rk-beach-distant-terrain" ref={ref} geometry={geom} material={mat} frustumCulled={false} renderOrder={1} />
}
