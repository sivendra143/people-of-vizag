/**
 * The dock's own words. A visitor reads one number there and the client reads it out loud, so the
 * string is built in one place and tested rather than assembled inside JSX where nothing can check it.
 *
 * `QA` shows the fraction (43 OF 82 WALKABLE). A visitor sees the same fraction without the word,
 * because the city list counts every row a district carries and this dock counts the ones a visitor
 * can be walked to, and two different numbers under one word is what made the client ask which was
 * wrong. The fraction says both without a legend.
 */
export const dockLabel = (walkable: number, total: number, qa: boolean): string =>
  qa ? `${walkable} OF ${total} WALKABLE` : `${walkable} OF ${total}`
