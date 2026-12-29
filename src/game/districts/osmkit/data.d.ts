/**
 * A district's world file is a few hundred kilobytes of coordinates. TypeScript infers a type for
 * every coordinate pair when it reads one, and with twenty-odd districts loaded through all.ts that
 * inference alone exhausted the type checker's heap and failed the build. The world's shape is
 * asserted by the generator (scripts/osm2district.py) and checked at runtime by the loader, so the
 * module boundary is declared here once instead of re-inferred per file.
 */
declare module '*/osm.json' {
  const world: {
    origin: [number, number]
    roads: unknown[]
    buildings: unknown[]
    areas: unknown[]
    coast: unknown[]
    spawn: [number, number]
  }
  export default world
}
/**
 * READ THIS BEFORE REGENERATING places.json OR stands.json.
 *
 * places.json is the generated base. places-supplement.json next to it is a hand-kept delta: the rows
 * added after the table was last generated, plus the stand records that make each of them walkable.
 * Places.tsx merges the delta after the base, supplement wins on a stand key, and a place row already
 * in the base is skipped, so re-running a fill cannot duplicate anything. The whole-city view is the
 * union of the districts, so it takes every supplement row.
 *
 * Regenerating the base from the source and leaving the supplement in place is safe and the rows stay.
 * Deleting or regenerating the supplement is what costs rows: 16 in Pendurthi, 1 in Gopalapatnam, and
 * the city count falls by 17 with nothing to explain it. If the source now publishes those rows
 * itself, confirm them in the new base, then trim the supplement - never the other way round.
 *
 * places.json and stands.json are the whole city's place table: over a megabyte of rows between
 * them, and TypeScript infers a type for every row when it reads them. With the city grown to
 * twenty-odd districts that inference alone exhausted the type checker and failed the build, so the
 * two tables' shapes are declared here once, exactly as the generator writes them.
 */
declare module '*/places.json' {
  export type PlaceRow = {
    n: string
    w: boolean
    x: number
    z: number
    src?: string
    c?: string
    street?: string
  }
  const places: Record<string, PlaceRow[]>
  export default places
}

declare module '*/stands.json' {
  export type Stand = {
    x: number
    z: number
    gen?: { rule: string; d: number; gap: number | null; build: string }
  }
  const stands: Record<string, Record<string, Stand>>
  export default stands
}
