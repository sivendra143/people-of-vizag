/**
 * Internal reasons never reach a visitor.
 *
 * The arrival rules answer in the vocabulary of the problem they solve - "no stand point authored
 * for this place", "the stand point for that place is not clear ground", "Ibaco is 83.4 m from that
 * stand point and Shubham Cafe is 12.1 m". Those sentences are right for the console, the probe and
 * whoever fixes the table, and wrong on a card in front of a client: they name the mechanism instead
 * of telling the visitor what happened.
 *
 * So the reason stays internal and is translated once, here, at the point it is shown. Anything that
 * is already written for a person passes through untouched.
 */
const PLAIN: [RegExp, string][] = [
  [/in the water/i, 'You are at the waterfront near this place.'],
  [/not on the built street|outside the (stretch|part)|outside the built stretch/i, 'You are on the road just outside this place.'],
  [/lane between buildings/i, 'The way in here is the lane between the buildings.'],
  [/no room to stand clear/i, 'Step out from the wall to get a clear look.'],
  [/not clear ground/i, 'You are on the road outside this place.'],
  [/frontage plot|no candidate within/i, 'The way in is on the street side of this place.'],
  [/m from that stand point/i, 'The way in faces the shop next door.'],
  [/not on the ground yet/i, 'Stand on the street to go in.'],
  [/no stand point|no board stand|no position|no coordinate|no such row|no row|not in the table|listed only/i, 'This place opens from the street ahead.'],
]

export function visitorReason(reason: string | null | undefined): string {
  if (!reason) return 'You are close to this place.'
  for (const [re, plain] of PLAIN) if (re.test(reason)) return plain
  return reason
}
