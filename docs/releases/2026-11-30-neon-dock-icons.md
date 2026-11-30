# Release handoff: neon dock icons (2026-11-30)

Made on local `main`, on top of the unpushed Sets page commit `4b6492d` (see `2026-11-28-first-set.md`). Pushed to `main` by Claude at the client's request, with the Sets page in the same push. Publication is the GitHub Pages workflow on every push to `main`.

## What ships

- **Phone dock icons:** the client found the dock's icons generic, like stock icons. They are redrawn in the style of the rooms' neon signs: thick tubes with round ends and corners, each picture made of a few tubes that stop just short of one another, the way real neon does. A house with an arched door (Home), a calendar (Events), a photograph with a mountain and a sun in place of the tilted Polaroid (Archive), a play button on a screen (Sets), an "i" in a circle (About) and an envelope (Contact). They are a little larger (1.6rem).
- **Unlit and lit:** unlit icons are pale glass tinted faintly with their room's colour. The current page's icon is lit in its room's colour, with a pale core and a wider glow. It flickers on like a neon tube striking when it lights, but not with reduced motion. A page deeper in a section lights its section's icon with a softer glow.
- **Sets page** (from `4b6492d`): see `2026-11-28-first-set.md`.

## Verified locally

- `git diff --check` and `npm test` (41 tests) pass. `eslint` is clean on `app/` and `components/`. A whole-repository `npm run lint` reports errors only from local-only folders under `.claude/`. The homepage export is 12,864 / 14,500 bytes.
- All six lit states were checked side by side at 375 wide on the dev server, and the real dock on Events and Archive. No console errors.
