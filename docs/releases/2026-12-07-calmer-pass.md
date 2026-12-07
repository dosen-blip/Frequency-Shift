# 2026-12-07 — Calmer, more consistent site

Built on top of Gabriel's live version (934e40c) after an audit found the site noisy and inconsistent.

## What changed

- **Stone, used with care.** Panels and cards carry a slate texture blended into their glass. It fades under the light and stops short of the edge. The footer is a scratched-concrete slab with a sharp top edge. The files are in `public/media/stone/`, made from licensed Adobe Stock originals.
- **Two typefaces.** Fraunces is used for titles and Instrument Sans for everything else. DM Mono has been removed.
- **Fewer little labels.** These are gone:
  - the section label strips;
  - the small words above titles;
  - archive card tags and counts;
  - the countdown and contact labels;
  - the lines between list rows.

  One thin, glowing line with a slowly moving point of light now separates sections.
- **One card language.** Panels, cards and photos share the same corners and edges. Only things that link react on hover, with a soft pink-into-cyan edge and the photo brightening to full colour. Nothing zooms or lifts.
- **Home page:**
  - A "Featured media" section shows Frequency Fest Vol. 1 on a wide photo stage, with five small frames that switch the photo.
  - The photo reel is one row of hand-picked, sharp landscape photos, with no posters.
  - The page no longer pulls the scroll down to the countdown.
- **Calmer motion.** The film grain is still and fainter, and the footer sign no longer buzzes. The haze is a step darker. There are at most five large snow crystals on the home page and none on other pages.
- **Cursor.** On mouse and trackpad the pointer is a small pink ball with a soft glow.
- **Fixes:**
  - posters no longer overlap the date on archive cards at tablet widths;
  - the keyboard outline is visible on reel links;
  - long photo credits no longer run out of their panel.
- **Spacing.** There is a little less space between sections everywhere.

## Checks

- `npm run lint`, `npm test` (10/21/12 passing), `git diff --check`.
- Checked on the static export from 320 to 1920 wide: no overflow, no console errors.
- The featured stage works by click, hover and keyboard, and stays still with reduced motion.
- The home page HTML limit was raised from 21,000 to 23,000 bytes for the featured stage's sharp image sizes.
