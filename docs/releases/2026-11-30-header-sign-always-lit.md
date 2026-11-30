# Release handoff: the header's sign always lights (2026-11-30)

Made on local `main` after `7f13211` (neon dock icons).

## What ships

- **Top bar logo:** the client saw the FS mark and wordmark in the top bar sometimes stay dark. The two neon SVGs start nearly invisible and "ignite" through a CSS animation inside the SVG. Browsers run that animation on a timeline shared by every `<img>` of the same address, and can pause it, for example in a tab loaded in the background. When that happens, the logo stays on its dark first frame. This was reproduced locally: a fresh copy of `fs-icon-neon.svg` stayed dark indefinitely in a backgrounded tab.
- **Fix:** `fs-icon-neon.svg` and `frequency-shift-wordmark-neon.svg` gain an empty `<g id="lit"/>` and a `#lit:target` rule that turns their ignite off and rests every tube at full opacity. The header loads them as `…svg#lit` (`components/site-header.tsx`). The strike is played on the two images by the page instead (`header-sign-strike` in `app/globals.css`, under "The header's sign"): if it never runs, they are lit. On the home page's launch it waits for the header to arrive. It does not play with reduced motion. The hero, footer and room signs, which load the same files without `#lit`, are unchanged.

## Verified locally

- `git diff --check`, eslint on `app/` and `components/`, and `npm test` (41) pass. The homepage export is 13,067 / 14,500 bytes, and the export's header uses `#lit`.
- In the same backgrounded tab, the old address stayed dark while the `#lit` copy showed lit. The header was checked at 375 wide and at the computer width on Events, Contact and Home, including during the launch. The strike plays as the header lands and the logo ends at full opacity.
