import { describe, expect, it } from 'vitest'
import { DISTRICT_ORIGIN, cityToDistrict, districtToCity, districtOffset } from './frames'

const FILES: Record<string, () => Promise<{ default: { origin?: number[] } }>> = {
  araku: () => import('./districts/araku/osm.json'),
  dwarakanagar: () => import('./districts/dwarakanagar/osm.json'),
  gajuwaka: () => import('./districts/gajuwaka/osm.json'),
  jagadamba: () => import('./districts/jagadamba/osm.json'),
  lawsonsbay: () => import('./districts/lawsonsbay/osm.json'),
  maddilapalem: () => import('./districts/maddilapalem/osm.json'),
  mvpcolony: () => import('./districts/mvpcolony/osm.json'),
  nad: () => import('./districts/nad/osm.json'),
  rkbeach: () => import('./districts/rkbeach/osm.json'),
  rushikonda: () => import('./districts/rushikonda/osm.json'),
  simhachalam: () => import('./districts/simhachalam/osm.json'),
  siripuram: () => import('./districts/siripuram/osm.json'),
}

/**
 * The declared origins are a copy of each district's own osm.json, and a copy drifts. This holds the
 * copy to the file: if a district is re-extracted around a new origin, this fails instead of every
 * coordinate in that district quietly landing somewhere else.
 */
describe('declared district origins', () => {
  for (const [id, load] of Object.entries(FILES)) {
    it(`${id} matches its osm.json`, async () => {
      const mod = await load()
      const o = mod.default.origin
      expect(o).toBeTruthy()
      const declared = DISTRICT_ORIGIN[id]
      expect(declared).toBeTruthy()
      expect(declared.lat).toBeCloseTo(o![0] as number, 6)
      expect(declared.lon).toBeCloseTo(o![1] as number, 6)
    })
  }

  it('round-trips a point through the city frame and back', () => {
    for (const id of Object.keys(DISTRICT_ORIGIN)) {
      const back = cityToDistrict(districtToCity(120, -80, id)!.x, districtToCity(120, -80, id)!.z, id)!
      expect(back.x).toBeCloseTo(120, 6)
      expect(back.z).toBeCloseTo(-80, 6)
    }
  })

  it('an unknown district converts to nothing rather than to a plausible number', () => {
    expect(districtOffset('atlantis')).toBeNull()
    expect(cityToDistrict(1, 2, 'atlantis')).toBeNull()
  })
})
