# 2026-12-07 — A lighter site with the same look

Built from an external performance audit (`optimization-handoff-report.md`, of 7e50b84). Every change was first tried behind a switch and judged in before/after views (kept locally in `.claude/audits/2026-12-07/perf-try/`). This release keeps the ones that cost nothing visible or almost nothing. Built on the live site (7e50b84).

## What changed for visitors

- **Less to download.** The room's code is 875 → 686 KB: the mirror ball is handed only the parts of three.js it uses. Titles use a Fraunces cut to the settings every title uses: 121 → 57 KB on every page. The computer's floor texture is 826 → 268 KB on a first visit. The neon icon is 34.8 → 29.1 KB, and the stylesheet is about 2 KB smaller (Tailwind kept only for its colour fallbacks for older browsers). The link-preview image is smaller, with the same pixels.
- **Far less memory for the room.** The neon signs are sized to how they show, kept in one channel, and built small where they hang out of sight. The canvases behind them are let go once uploaded. Everything the room holds on the home page went from ~265 MB of graphics memory plus ~192 MB of RAM to under 10 MB. The camera pan's frame targets share one depth buffer.
- **Less work every frame:**
  - The laser pass no longer works every near-camera beam across the whole screen: −59% on Home, −77% on About (`ball-near`).
  - The mirror ball looks up its hot lights in its near table (about 5 reads instead of 96) and skips hidden tiles.
  - The room's lighting skips unpowered lights.
  - The smoke's self-shade is cheaper.
  - The last pass reads less when it turns a finished frame.
  - The footer's concrete has its tilt and the neon's glow baked once, half the parallax steps, a fog pass cut to its band, and a 60 fps cap on 120 Hz screens. Its snow simulation is about a quarter of the work: the bank settles 20 times a second while idle.
  - The haze skips its invisible passes at the top of inner pages, stops asking for frames when nothing can move, and doesn't draw behind the opaque footer.
  - The divider lines' moving light no longer repaints the page: −98% repaints.
- **Bugs fixed:**
  - After panning between pages the haze kept the last page's mode, so inner pages lost their snow at the top.
  - Hovering a panel on About turned its first paragraph grey.
  - The card slate light kept redrawing while the pointer rested.
  - The countdown rewrote the page every second, waking three other scripts.
  - A pan back to Home leaked a listener.
- **Barely different, judged acceptable:**
  - The home panels have no background blur any more. They are 76–86% opaque, so the room shows a hair sharper through them.
  - The wall concrete inside the FS ring is a touch softer on computers.
  - A few diagonal letter returns on the sign are solid instead of finely striped.
  - Snow and haze start in different places on load.

## Switches (still in the code)

Each kept change is a trial switch that is on by default (`components/laser-room/try.ts` explains):

- `?try=none` shows the site as it was before them.
- `?try=-name` turns one off.
- `?try=name` turns on one of the trials not kept, so it can still be judged live. The trials not kept:
  - `room-bloom`, `room-rt`, `room-pixels`, `room-fence`
  - `footer-aa`, `footer-fps30`, `footer-phone-dpr1`
  - `ball-edges`, `ball-rays`
  - `haze-travel`, `haze-ice`, `haze-sim`, `haze-air`
  - `page-grainflat`, `page-flyerfill`, `page-feature`
  - the build-level `assets-minify`, `assets-version` and `assets-tailwind` (`TRY_BUILD=`).

Each file's header lists its own. The archive's original `.jpg` photographs stay in the repository but are left out of the export (`assets-nojpg`).

## Checks

- `git diff --check`, `npm run lint`, `npm test` (10/21/12 passing).
- Headless Chrome with the GPU at 1440×900 @2x and 390×844 @3x: home, Events (mirror ball, strike held), Archive, About, the footer, a camera pan, reduced motion; no console errors.
- Before/after captures and pixel differences for every switch.
- Timings were taken while seven helpers shared the GPU, so they are indicative. A quiet-machine timing run was stopped unfinished. Real phones and Safari were not measured.

## Found, not changed

- The glass light's "random" patches sit in the same place on every card.
- The footer can rarely stay a photograph after a fast scroll (its visibility observer reads the oldest entry).
- The sign's letters only ever show their side walls on their right and top.
