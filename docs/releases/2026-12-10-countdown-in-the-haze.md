# 2026-12-10 — The countdown set into the haze

The announcement countdown sat in a glass card. Now it stands in the haze itself, bright white figures that light the air round them. Built on the live site (f874fd0).

## What changed

- **No panel.** The countdown's line and its clock stand in the haze on the home page, beside the teaser photo. On the Events page they stand in the room.
- **Heavy white figures.** The numbers use Fraunces' heaviest figures, cut on their own from the full file with weight 900, SOFT 100 and opsz 36 (`public/media/fonts/fraunces-figures-black-soft.woff2`, 2 KB). The file is declared as Fraunces weight 900 for the digits only, so the site still has two typefaces. Each number has a tight white glow of its own. The seconds are smaller and a little dimmer.
- **Their light is in the air.** `public/after-hero-haze.js` ("the countdown's light") draws the figures small, blurred three ways, whenever one changes. It adds that light to the haze and the snow, so the wide glow swells and thins as the haze drifts, and passing flakes catch it.
- **Readable on any haze.** Round the countdown the haze takes less of the lamps' and the room's light, in a pocket with soft edges, so the figures' own white light is what lights it. This matters most on phones, where the countdown arrives while the haze is still rising and bright.
- **Numbers that never shift.** Each figure has a cell of one width, and a number's two figures lean together, so a narrow "1" leaves no gap inside the pair. A change fades across over a quarter second; with reduced motion it simply changes.
  - The page still sends plain numbers, and `public/announcement-countdown.js` builds the cells on its first tick, so the home page's HTML is the same size as before (22,950 bytes, under its 23,000 limit).
- **Reduced motion.** The home page's countdown section was hidden under the hero's still picture for visitors with reduced motion. It is now drawn above it.

## Checks

- `npm run lint`, `npm test` (10/21/12 passing), `git diff --check`.
- Checked the static export in Chrome with the GPU:
  - home and Events at 1440×900, 390×844 and 300×700;
  - with reduced motion;
  - the figures' fade caught mid-change;
  - no console errors and no sideways overflow.
- Redrawing the figures' light costs about 0.1 ms, once a second.
- Switches for judging: `?haze=noclock` (no light from the numbers), `?haze=nopocket` (no pocket), `?haze=clock=2` (twice their light), `?haze=clockmask` (the light's picture laid over the page).
