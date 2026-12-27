import { C } from '../../lib/palette'

// The districts of the city (CLAUDE.md Phase 6). Built one at a time —
// unbuilt districts show as "coming soon" at the portal.

export type DistrictId = 'koramangala' | 'hsr' | 'bellandur' | 'whitefield' | 'domlur' | 'rkbeach' | 'jagadamba' | 'rushikonda' | 'lawsonsbay' | 'araku' | 'mvpcolony' | 'maddilapalem' | 'nad' | 'siripuram' | 'dwarakanagar' | 'gajuwaka' | 'simhachalam' | 'cityvizag' | 'gopalapatnam' | 'seethammadhara' | 'santapalem' | 'jodugullapalem' | 'yendada' | 'mudasarlova' | 'autonagar' | 'madhurawada' | 'kancharapalem' | 'akkayyapalem' | 'pendurthi' | 'kurmannapalem' | 'duvvada' | 'anakapalle' | 'bheemunipatnam' | 'madhavadhara' | 'marripalem' | 'hbcolony' | 'kommadi' | 'waltair' | 'pmpalem' | 'poornamarket' | 'asilmetta' | 'dabagardens' | 'pedagantyada' | 'malkapuram' | 'ithills' | 'prahaladapuram' | 'dayalnagar'
export type DistrictInfo = {
  id: DistrictId
  /** Matches a profile's `location`. */
  name: string
  title: string
  kn: string
  identity: string
  accent: string
  built: boolean
  /** True only where places.json carries rows for the district: the portal board and the tiles both
   *  promise somewhere to go, so this flag is the one source for that promise. */
  places?: boolean
}

