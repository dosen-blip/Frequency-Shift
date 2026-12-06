# Release handoff: mirror ball, winter haze and Gabriel's practice site (2026-12-06)

Made on `gabriel/quieter-background-2026-12-05`, which is Gabriel's `design/quieter-background` (`8b3b0e1`, on top of `f886f19`) plus one commit of the work below. Pushed to `main` by Claude at the owner's request ("push this live and make it the main working copy and branch"). Publication is the GitHub Pages workflow on every push to `main`.

## What ships

From Gabriel's commit (`8b3b0e1`):

- **Sets:** Sean Vincent's set from Frequency Shift 014 is first; Balla B2B Evander moves under it.
- **Countdown:** on the home and Events pages, "Something cold is coming." counts down to midnight on 25 December, Ottawa time, naming no event, and removes itself at zero.
- **Home:** a Frequency Fest highlight in five photographs and a reel of photographs from the other nights.
- **Reading text:** paragraphs are set in Fraunces. The neon cursor dot is off.
- **Winter:** `winter` in `content/site.ts` is on.

Built on top of it on the night of 5 to 6 December:

- **Events sign: a mirror ball.** Gabriel's ball model (chunky tilted mirror tiles, cap and rod) is drawn inside the laser room by the room's own renderer, so it moves with the wall and with the camera pan. Two pin spots light it, its tiles reflect the room, it throws moving pink and cyan spots on the wall and floor, and it can be grabbed and flung (a sideways drag on phones). Every 3 to 8 seconds, unevenly, one of the room's lasers lands on it and scatters into thin rays. It is its own small file, loaded only for Events.
- **Below the hero:** the room's pink fog rises and swallows the room as the page scrolls (it was a cross-fade), becoming a simulated haze lit by lamps off the screen's edges. Snow rides the same air with depth of field; the large flakes are translucent ice crystals.
- **Cursor light on glass:** no hot spot; a soft uneven glow that trails the pointer and eases in and out.
- **Top bar:** it no longer takes the concrete texture when the page scrolls.
- **Removed:** the 3D television on Sets, the other Events sign candidates, and the practice site's wall-sign picker with its Archive and About candidates (those pages keep their signs; the candidates remain in `8b3b0e1` if wanted later).

## Verified locally

- `git diff --check`, `npm run lint` and `npm test` (43 tests: 10, 21, 12) pass. `npx tsc --noEmit` reports only the two long-standing errors in `worker/index.ts`.
- Home, Events, Sets and Archive were looked at together at 1440x900 and at a 390x844 phone size on the dev server; the ball, its laser strikes and the page-to-page pan were also checked on the static export.
- Frame cost was measured in headless Chrome on this Mac only: the haze about 0.6 ms a frame at 1440x900 (2x) and under 0.3 ms at phone size; the ball about 0.6 ms at rest; a laser strike adds about 2 to 2.5 ms to a room frame on desktop. The room held its steady pace with no late frames.

## Not verified

- Real phones and Safari. A graphics chip about half as fast as this Mac's may see the room lower its sharpness during a laser strike; the fix would be fewer rays there.
- Visitors with reduced motion see neither the room, the haze nor the ball, as before.
