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
  [/in the water/i, 'This place sits in the water on our map, so there is nowhere to stand.'],
  [/not on the built street|outside the (stretch|part)|outside the built stretch/i, 'This place is outside the part of the city that is built so far.'],
  [/lane between buildings/i, 'The only way in here is a lane between buildings, not the street.'],
  [/no room to stand clear/i, 'There is no room to stand clear of the wall here.'],
  [/not clear ground/i, 'We could not find a clear spot to stand here.'],
  [/frontage plot|no candidate within/i, 'We could not find the way in from the street here.'],
  [/m from that stand point/i, 'The nearest way in here faces another shop.'],
  [/not on the ground yet/i, 'Wait until you are standing on the street.'],
  [/no stand point|no board stand|no position|no coordinate|no such row|no row|not in the table|listed only/i, 'We do not have a way in to this place yet.'],
]

export function visitorReason(reason: string | null | undefined): string {
  if (!reason) return 'We could not get you there yet.'
  for (const [re, plain] of PLAIN) if (re.test(reason)) return plain
  return reason
}