export const DISTRICTS: DistrictInfo[] = [
  { id: 'rkbeach', name: 'RK Beach', title: 'RK BEACH', kn: 'ఆర్.కే. బీచ్', identity: 'Seafront · Promenade district', accent: '#2E7EA6', built: true, places: true },
  { id: 'jagadamba', name: 'Jagadamba Junction', title: 'JAGADAMBA JUNCTION', kn: 'జగదాంబ జంక్షన్', identity: 'Shopping · Cinema district', accent: C.FLAME, built: true, places: true },
  { id: 'rushikonda', name: 'Rushikonda', title: 'RUSHIKONDA', kn: 'రుషికొండ', identity: 'Beach · Hills district', accent: '#1F8A70', built: true },
  { id: 'lawsonsbay', name: 'Lawsons Bay', title: 'LAWSONS BAY', kn: 'లాసన్స్ బే', identity: 'Beach · Colony district', accent: '#0E7C86', built: true, places: true },
  { id: 'araku', name: 'Araku Valley', title: 'ARAKU VALLEY', kn: 'అరకు లోయ', identity: 'Coffee · Hills getaway', accent: '#8A5A3C', built: true },
  { id: 'mvpcolony', name: 'MVP Colony', title: 'MVP COLONY', kn: 'ఎంవీపీ కాలనీ', identity: 'Residential · Food streets', accent: '#B5651D', built: true, places: true },
  { id: 'maddilapalem', name: 'Maddilapalem', title: 'MADDILAPALEM', kn: 'మద్దిలపాలెం', identity: 'Hospitals · Bus depot · Markets', accent: '#B5651D', built: true, places: true },
  { id: 'nad', name: 'NAD Junction', title: 'NAD JUNCTION', kn: 'ఎన్ఏడీ జంక్షన్', identity: 'Highway junction · Flyovers · Workshops', accent: '#9A6B2E', built: true, places: true },
  { id: 'siripuram', name: 'Siripuram', title: 'SIRIPURAM', kn: 'సిరిపురం', identity: 'Central · Institutions', accent: '#6A4A8A', built: true, places: true },
  { id: 'dwarakanagar', name: 'Dwaraka Nagar', title: 'DWARAKA NAGAR', kn: 'ద్వారకా నగర్', identity: 'Commercial · Old city centre', accent: '#2E7EA6', built: true, places: true },
  { id: 'gajuwaka', name: 'Gajuwaka', title: 'GAJUWAKA', kn: 'గాజువాక', identity: 'Western suburb · Markets', accent: '#9A6B2E', built: true },
  { id: 'cityvizag', name: 'Vizag City', title: 'VISAKHAPATNAM', kn: 'విశాఖపట్నం', identity: 'Whole city · every OSM street', accent: '#B03A2E', built: true, places: true },
  { id: 'simhachalam', name: 'Simhachalam', title: 'SIMHACHALAM', kn: 'సింహాచలం', identity: 'Hill temple district', accent: '#C2570A', built: true },
  { id: 'gopalapatnam', name: 'Gopalapatnam', title: 'GOPALAPATNAM', kn: 'గోపాలపట్నం', identity: 'West city · Markets', accent: '#7A5C2E', built: true, places: true },
  { id: 'seethammadhara', name: 'Seethammadhara', title: 'SEETHAMMADHARA', kn: 'సీతమ్మధార', identity: 'North city · Residential and retail', accent: '#4A6FA5', built: true, places: true },
  { id: 'santapalem', name: 'Santapalem', title: 'SANTAPALEM', kn: 'సంతపాలెం', identity: 'Central city · Streets and shops', accent: '#6B5B95', built: true, places: true },
  { id: 'jodugullapalem', name: 'Jodugullapalem', title: 'JODUGULLAPALEM', kn: 'జోడుగుళ్ళపాలెం', identity: 'Harbour · Fishing village', accent: '#2F6F6B', built: true, places: true },
  { id: 'yendada', name: 'Yendada', title: 'YENDADA', kn: 'యెండాడ', identity: 'North coast · Colleges and the college road', accent: '#4C7A5A', built: true, places: true },
  { id: 'mudasarlova', name: 'Mudasarlova', title: 'MUDASARLOVA', kn: 'ముదసర్లోవ', identity: 'West city · Reservoir and colonies', accent: '#3F6E7A', built: true, places: true },
  { id: 'autonagar', name: 'Auto Nagar', title: 'AUTO NAGAR', kn: 'ఆటో నగర్', identity: 'West city · Workshops and depots', accent: '#8A5A2B', built: true, places: true },
  { id: 'madhurawada', name: 'Madhurawada', title: 'MADHURAWADA', kn: 'మధురవాడ', identity: 'North city · IT corridor and colleges', accent: '#3D6B8C', built: true, places: true },
  { id: 'kancharapalem', name: 'Kancharapalem', title: 'KANCHARAPALEM', kn: 'కంచరపాలెం', identity: 'Old town · Railway colony and markets', accent: '#7A5C2E', built: true, places: true },
  { id: 'akkayyapalem', name: 'Akkayyapalem', title: 'AKKAYYAPALEM', kn: 'అక్కయ్యపాలెం', identity: 'Main road · Shops and colonies', accent: '#2E7EA6', built: true, places: true },
  { id: 'pendurthi', name: 'Pendurthi', title: 'PENDURTHI', kn: 'పెందుర్తి', identity: 'North-west · Temple town and junctions', accent: '#7A5C2E', built: true, places: true },
  { id: 'kurmannapalem', name: 'Kurmannapalem', title: 'KURMANNAPALEM', kn: 'కుర్మన్నపాలెం', identity: 'Steel city · Highway and colony', accent: '#9A6B2E', built: true, places: true },
  { id: 'duvvada', name: 'Duvvada', title: 'DUVVADA', kn: 'దువ్వాడ', identity: 'Railway junction · Highway village', accent: '#7A5C2E', built: true, places: true },
  { id: 'anakapalle', name: 'Anakapalle', title: 'ANAKAPALLE', kn: 'అనకాపల్లి', identity: 'Market town · Junction and jaggery trade', accent: '#9A6B2E', built: true, places: true },
  { id: 'bheemunipatnam', name: 'Bheemunipatnam', title: 'BHEEMUNIPATNAM', kn: 'భీమునిపట్నం', identity: 'Coast north · Old Dutch town and beach', accent: '#2E7EA6', built: true, places: true },
  { id: 'madhavadhara', name: 'Madhavadhara', title: 'MADHAVADHARA', kn: 'మాధవధార', identity: 'North city · Temple and residential colony', accent: '#4A6FA5', built: true, places: true },
  { id: 'marripalem', name: 'Marripalem', title: 'MARRIPALEM', kn: 'మర్రిపాలెం', identity: 'North-west · VUDA layout and workshops', accent: '#7A5C2E', built: true, places: true },
  { id: 'hbcolony', name: 'HB Colony', title: 'HB COLONY', kn: 'హెచ్‌బీ కాలనీ', identity: 'Central · Housing board colony', accent: '#2E7EA6', built: true, places: true },
  { id: 'kommadi', name: 'Kommadi', title: 'KOMMADI', kn: 'కొమ్మాది', identity: 'Colleges · 100 Feet Road', accent: '#7A5EA8', built: true, places: true },
  { id: 'waltair', name: 'Waltair', title: 'WALTAIR', kn: 'వాల్తేరు', identity: 'Uplands · University and clubs', accent: '#3E8E6B', built: true, places: true },
  { id: 'pmpalem', name: 'PM Palem', title: 'PM PALEM', kn: 'పి.ఎం. పాలెం', identity: 'Residential · Hospitals and showrooms', accent: '#B5733A', built: true, places: true },
  { id: 'poornamarket', name: 'Poorna Market', title: 'POORNA MARKET', kn: 'పూర్ణ మార్కెట్', identity: 'One Town · Market and old streets', accent: '#A24B3E', built: true, places: true },
  { id: 'asilmetta', name: 'Asilmetta', title: 'ASILMETTA', kn: 'అసిల్మెట్ట', identity: 'Junction · Shops, colleges and hotels', accent: '#4C6FA8', built: true, places: true },
  { id: 'dabagardens', name: 'Dabagardens', title: 'DABAGARDENS', kn: 'దాబాగార్డెన్స్', identity: 'Old town · Trade and cinema streets', accent: '#8A6B3F', built: true, places: true },
  { id: 'pedagantyada', name: 'Pedagantyada', title: 'PEDAGANTYADA', kn: 'పెదగంట్యాడ', identity: 'Industrial · Steel plant township', accent: '#6E7A52', built: true, places: true },
  { id: 'malkapuram', name: 'Malkapuram', title: 'MALKAPURAM', kn: 'మల్కాపురం', identity: 'Naval base · Shipyard and old colony', accent: '#55707E', built: true, places: true },
  { id: 'ithills', name: 'IT Hills Junction', title: 'IT HILLS JUNCTION', kn: 'ఐటీ హిల్స్', identity: 'IT corridor · Hills and beach road', accent: '#3F7F8C', built: true, places: true },
  { id: 'prahaladapuram', name: 'Prahaladapuram', title: 'PRAHALADAPURAM', kn: 'ప్రహ్లాదపురం', identity: 'West Vizag · Temples and old colonies', accent: '#8C6E4A', built: true, places: true },
  { id: 'dayalnagar', name: 'Dayal Nagar', title: 'DAYAL NAGAR', kn: 'దయాల్ నగర్', identity: 'North · Sectors and the beach road', accent: '#4A7C59', built: true, places: true },
]

