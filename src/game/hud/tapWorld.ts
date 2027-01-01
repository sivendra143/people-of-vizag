import * as THREE from 'three'
import { bodies } from '../people/bodies'
import { camRef } from '../player/input'
import { useGame } from '../store'

/**
 * One tap path for the world.
 *
 * There used to be three: a shop tap that allowed 12px of drift in 320ms, a person tap that allowed
 * 24px in 500ms, and a nameplate whose own onClick opened the profile with no threshold at all. The
 * same finger could therefore open a shop where it meant a person, or nothing at all. Everything now
 * comes through handleWorldTap with one gesture threshold and one pick radius.
 */

/** A finger may travel this far, and take this long, and still be a tap. */
export const TAP_MOVE_PX = 24
export const TAP_MAX_MS = 500

/** How far from a body's projected point a tap still counts as that person: a thumb, not a pixel. */
export const TAP_PICK_PX = 44

/** How far from the person's own projected point a press still counts while their prompt is up: the
 *  prompt sits above the nameplate, so the gap between the button and the body is most of a thumb. */
const PROMPT_TAP_PX = 120

/** How far away a person can be and still be tapped, in metres. */
const TAP_PERSON_M = 26

export function isTap(dx: number, dy: number, ms: number): boolean {
  return Math.hypot(dx, dy) <= TAP_MOVE_PX && ms <= TAP_MAX_MS
}

type PlacePick = (x: number, y: number) => { open: () => void } | null

// The shop resolver lives in BusinessPanel, which owns the scene and the plot table. It registers
// itself here so a tap that finds no person can fall through to a place in the same call.
let placePick: PlacePick | null = null
export function registerPlacePick(fn: PlacePick | null): void {
  placePick = fn
}

/**
 * The nearest person whose body projects within `radius` of the point.
 *
 * `only` restricts the search to one person, which is what the focus fallback below needs.
 */
export function pickPerson(cx: number, cy: number, radius: number = TAP_PICK_PX, only?: string): string | null {
  const cam = camRef.current
  if (!cam) return null
  const v = new THREE.Vector3()
  let best: string | null = null
  let bestD = radius
  for (const [id, b] of bodies) {
    if (id === 'portal') continue
    if (only && id !== only) continue
    if (cam.position.distanceTo(b) > TAP_PERSON_M) continue
    v.set(b.x, b.y + 1.2, b.z).project(cam)
    if (v.z > 1) continue
    const sx = ((v.x + 1) / 2) * window.innerWidth
    const sy = ((1 - v.y) / 2) * window.innerHeight
    const d = Math.hypot(sx - cx, sy - cy)
    if (d < bestD) {
      bestD = d
      best = id
    }
  }
  return best
}

/**
 * What a tap at this point means: a nameplate under the finger first (it is the biggest target and
 * the one the visitor aimed at), then a person's body, then a place. A tap on the open street while
 * a card is up closes the card.
 */
export function handleWorldTap(cx: number, cy: number): void {
  const g = useGame.getState()
  if (g.phase !== 'play' || g.paused || g.searchOpen || g.statusOpen || g.portalOpen || g.travel) return
  const el = document.elementFromPoint(cx, cy) as HTMLElement | null
  const plate = el?.closest('.np[data-id]') as HTMLElement | null
  if (plate?.dataset.id) {
    g.openProfile(plate.dataset.id)
    return
  }
  // A tap on the prompt, or within a thumb of it, is the prompt - and it is checked before the HUD
  // bail-out below, because the scene's touch layer lives inside the HUD, so every press that reaches
  // this function from a finger has .hud above it and would otherwise return right here. That is why
  // the previous attempt at this did nothing at all. It is tested against the rect at the
  // moment of the press, because the button follows the nameplate every frame: a rect measured when the
  // walk started is already stale by the time a finger lands, which is how a real touch aimed at VIEW
  // PROFILE ended up on the scene layer and stopped the walk instead of opening the person.
  const promptEl = document.querySelector<HTMLElement>('.prompt--person')
  if (promptEl) {
    const q = promptEl.getBoundingClientRect()
    const pad = 40
    if (cx >= q.left - pad && cx <= q.right + pad && cy >= q.top - pad && cy <= q.bottom + pad) {
      const id = g.focusId
      if (id) {
        g.openProfile(id)
        return
      }
    }
  }
  if (el?.closest('.pp, .hud, .biz-prompt')) return
  // A press that misses the prompt by a thumb still means the person it names. The prompt follows the
  // nameplate every frame, so on a phone the button has usually moved by the time the finger lands; the
  // tap then fell through to the street, which stops the walk and opens nothing - the dead VIEW PROFILE
  // a tester reported. So while somebody is focused, a tap near that person opens them.
  const person = pickPerson(cx, cy) ?? (g.focusId ? pickPerson(cx, cy, PROMPT_TAP_PX, g.focusId) : null)
  if (person) {
    g.openProfile(person)
    return
  }
  if (g.business) {
    g.closeBusiness()
    return
  }
  placePick?.(cx, cy)?.open()
}
