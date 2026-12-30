# Two gates, and what each one is for

There are two checks between a commit and a visitor, and they are not interchangeable. Read this
before you trust either of them.

## 1. The cheap gate (CI, every commit)

`.github/workflows/deploy.yml`, step "gate - load the built page and enter a district". It builds the
export, serves it under the site's base path, loads it in headless chromium, presses Enter, opens the
city list, enters JODUGULLAPALEM, and fails if the page throws or the HUD never names the district.
It costs about 90 seconds and runs on every push to the deploy branch.

What it caught, on the day it was written: a `ReferenceError: Cannot access 'n' before initialization`
that had already been published once. That is a real catch and worth its cost.

What it cannot catch: anything that depends on the GPU. CI runners have no GPU and chromium falls back
to SwiftShader, and SwiftShader drew a world that a real browser did not.

> A CI gate would have gone green on e462a21.

e462a21 is the build that added a "spawn where the buildings are" rule. It passed this gate, published,
and then rendered bare ground for a visitor in a real browser. The same build under SwiftShader drew
572,216 triangles at that spawn. The harness could not see the failure because the failure is not in
the page, it is in what the frame looks like.

So: this gate is a fast first pass. Green here means "the bundle loads and the app runs". It does not
mean the site looks right.

## 2. The real-browser gate (cloud browser, after a deploy)

Run against the deployed URL, in a real browser, by an agent:

1. Load the site with `?qaosm=1` and a cache-busting query.
2. Enter the district under test.
3. `window.__coll.setPose(x, z, 0)` and read `window.__coll.pos()` back; record the pose that was
   actually used, not the one that was asked for.
4. Screenshot, and assert the frame is not a single flat surface (the coverage check below).
5. Read the draw counters and compare them with a known-good build of the same district at the same
   pose.

Calibrated numbers from 30 Dec, jodugullapalem, 1280x720, deviceScaleFactor 1, pose read back with
0.0 m error:

| build | pose | calls | triangles | non-dominant coverage |
|---|---|---|---|---|
| e0e77f4 (good) | 73.5,-182.7 | 130 | 599,252 | 0.967 |
| e0e77f4 (good) | -683,629.6 | 162 | 580,480 | 0.930 |
| 6330a25 + player fix | 73.5,-182.7 | 46 | 566,228 | 0.969 |
| 6330a25 + player fix | -683,629.6 | 150 | 572,216 | 0.929 |

Read those rows before choosing a threshold. At the same pose the two builds draw within 5% of each
other, so triangles alone do not separate "full world" from "bare ground" - which is why the coverage
check exists and why the thresholds must come from builds, not from round numbers.

### Cadence, and why it is not hourly-always

The browser pool is capped at five leases and every other task competes for them.

- After every deploy that touches the scene, the camera, or the spawn: run it.
- Hourly while a change like that is in flight.
- Otherwise once a day, which is enough to catch a host-level regression.

## One observation in one browser is not the state of the world

The spawn rule was reverted once because a single frame in a single browser was bare, and then
re-applied because a same-camera pair in headless chromium cleared it, and then reverted again when a
real browser showed the bare frame at the spawn. Both times the mistake was the same: one capture,
treated as the state of the world.

A frame is evidence of what that browser drew, at that pose, in that build, once. Before you call a
build broken or fixed, get the second environment, or the same pose on the build either side of it.
