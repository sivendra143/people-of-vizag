<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## People of Bangalore: the reference we build against

**Status:** this is the competitor and theme reference, not a dependency. Nothing of its code or data is
vendored in this repository, and no file here is copied from it.

## What it is

- Site: peopleofbangalore.com
- It also publishes an open-source repository. We watch it for updates; we do not build from it.
- It is the same theme as this site: a walkable city whose streets carry the people and places that are
  actually there.

## What Sarswathi asked for

- 2026-12-24: keep working on People of Vizag, the most important job. People of Bangalore is the
  competitor and the theme reference.
- 2026-12-27: watch peopleofbangalore.com, implement what it has, and keep working. Same message
  reported that switching places gets stuck and is slow.

## What we actually hold about it

Only what is recorded, and it is thin:

- The theme is the same: a real city, walked, with real people and real places.
- Maps must be realistic and fast. Never copy Google Street View or Google Maps imagery, here or there.
- The parity gaps we know about are on our side, not theirs: switches that stuck (fixed 28 Dec),
  switches that were slow (about 13 seconds when last measured), and time-to-playable.

Nothing else about the competitor's feature set is recorded. Anything more specific that gets said about
it in a session should be written here in the same session, because this file is the only copy that
survives outside one agent's context.

## Where the rest of the record lives

The full running history of this workstream, including the instructions above, is in the user's memory at
`/memory/workstreams/active/people-of-vizag.md`. That file is not part of this repository, so a reader of
the repo cannot see it: anything from it that matters to the build belongs here instead.

## Deploy: two steps, and check the stamp

The GitHub Pages site and the workers.dev site are separate deploys, and since 2027-01-01 only one of
them happens by itself.

1. **GitHub Pages** builds on every push to `feat/people-of-vizag-daily-story` and publishes to the
   `gh-pages` branch. Nothing to do but wait for CI, then read the stamp cache-busted:
   `https://sivendra143.github.io/people-of-vizag/build-id.txt?cb=<random>`.
2. **workers.dev** (`people-of-vizag.itprior-innovations.workers.dev`) builds from the `gh-pages`
   branch in Cloudflare Workers Builds and does so by itself, within seconds of `gh-pages` moving.
   If it ever falls behind, the cause is almost always that the Cloudflare Workers and Pages GitHub
   App has lost access to this repository: GitHub > Settings > Applications > Configure (Cloudflare
   Workers and Pages) > Only select repositories, make sure `sivendra143/people-of-vizag` is listed,
   and save. That happened on 2027-01-02 and it stopped every deploy for a day. A manual rebuild is
   still possible from Workers & Pages > people-of-vizag > Production > Deployments > the newest
   row's **More options (…)** > **Retry build**, and is the fallback, not the routine.

**Never report "deployed" without reading both stamps.** Read
`https://people-of-vizag.itprior-innovations.workers.dev/build-id.txt?cb=<random>` and compare it with
the commit you think you shipped. That comparison is what caught a full day of drift on 2027-01-01,
and a manual step nobody checks is how it happens again.

The git connection was repaired on 2027-01-02: the Cloudflare Workers and Pages GitHub App had been
restricted to one unrelated repository, so the project reported itself disconnected and builds stopped.
The app now has access to this repository again and a push to `gh-pages` builds by itself.
