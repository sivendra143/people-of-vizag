'use client'

import { PLACE_CARDS } from './placeCards'

/**
 * The city's own places, in type, not pictures: we hold no photographs of any of them and will not
 * borrow any. A few kilobytes of HTML and no requests.
 *
 * It lives on the intro that stays - the world's own - not on a shell that unmounts. The first
 * version was painted by the boot shell only, so it was there while the city loaded and gone from
 * the screen a visitor is asked to press, which read as the page breaking.
 *
 * Three whole cards fit the row at any width: a column is a third of the track minus the gaps, so
 * the row never crops its last card the way a fixed card width does. The rest are a swipe away.
 */
export default function PlaceStrip() {
  return (
    <div className="intro-places" aria-label="Places in the city">
      {PLACE_CARDS.map((c) => (
        <div className="intro-place" key={c.name}>
          <div className="intro-place-name">{c.name}</div>
          <div className="intro-place-kind">{c.kind}</div>
          <div className="intro-place-area">{c.area}</div>
        </div>
      ))}
    </div>
  )
}
