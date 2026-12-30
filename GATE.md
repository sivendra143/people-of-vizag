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

> A CI gate would have gone green on e462a21. Measured, not assumed - see "Why the cheap gate cannot
> see it" below.

e462a21 is the build that added a "spawn where the buildings are" rule. It passed this gate, published,
and then rendered bare ground for a visitor in a real browser. The same build under SwiftShader drew
572,216 triangles at that spawn. The harness could not see the failure because the failure is not in
the page, it is in what the frame looks like.

### Why the cheap gate cannot see it, measured

The failure was a camera placed one metre from a wall, so the frame is one flat sheet of pavement. The
measure that separates it from a street is in the pixels: the share of the frame taken by its single
most common colour, and how many pixels are edges. Same district, same pose (-669.01, 622.02), same
1280x720 viewport:

| where it ran | build | top-32 colour share | edge density | what it drew |
|---|---|---|---|---|
| real browser | e462a21 | 0.816 | 0.023 | a flat sheet, no street |
| real browser | live build, same pose | 0.815 | 0.022 | the same flat sheet |
| headless SwiftShader | fixed build, same pose | 0.310 | 0.153 | the wall, seen from outside, with its shutters and the street beside it |

So the headless renderer does not put the camera where the real one puts it: at the same pose it draws
a full wall instead of a flat sheet. A gate that asserted on flatness in CI would have passed the
broken build too. That is why the visual assertion runs in a real browser, and why triangles and draw
calls are not in it at all - at that pose the broken build drew 1,624,465 triangles and the good one
1,537,472, and the draw calls ran 202 against 41, which is the wrong way round twice.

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

The coverage check, calibrated the same day on the same browser and viewport:

| frame | pose | top-32 colour share | edge density |
|---|---|---|---|
| broken spawn (portal one metre from a wall) | -669.01, 622.02 | 0.816 | 0.023 |
| the same build, after the portal fix | -683.01, 623.11 | 0.342 | 0.119 |
| live build at its own spawn | 87.5, -189.2 | 0.376 | 0.162 |

A street sits between 0.29 and 0.38; a wall filling the frame sits above 0.8. The fix was real when the
frame moved from one group to the other, not when a threshold was crossed.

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

The rule was written down on 30 December and broken inside the same evening, by the person who wrote
it. A bare frame at one pose was reported as "confirmed broken in a real browser"; a day later the same
pose on the good build drew the same bare frame, and the fault turned out to be a portal placed one
metre from a wall rather than anything about the build. The paragraph above only helps if the next
person reads it as a description of a mistake that gets made, not as advice for other people.
