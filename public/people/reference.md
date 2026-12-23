# The reference, measured

The page is an exact reproduction of peopleofbengaluru.com's title screen with Vizag content.
"Exact" only holds if the numbers are written down, because they redeploy several times a day and
the CSS is code-split, so a changed bundle name means nothing and a changed rule means everything.

Measured 2026-12-23 by opening the live page in a real browser and reading `getComputedStyle` on
the title elements, at 390x844 and at 1280x720.

| Element | 390 wide | 1280 wide | Notes |
|---|---|---|---|
| Kicker ("PEOPLE OF") | 20px, tracking 1.6px | 30px, tracking 2.4px | Barlow Condensed 800 italic, `#ffb020`, sits tight above the title with a negative margin |
| Title (city name) | 58.5px, line-height 52.65 | 153.6px, line-height 138.24 | Barlow Condensed 800 italic, `#fff6e5`, tracking 0.005em, line-height 0.9 |
| Tagline | 15px | 19px | Barlow 600, cream at 86% |
| Terms / privacy | 11px, tracking 1.32px | 14px, tracking 1.68px | Barlow Condensed 800 italic, cream at 78%, rule under the pair |
| Gutter | 26px | 50px | left edge of the text block |
| Progress button | 347x48 at y=770 | 380x54 at y=608 | saffron, skewed, Barlow Condensed 18px, tracking 1.8px, ink text |
| Title block position | bottom-left, kicker at y=635 | bottom-left, kicker at y=369 | content is anchored to the bottom, not centred |

The rules behind those numbers, as they appear in their stylesheet:

```css
h1 { font-size: clamp(72px,12vw,168px); }                                  /* base */
@media (max-width:820px),(max-height:520px){ h1{ font-size:clamp(52px,15vw,110px) } }
```

They swap the whole type scale at that breakpoint rather than scaling it with a single clamp, and
`theme.css` does the same, with the same query and the same values.

## What cannot be reproduced

Their page is a WebGL city with a progress loader and no content on it. There is no story, no
submission, no list and no index in the reference, so those components have no counterpart. Their
world is also not ours to copy: our own site already runs the same foundation, so our title screen
already is theirs.

## Re-checking

If they change, this file is what to diff against. Open the live page at 390 and 1280, read the
same elements, and compare. A bundle name change alone is not a change; a different rendered
title screen is.
