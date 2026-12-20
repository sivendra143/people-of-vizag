/**
 * Which frame a file's coordinates are in, and the one place they are converted.
 *
 * This project grew four coordinate spaces and every one of them produced a bug a visitor could see:
 * a zone spawn 273 m outside its own zone box, 74 stands filed under a district they were thousands of
 * metres away from, and every Apollo branch in MVP Colony resolving to one business record in a
 * different space, so six branches printed one distance and one bearing.
 *
 * The rule from here: a file declares its frame, and a coordinate is converted exactly once, at load,
 * into the frame the renderer draws in, which is the district's own local metres. A record that cannot
 * be converted is dropped with a console error rather than carried as a plausible-looking number.
 *
 * Frames in use:
 *   city      metres from 83.2 E, 17.7 N, the whole-city frame. public/businesses.json is in this one.
 *   district  metres from that district's own origin, listed below. District osm.json, zone.json and
 *             stands.json are in this one.
 *   latlon    degrees, converted with projectLatLon at the point of use.
 */
export type Frame = 'city' | 'district' | 'latlon'

/** The frame each file's coordinates are in. Adding a file with coordinates means adding it here. */
export const FRAME_OF_FILE: Record<string, Frame> = {
  'public/businesses.json': 'city',
  'districts/osmkit/stands.json': 'district',
  'districts/<id>/osm.json': 'district',
  'districts/<id>/zone.json': 'district',
}

const CITY = { lat: 17.7, lon: 83.2 }
const KX = 111320 * Math.cos((17.7 * Math.PI) / 180)
const KZ = 111320

/** Each district's origin, copied from that district's own osm.json `origin` field. */
export const DISTRICT_ORIGIN: Record<string, { lat: number; lon: number }> = {
  araku: { lat: 18.3333, lon: 82.8775 },
  dwarakanagar: { lat: 17.7295, lon: 83.305 },
  gajuwaka: { lat: 17.6875, lon: 83.215 },
  jagadamba: { lat: 17.711, lon: 83.301 },
  lawsonsbay: { lat: 17.737, lon: 83.3376 },
  maddilapalem: { lat: 17.7345, lon: 83.3175 },
  mvpcolony: { lat: 17.744, lon: 83.3355 },
  nad: { lat: 17.738, lon: 83.236 },
  rkbeach: { lat: 17.7135, lon: 83.3235 },
  rushikonda: { lat: 17.786, lon: 83.381 },
  simhachalam: { lat: 17.7664, lon: 83.2506 },
  siripuram: { lat: 17.7185, lon: 83.317 },
}

/** How far a district's frame sits from the city frame, in metres. */
export function districtOffset(district: string): { dx: number; dz: number } | null {
  const o = DISTRICT_ORIGIN[district]
  if (!o) return null
  return { dx: (o.lon - CITY.lon) * KX, dz: -(o.lat - CITY.lat) * KZ }
}

/** City-frame metres to a district's local metres. The only conversion this project should have. */
export function cityToDistrict(x: number, z: number, district: string): { x: number; z: number } | null {
  const o = districtOffset(district)
  if (!o) return null
  return { x: x - o.dx, z: z - o.dz }
}

/** A district's local metres back to the city frame, for data that has to be stored city-wide. */
export function districtToCity(x: number, z: number, district: string): { x: number; z: number } | null {
  const o = districtOffset(district)
  if (!o) return null
  return { x: x + o.dx, z: z + o.dz }
}
