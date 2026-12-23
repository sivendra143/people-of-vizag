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
  "sample": false
}
```

Nothing else to touch. The page sorts by date, shows the newest one dated today or earlier as the
story of the day, and moves on by itself each morning. `photo` is optional: leave it out and the
page shows a plain block with their initials, which is the correct choice until we have a picture
we are allowed to use. `sample` must be left out or `false` for a real person.

## Rules (hers, standing)

- Every story is read and approved by her before it goes into this file. Nothing publishes itself.
- Photos are ours, shot when we meet the person. Anything the person sends is a backup, used only
  with their permission.
- Locations use the licensed Google Street View or Maps embed. Never a screenshot, never a copied
  map image. Where we have nothing licensed, use a plain block.
- No image on the page is lifted from another site.
- Only real people who agreed to be on it. Sample stories stay marked `"sample": true`.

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