export const districtInfo = (id: DistrictId) => DISTRICTS.find((d) => d.id === id)!

/** Where a person lives in the game. Unknown / legacy locations count as RK Beach. */
export function districtOfLocation(location: string): DistrictInfo {
  return DISTRICTS.find((d) => d.name.toLowerCase() === location.toLowerCase()) ?? DISTRICTS[0]
}

/**
 * Where someone says they are. profiles.location is one text field (≤ 40): a district's name, another
 * area of Vizag as typed ("MVP Colony"), or another city with a leading "@" ("@Hyderabad"). Anything that
 * isn't a built district visits RK Beach.
 */
export type PlaceKind = 'district' | 'blr' | 'city'
export const CITY_MARK = '@'

export function placeKind(location: string): PlaceKind {
  if (location.startsWith(CITY_MARK)) return 'city'
  return DISTRICTS.some((d) => d.name.toLowerCase() === location.toLowerCase()) ? 'district' : 'blr'
}

/** The place as typed, without the city mark. */
export const placeName = (location: string) => (location.startsWith(CITY_MARK) ? location.slice(1) : location)

/** For display: "MVP Colony, Vizag" · "Hyderabad". */
export const placeLabel = (location: string) =>
  placeKind(location) === 'city' ? placeName(location) : `${placeName(location)}, Vizag`

/** The district a person actually appears in right now (visitors stay on RK Beach). */
export function homeDistrict(location: string): DistrictId {
  const d = districtOfLocation(location)
  return d.built ? d.id : 'rkbeach'
}
