/**
 * The cards the landing screen shows, taken from the city's own data.
 *
 * Why places and not people: the people on this landing are the sample cast until real residents
 * join, and dressing a sample up as a resident is the one thing this site must not do. The places
 * are real - the landmarks are the entries in public/landmarks.json, the shops are rows in
 * public/places/rkbeach.json - so a card here is a claim the city can stand behind.
 *
 * The order is deliberate: what a person recognises as Vizag first, then the everyday places
 * around them. Do not let a café lead the row.
 */
export type PlaceCard = { name: string; kind: string; area: string }

export const PLACE_CARDS: PlaceCard[] = [
  { name: 'RK Beach', kind: 'Beach', area: 'Beach Road' },
  { name: 'Kailasagiri', kind: 'Hill', area: 'Kailasagiri' },
  { name: "Dolphin's Nose", kind: 'Lighthouse', area: 'Dolphin’s Nose' },
  { name: 'Simhachalam Temple', kind: 'Temple', area: 'Simhachalam' },
  { name: 'Kali Temple', kind: 'Temple', area: 'RK Beach' },
  { name: 'Café Coffee Day', kind: 'Café', area: 'RK Beach' },
  { name: 'Hotel Rio Beach', kind: 'Hotel', area: 'RK Beach' },
]
