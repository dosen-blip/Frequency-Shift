# 2026-12-07 — Stone with depth, lit by the room, and snow on the footer

The concrete footer looked like a flat photograph pasted under a 3D, lit world. Built on the live site (488fc40).

## What changed

- **The footer's concrete has depth.** It is drawn live (`public/stone-light.js`, WebGL2) from its colour photo and a new depth map (`public/media/stone/stone-concrete-relief-1200.webp`, made with `scripts/stone-maps.py` from the licensed original). Its pits, scratches and gentle roll catch the light on one side and fall into shadow on the other.
- **The concrete is lit by what is round it:**
  - the neon name, whose pink light skims out of its channel across the slab;
  - the room above, catching the slab's bevelled top edge and fading down its face;
  - the haze's four lamps just off the screen's edges;
  - the cursor, as a low torch whose light throws short shadows (mouse and trackpad);
  - now and then a laser line that wobbles over the relief.
- **Parallax.** The slab is seen from the middle of the screen, so its pits shift slightly against their rims as it scrolls, and its top face shows when it is low on the screen. A little haze drifts over its top edge.
- **Snow on the slab (winter only).** A bank of snow lies along the top of the footer:
  - It is simulated. Wind shapes it into drifts, it slumps where it is piled too steep, and it is fed by the falling snow.
  - Its rounded front overhangs the edge and drops lumps that burst into powder.
  - A cursor dragged through it ploughs it.
  - Snow falls in front of the slab and lies in the pits near its top.
- **Stone in panels and cards.** The slate now shows most under the panels' pink and cyan corner lights, instead of fading away there. On mouse and trackpad, the cursor's light passes through the glass and brings up the slate's grain in a soft pool behind the words (`?stone-cards=0` turns it off).
- **Fallbacks.** The concrete photo stays underneath until the slab has drawn, and wherever WebGL2 is missing. With reduced motion the footer is as before.

## Checks

- `npm run lint`, `npm test` (10/21/12 passing), `git diff --check`.
- Checked in Chrome with the GPU at 1440×900 and on a phone at 390×844, on the dev server and the static export:
  - archive, events, about and home pages;
  - the torch, a held laser and the summer look (`?stone-winter=0`);
  - the snow being ploughed and a lump falling;
  - no console errors.
- The footer holds 60 frames a second with everything on, the same as with it off, on the Mac it was built on. Phones and weaker graphics were not measured.
- Both parts are one script, so the home page stays under its 23,000-byte HTML limit.
- Layer switches for judging: `?stone=base,neon,room,lamps,cursor,laser,frost,snow,flakes,fog`, `?stone-par=0`, `?stone-debug=height|normal|light`, `?stone-light=x,y`, `?stone-laser=hold`, `?stone-winter=0|1`.
