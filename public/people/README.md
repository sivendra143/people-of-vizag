# People of Vizag — the daily story page

`index.html` is one page: today's story, the ones before it, and a box where anyone sends a name
and a number. `theme.css` is the theme, shared by every city page (Vizag, Bangalore, anything
after). Change the `CITY` object at the top of the script and the same page serves another city.

## Adding a person

Open `index.html`, find the `stories` block near the bottom, paste one object above the last one:

```json
{
  "date": "2026-12-24",
  "name": "Full Name",
  "role": "What they do, two or three words",
  "area": "Where in the city",
  "story": "Two short paragraphs.\n\nBlank line between them.",
  "quote": "One line in their own words.",
  "photo": "/people/photos/name.jpg",
  "consent": "2026-12-24, in person, name and photo, Instagram and WhatsApp allowed",
  "sample": false
}
```

Nothing else to touch. The page sorts by date, shows the newest one dated today or earlier as the
story of the day, and moves on by itself each morning. `photo` is optional: leave it out and the
page shows a plain block with their initials, which is the correct choice until we have a picture
we are allowed to use. `sample` must be left out or `false` for a real person. `consent` records what they agreed to and
when, in their words if possible. No story goes in without one.

## Rules (hers, standing)

- Every story is read and approved by her before it goes into this file. Nothing publishes itself.
- When she gives a reference, reproduce it exactly and replace only the data: same grid, same type
  sizes, same positions, same spacing. No improving, no rebalancing, no additions. If an exact
  match is impossible somewhere, say where and why instead of redesigning.
- Photos are ours, shot when we meet the person. Anything the person sends is a backup, used only
  with their permission.
- Locations use the licensed Google Street View or Maps embed. Never a screenshot, never a copied
  map image. Where we have nothing licensed, use a plain block.
- No image on the page is lifted from another site.
- Only real people who agreed to be on it. Sample stories stay marked `"sample": true`.

## Portraits

Every reference that works is portrait-led: Humans of New York, NOLABeings, Islington Faces,
Profiles:NYC. One good portrait is worth more than any feature on this page, so the photo is part
of the story, not decoration.

**The ask**, sent from her own WhatsApp:

> Namaste, I'm Sarswathi from Vizag Updates. We're starting a page called People of Vizag, one
> person from the city every day. We'd like to sit with you for twenty minutes, take two photos,
> and write your story. You read it before it goes up. Would this week suit?

**How it is shot**, on any phone, in two minutes:

- Back camera, landscape, waist-up, one arm's length away, at their eye level.
- Open shade or a window. No flash, no filter, no zoom.
- Two frames: one looking at the lens, one where they go back to their work and ignore us. The
  second one is usually the story.
- Keep the originals. Do not crop in the phone; the page crops to 16:10.

**The permission line**, said out loud and repeated in writing on WhatsApp so there is a record:

> May we use your name, these photos and these words on People of Vizag, and on our Instagram and
> WhatsApp? You can ask us to take it down any time and we will.

Record the yes and its date in the story's `consent` field. If they say no to the photo, the
monogram block stays and the story still runs.

**The drop-in, proven.** Photos go in `public/people/photos/` and the story points at them with a
relative path, `"photo": "photos/padma-kolli.jpg"`. 1600x1000 (16:10), JPEG quality 80, location
data stripped before it is committed. The page crops with `object-fit: cover`, so a slightly
different ratio still fills the slot without distorting; it hides the monogram and the "photo ours"
caption automatically. Tested by dropping a 1600x1000 file in and loading the page at 390 and 1280:
the slot fills, the badge and the sample chip still sit on top, nothing else moves.

## The twenty minutes

On the day, open `/people/checklist/` on the phone. It is the ask, the eight questions, the
photo spec, the permission line with a copy button, and the six things to check before leaving.

## The twenty minutes

Ask, in this order, and write down their words, not yours:

1. What do you do, and how long have you been doing it here?
2. How did you start? Who taught you?
3. What does a normal day look like, from waking up?
4. What is the hardest part of it that people never see?
5. What has changed in this street since you began?
6. What do you want for the person who takes over from you?
7. Who in Vizag do you think we should meet next?
8. May we use your name, your photo and these words on the page, and may we call you again if we
   get something wrong?

Then: one portrait, one of them at work, both on a phone, both landscape. Ask before you shoot.

## Publishing

The page is a static file, so it ships with the next build of the site to
`/people-of-vizag/people/`. Until then it is on a branch and nothing is live.
