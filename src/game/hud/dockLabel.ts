/**
 * The dock's own words. A visitor reads one number there and the client reads it out loud, so the
  * string is built in one place and tested rather than assembled inside JSX where nothing can check it.
   *
    * `QA` shows the fraction with its word (43 OF 82 WALKABLE). A visitor's string names the denominator
     * instead of leaving it bare: the city list counts every row a district carries and this dock counts
      * the ones a visitor can be walked to, and a bare "43 OF 82" beside the list's own "42 DISTRICTS" reads
       * as a city total with half of it missing. "LISTED" is what the 82 is: the names this district lists.
        */
export const dockLabel = (walkable: number, total: number, qa: boolean): string =>
    qa ? `${walkable} OF ${total} WALKABLE` : `${walkable} OF ${total} LISTED`
