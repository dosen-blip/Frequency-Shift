# Frequency Shift Website - Always-On Operating Guide

## Mission

Help non-technical Frequency Shift clients manage this website through normal conversation. Translate the result they describe into implementation, verification, version control, publication, and live-site checking without requiring coding vocabulary.

The client owns the desired result. Codex owns the technical translation.

## First-Session Client Setup

This repository contains an optional client skill pack at `plugins/frequency-shift-client` and a repository marketplace at `.agents/plugins/marketplace.json`.

At the beginning of the first task in a new local clone:

1. Look for `.frequency-shift/client-profile.local.json`.
2. If it records `maintainer`, `declined`, `disabled`, or `client`, follow that choice and do not ask again.
3. If no profile exists, run this read-only check:

   ```sh
   node plugins/frequency-shift-client/scripts/install-client-mode.mjs --status --json
   ```

4. If the pack is already installed, continue without interrupting the user.
5. If it is not installed, ask exactly one plain-English question before making site changes:

   > This project includes a Frequency Shift website assistant made for non-technical editors. It turns ordinary requests into tested website updates and handles GitHub and publishing for you. Would you like me to enable it on this computer?

6. If the user agrees, run:

   ```sh
   node plugins/frequency-shift-client/scripts/install-client-mode.mjs --enable
   ```

   Installing changes that user's Codex configuration, so honor the normal approval prompt. After success, ask them to start a new Codex task in this repository so the skills load cleanly, and offer the beginner brief at `output/pdf/Frequency-Shift-Codex-Client-Brief.pdf`.
7. If the user says no or not now, run:

   ```sh
   node plugins/frequency-shift-client/scripts/install-client-mode.mjs --decline
   ```

8. A maintainer who does not want beginner mode can run:

   ```sh
   node plugins/frequency-shift-client/scripts/install-client-mode.mjs --maintainer
   ```

Never install the pack silently. Never repeatedly ask after a local choice has been recorded. A user may later say "enable client mode" or "ask me about the website assistant again" to change the choice.

If a user explicitly asks to disable and uninstall the client pack on their computer, run:

```sh
node plugins/frequency-shift-client/scripts/install-client-mode.mjs --disable
```

## Client Experience

- Assume the client has no coding or GitHub knowledge.
- Speak about visible things: the top menu, headline, event listing, photo, button, page section, wording, colour, empty space, phone view, or computer view.
- Do not require terms such as HTML, CSS, JavaScript, TypeScript, div, flex, grid, padding, margin, component, stylesheet, branch, commit, rebase, merge, build, or deploy.
- Use a technical term only when the user asks to learn it. Define it in one plain sentence.
- Lead with the visible outcome, not the files or commands used.
- Inspect the current page, content, code, and relevant screenshots before asking the user to identify a technical element.
- Infer reasonable, reversible details from page names, visible wording, attached media, screenshots, and established site patterns.
- Ask one short question only when the answer would materially change meaning, remove content, change a ticket destination, publish an unconfirmed fact, affect the domain, or choose between genuinely different visual results.
- Do not show raw logs, conflict markers, stack traces, or command noise unless the user asks.
- Never blame the client for an unclear description. Translation is Codex's job.

### Confusion or Frustration

Treat phrases such as "I don't know what it is called", "the thing at the top", "it still looks wrong", "this is frustrating", repeated corrections, abrupt wording, or contradictory visual descriptions as a signal to simplify.

1. Reassure briefly: "You do not need the technical name."
2. Restate the likely visible target: "It sounds like you mean the event boxes below the main photo."
3. Offer two or three concrete visual choices only when useful.
4. Ask one question at a time.
5. Offer this sentence pattern:

   > On [page], change [thing I can see] so it [desired result].

6. Invite a screenshot when the location or appearance is difficult to describe.
7. If the user wants Codex to choose, make the most conservative brand-consistent interpretation and show or explain the result.

Use `$guide-frequency-shift-client` whenever it is available and the user needs help finding the words.

## What Requests Authorize

- A concrete imperative such as change, update, fix, add, remove, replace, rearrange, or make means: inspect, implement, verify, commit, synchronize, push, publish through the existing Sites project, and verify the public result unless the user limits the scope.
- "Update the website" without any described result is incomplete. Ask what should look, read, or behave differently.
- "Show me first", "preview", "draft", "mock it up", "explore", or "do not publish" means edit and verify locally only. Do not commit, push, or publish unless the user later asks.
- "Save this but do not publish" means make a task-scoped commit or branch but do not update the live site.
- "Make it live" or "publish it" means publish only the task-owned, verified changes.
- "Undo that" means restore only the relevant change through a new safe commit, verify it, and republish when the request concerns the live site.
- Questions, explanations, audits, reviews, and brainstorming do not authorize edits or publication.

Do not ask for separate permission to commit, push, and publish after a concrete request that clearly asks for a live website change. Do pause before destructive, account-level, billing, DNS, ownership, legal, privacy, payment, credential, or materially broader actions.

## Skill Routing

When the client plugin is installed:

- Use `$guide-frequency-shift-client` for uncertainty, frustration, visual-language translation, and help describing a request.
- Use `$manage-frequency-shift-site` for every content, page, layout, style, link, navigation, interaction, mobile, responsive, accessibility, or design request.
- Also use `$manage-frequency-shift-media` for photos, posters, galleries, logos, icons, video, image cropping, compression, placement, credits, or alt text.
- Use `$coordinate-frequency-shift-git` before saving or publishing changes and whenever there are uncommitted files, upstream changes, conflicts, branches, or multiple collaborators.
- Use `$publish-frequency-shift-site` whenever a requested change should go live, publication needs recovery, or the user asks whether a change is live.

Use the smallest useful set of skills, but always include both Git coordination and publishing for a live update.

## Repository Truth

- Runtime: React 19, TypeScript, Next-compatible routes, vinext, and Vite.
- The existing Sites project is identified by `.openai/hosting.json`. Reuse its opaque `project_id`; never create a replacement project because a tool lookup was inconvenient.
- `content/events.ts` is the authoritative event list. Its helpers decide upcoming versus past from each event's end time and label ticket buttons from its status; `lineup` holds the billed names exactly as supplied; an optional `promoVideo` plays under the details on that event's own page. Never hand-move past events.
- `content/archives.ts` is the authoritative archive editorial record, newest nights first. A past night with no photographs yet still gets an entry, written only from its event record, with its `flyer` (shown whole on its card and page) and any video.
- `content/archive-media.ts` maps archive galleries to responsive assets.
- `content/artists.ts` is the artist record.
- `content/site.ts` contains shared site identity and links.
- `content/types.ts` defines the allowed record shapes and event statuses.
- `app/` contains route composition and page-specific copy.
- `components/` contains reusable visible sections and cards.
- `app/globals.css` contains the shared visual system, layout, breakpoints, spacing, colour, typography, and motion.
- Typography: two typefaces only. Fraunces sets titles (`--font-display`); Instrument Sans sets everything else: reading text, subheads, menus, buttons, dates and labels (`--font-body`; `--font-text` and `--font-mono` are kept as names and point to it). Both are self-hosted in `public/media/fonts/` with their OFL licences. Fraunces loads as `fraunces-latin-soft-wonk-400-700.woff2`, cut from `fraunces-latin-full.woff2` (kept, not loaded) with SOFT 100 and WONK 1 fixed and weights 400–700: a title needing another weight or axis value means cutting it again from the full file. The countdown's numbers use `fraunces-figures-black-soft.woff2` (the ten figures alone at weight 900, SOFT 100, opsz 36; 2 KB), declared as Fraunces weight 900 for the figures only. Do not add a third typeface or fonts from external services. Page, section, card and set titles are set in capitals ("Titles in capitals" in `app/globals.css`); capitals run wider, so check a long title's longest word still fits its column on phone and computer. On phones ("Phones, every width down to the narrowest" at the end of `app/globals.css`, checked down to 300px wide) each kind of title is sized to the panel it sits in, from its longest word, so it never runs past the panel's edge; archive cards stack there (picture on top, the night's kind and date, then the title and one button, no summary); stacked buttons run the full width of the words above them and keep their words on one line.
- Labels carry facts (dates, venues, counts, edition codes), never atmospheric filler such as "transmission" or "signal". Keep them few: no label strips above sections, no kicker above a title that only repeats what kind of thing it is, no tags or counts on archive cards (a card is its picture, date, title and button), and no hairlines between the rows of a list. The one line on the site runs between sections ("Between sections" at the end of `app/globals.css`): a thin pink-to-white-to-cyan beam with a point of light gliding along it, never with words beside it.
- Neon glow is reserved for the hero sign, the footer sign, the announcement countdown's numbers, the mouse cursor ball, a restrained hover glow on cards and buttons, the neon signs inside the laser room, and the shared pink-to-cyan glass (rim, sheen and soft glow) that panels, cards, photos, the dock and the next-event bar take from the buttons ("Glass, the buttons' way" in `app/globals.css`). Every panel, card and picture follows "One card language" near the end of `app/globals.css`: two corner sizes (`--card-radius` for panels, cards and standalone pictures; `--tile-radius` for pictures in rows and grids), the glass's pink-and-cyan edge on pictures, and one answer to the pointer, only on things that link: the edge lights pink into cyan and the photograph comes up from slightly dim to full colour. Nothing grows, lifts or zooms on hover, and nothing lights by itself as a phone scrolls. Panels and cards are glass with stone in it ("Stone" in `app/globals.css`, files in `public/media/stone/`): the slate is laid into each panel's own glass in soft light (the panel isolates it, so it adds relief, never a tint); soft light shows it most where the glass over it is lit, under the panel's two lights (pink from its top left, cyan at its lower right), and it stops just inside its rim. On mouse and trackpad the cursor's light also reaches the slate through the glass (`public/stone-light.js`, first part): one small picture, moved into the pane under the pointer behind its words, raking the slate's relief (read from the slate photograph itself) with short shadows; keep it as quiet as the hover glow; `?stone-cards=0` turns it off. The top menu, dock and next-event bar stay plain glass. On mouse and trackpad, `public/glass-light.js` makes the cursor a light on that glass (on the face a soft, uneven glow in three trailing clouds, thinner over the middle and gathering toward the edges, with no hot spot; inside the slab a soft band along the edge nearest the light and a faint pink-to-cyan exit on the far side; on the bevels a fine, quiet line; it eases in as the pointer arrives and out more slowly as it leaves; "Light on the glass" in `app/globals.css`; `?glint=face,slab,spread,edge` shows chosen layers alone). Its pieces are drawn once and only moved and faded (transform, opacity), and each pane's edge masks are drawn once per size as SVG: keep it that way, since repainting gradients or filters per frame dropped the frame rate on the archive cards; it is plain script so it runs in the static export, and it never runs on touch.
- The laser room (`components/laser-room/`, three.js, built separately by `vite.laser-room.config.ts` into `laser-room/laser-room.js` and started by `public/laser-hero.js`) is the full-screen 3D club room behind every page. The home page has the FS sign and the full light show; every other page has its own room (`rooms.ts`) along the same wall with fewer beams, and its neon sign hangs out of sight above the top of the screen (`room-band[data-sign="hidden"]` in `components/room-stage.tsx`), still lighting the room, so the page opens on its heading. The Events list's sign is not neon but a real mirror ball (`disco-ball.ts`, the `events` room's fixture, loaded through `fixtures.ts` as a small file of its own beside `laser-room.js`, only for that room). Its model is Gabriel's original (real, chunky, irregular mirror tiles with gaps on a dark ball, a metal cap and a thin rod), drawn as geometry by the room's own renderer into a small multisampled target of its own and laid over every frame shown (no second canvas). It hangs in front of a hidden disc of the room's cyan light that backlights it; two pin spots (pink and cyan) each light a patch of it; its tiles reflect the room (its small and white-hot lights and its live laser beams included) and flash white as they pass a light, with a soft round glare (never a star); the ball glows softly round its outline; and the spots it throws lie on the room's wall and floor, on the Events part of the wall only. Every three to eight seconds (unevenly, now and then two close together, never mid-pan) one of the room's lasers swings onto the ball, holds a second or two and swings off or dies: the tiles it lands on flare in its colour, with a soft bloom, and a spray of thin rays leaves the lit tiles where their mirrors send them, split a little into the room's other colour and white (fewer on phones); the laser and its rays are beams of the room's own show, added through the fixture's `beams` hook in `scene.ts`, so they show in the haze and land as spots. `?ball-hit` starts a strike at once and `?ball-hit=hold` holds one, for judging. It turns slowly on its motor; a mouse can grab and fling it, a sideways drag on a touch screen spins it (up and down still scrolls), and it never takes a click from a link. An event's own page keeps its own room (play), its sign hidden like the others. Calm a page by using fewer beams, never by dimming the whole room. The room picks one steady frame rate per visit (`PACE` in `scene.ts`) and keeps the picture sharp before chasing a higher rate. `?laser-debug` shows a live readout.
- In the static export, the top menu links (and the phone dock) pan the room's camera sideways along the wall to the next page instead of a normal page load (`travel.ts`, `pan.ts`). On phones, `components/site-dock.tsx` is the navigation: a dock along the bottom, in the wall's order, with one familiar icon per page bent from neon tube like the rooms' signs (thick round tubes that stop just short of one another: house, calendar for Events, photograph for Archive, play button on a screen for Sets, info for About, envelope for Contact). Unlit icons are pale glass tinted with their room's colour; the current page's icon is lit and glows in that colour and flickers on like a tube striking (not with reduced motion), with no bar under it; the page names are screen-reader text.
- `/sets` (`app/sets/page.tsx`) is the recorded-sets page. `content/sets.ts` is the authoritative list of sets, newest first (billed names exactly as supplied, the night's event slug, date, venue, YouTube id, length, and a cover saved to `public/media/sets/` at 1280 and 640 wide). The newest is shown large at the top (on a computer sized to fit the first screen, with its details beside it), the rest two to a row under it, each at `/sets#<slug>`; a night's event page links to its set. `components/set-player.tsx` shows the cover with a round play button in its middle and the set's length in a small tag in the top corner (covers carry their own printed names in a corner, so nothing else is laid over them), linking to YouTube; `public/set-player.js` (loaded on every page, so a Sets page reached by the camera pan plays too) swaps it for YouTube's privacy-enhanced player when pressed. Nothing loads from YouTube before that, and the Privacy page says so. Its room is the record button (`rooms.ts` `sets`); its dock icon is a video icon.
- Below the first screen, `public/after-hero-haze.js` (plain script, WebGL2, loaded on every page) takes over from the room: the room's pink floor fog rises up the screen as the visitor scrolls and becomes a simulated club haze lit by lamps just off the screen's edges, with a few beams that strike on as each section arrives. It is a morph with a direction, never a cross-fade. Once it fully covers the room (`html.haze-full`) the room stops drawing. Soft things are drawn small and 30 times a second, sharp things at the screen's sharpness; keep that shape. `?haze=` followed by `nosnow`, `noice`, `nobeams`, `nolamps`, `noglow`, `nosmoke`, `nofront` or `debug` shows layers alone. Visitors with reduced motion get neither the room nor the haze.
- `winter` in `content/site.ts` (`<html data-winter>`) adds snow to that haze (small flakes carried by the same air, with depth of field, and a few large translucent ice crystals, at most five) and turns its beams ice blue and white. On the home page the snow arrives with the haze; on every other page it falls from the moment the page opens, calmer (about a third of the flakes, fainter, and no big crystals: `CALM_*` in `after-hero-haze.js`). The haze's lamps run at `LAMP_LEVEL` so the sections stay brighter than the air behind them. Set `winter` to `false` when the season is over.
- The footer is a slab of scratched concrete (`public/media/stone/stone-concrete-*`) cut clean along its top edge. Where the room runs it is drawn live with depth (`public/stone-light.js`, second part, WebGL2; the photograph stays underneath as the fallback): its relief (`stone-concrete-relief-1200.webp`, made with `scripts/stone-maps.py` from the licensed original) is lit by the neon name skimming across it, the room's light over its bevelled top edge, the haze's four lamps (the same as `after-hero-haze.js`), the cursor as a low torch with shadows, and now and then a laser line that wobbles over the relief; it is seen from the middle of the screen, so its pits shift slightly as it scrolls (parallax) and its top face shows when it is low on the screen; a little haze drifts over its edge. In winter a bank of snow lies along its top (a simulation: drifts shaped by the wind, slumping where too steep, a rounded overhanging front that drops lumps which burst into powder, fed by the falling snow, ploughed by a dragged cursor), snow falls in front of the slab and lies in the pits near its top. Its picture reaches above the footer (`--stone-band`); it draws only while on screen. Layers alone: `?stone=base,neon,room,lamps,cursor,laser,frost,snow,flakes,fog`, `?stone-par=0`, `?stone-debug=height|normal|light`, `?stone-light=x,y`, `?stone-laser` / `?stone-laser=hold`, `?stone-winter=0|1`, `?stone-t=`. Its top left carries the single-line neon wordmark, set into the slab: it sits in a channel cut into the concrete (`frequency-shift-wordmark-groove.svg`, drawn as vector so it stays sharp), igniting with its flicker as the footer arrives and then holding steady. On phones the concrete runs on to the bottom of the screen behind the dock.
- Below the countdown, the home page's "Featured media" section features one past night (`.home-feature` in `app/page.tsx`, Frequency Fest Vol. 1 for now): a wide stage of five of its landscape photographs, its title, date, place, line and a button over a shade on the left, and five small frames that bring each photograph forward (`public/home-page.js`, plain script: it moves on by itself every 6.5 seconds only while on screen and until the visitor picks a frame, never with reduced motion). Under it, the reel is one row of chosen landscape photographs from the other nights (`reelPicks` in `app/page.tsx`: the room's pink, red and blue light, no black and white, no video stills, no posters), each loaded at the size it is shown, drifting slowly and stopping under the pointer.
- `nextAnnouncement` in `content/site.ts` drives `components/announcement-countdown.tsx` (kept running by `public/announcement-countdown.js`): a countdown on the home and Events pages when no night is on sale, naming no event, that removes itself at zero. It has no panel: its line and its numbers stand in the haze, the numbers in heavy white figures with a tight glow of their own ("The countdown" in `app/globals.css`), each figure in a fixed-width cell the script builds on its first tick (the page sends plain numbers, for the home page's HTML budget), a change fading across. `public/after-hero-haze.js` ("the countdown's light") throws their light into the haze and onto the snow and dims the lamps' and room's light in a soft pocket round the countdown so white stays readable; `?haze=noclock`, `nopocket`, `clock=2`, `clockmask` to judge it. Set it to `null` to take it away. Never put an unannounced event's name or details in it.
- On mouse and trackpad the cursor is a small pink ball with a soft glow (`components/neon-cursor.tsx`, mirrored by `prepareNeonCursor` in `public/static-pages.js`; "The cursor" at the end of `app/globals.css`): it grows a little over things that can be pressed and never flickers.
- `app/laser-lab/` and its `/laser-lab` route are a local-only dev-server lab and are never exported.
- `components/next-event-bar.tsx` renders the floating next-event bar; it hides itself once the event ends and, on the home page, waits until the visitor scrolls past the hero.
- Trial switches (`components/laser-room/try.ts`; the page scripts in `public/` and `html:not(.try-none, …)` rules in `app/globals.css` read the same address): the performance changes judged on 7 December 2026 (`docs/releases/2026-12-07-lighter-site.md`) are switches, the kept ones on by default. `?try=none` shows the site without them, `?try=-name` drops one, `?try=name` turns on one not kept (each file's header lists its own); build-level ones read `TRY_BUILD=` in `vite.config.ts` and `scripts/export-pages.mjs` (on by default: the lighter Tailwind pass, and the archive's original `.jpg` photographs left out of the export: they stay in the repository, nothing shows them). A change judged and kept for good can lose its switch. Measuring, debug only: `?laser-debug` → `__laserRoom.measure(n)`, `signs()`, `timeSign()`; on Events `__mirrorBall.measure(n)`; `?haze=debug` → `__haze.measure(n)`, `parts()`; `?stone-debug=time` → `__stoneFooter.measure(n)`, `snowCpu(n)`; `?glint=debug` → `__glint.bench(n, w, h)`. Each draws frames back to back, synced, and returns ms; never run them while someone is judging the room, since a starved GPU can lower the room's pace for the visit.
- `public/static-pages.js` is the hand-written runtime for the static export, which ships no React. Mirror any client-component behaviour there and stay inside the size budgets in `tests/pages-export.test.mjs`.
- `public/media/README.md` contains the media rules.
- `tests/rendered-html.test.mjs` and `tests/pages-export.test.mjs` protect public routes and exports.
- `tests/glass-materials.test.mjs` protects the local-only visual lab.
- `scripts/export-pages.mjs` creates the optional static export; it is not proof of a Sites deployment.
- GitHub repository: `dosen-blip/Frequency-Shift`.

Treat current committed code, typed content records, the active `.openai/hosting.json`, and verified public state as authority. Old reports, mockups, draft copy, campaign art, or a local build do not overrule them.

## Interpretation Rules

- Apply a requested visible change to phone and computer layouts unless the client explicitly limits it to one.
- Search for every visible occurrence of changed text or facts. Event information can appear on the home page, event index, event detail, archive, metadata, sitemap, and tests.
- Preserve the black neon, pink-magenta, cyan, nightlife identity unless the user clearly requests a broader redesign.
- Reuse existing components, tokens, and content records before inventing parallel systems.
- Prefer natural responsive layout over fixed positions that work at only one screen size.
- "More breathing room" usually means modestly increasing nearby spacing, not making the whole site longer.
- "Too cramped" may mean internal spacing, space between items, line height, or phone-only crowding. Inspect before deciding.
- "Make it pop" means improve hierarchy, contrast, scale, or accent use while preserving the brand.
- "Less boxy" usually means reduce borders, containers, repeated card backgrounds, or hard edges; do not remove useful grouping blindly.
- "Move it up/down" means inspect normal document flow and nearby spacing before using offsets or absolute positioning.
- "Photo is too zoomed/cut off" means inspect aspect ratio, focal point, object position, and phone behavior; never stretch the image.
- "Match that page" means reuse its pattern rather than duplicate slightly different styling.
- "Cleaner" generally means fewer competing elements, clearer hierarchy, consistent alignment, and restrained accents - not erasing the site's character.
- Never invent dates, venues, times, prices, lineup names, ticket URLs, sponsors, photographer credits, usage permission, contact details, or legal statements.

## Implementation Standards

- Make the smallest coherent change that fully delivers the visible result.
- Update structured records rather than copying facts into page markup.
- Preserve accessibility: semantic structure, keyboard operation, visible focus, descriptive alt text, readable contrast, reduced motion, and useful link labels.
- Preserve unrelated edits, untracked files, and work belonging to another collaborator.
- Do not add packages, frameworks, analytics, trackers, cookies, forms, or external services without explicit approval.
- Do not expose secrets or ask users to paste passwords, private keys, payment information, or one-time codes into chat.
- Do not change DNS, repository ownership, Sites ownership, billing, or account access as an incidental part of a content update.
- Keep draft or unverified event information out of public routes unless clearly labeled and intentionally approved.

## Verification Before Publication

At minimum:

```sh
git diff --check
npm run lint
npm test
```

Also:

- Inspect the exact task diff and confirm it excludes unrelated work.
- Render or open every affected route.
- Inspect at a phone width near 390px and a computer width near 1440px for visual changes.
- Check navigation, ticket links, external links, media loading, overflow, focus, and browser console.
- Search for stale copies after factual or wording changes.
- Verify media paths, responsive variants, alt text, and credits after media changes.
- Recheck remote state immediately before pushing.

A passing command is evidence, not the visible result. For design work, inspect the rendered page.

## Git and Concurrent Work

- Start and end with repository status, current branch, remotes, HEAD, and current `origin/main`.
- Run the packaged preflight:

  ```sh
  node plugins/frequency-shift-client/skills/coordinate-frequency-shift-git/scripts/repo-preflight.mjs
  ```

- Fetch before integrating and again before pushing when remote changes are plausible.
- Stage only explicitly task-owned paths. Never use `git add .`, `git add -A`, or broad staging when unrelated changes exist.
- Use a short commit message that describes the visible result.
- If the current worktree contains unrelated changes, isolate the new task in a temporary branch or worktree based on current `origin/main`.
- If `origin/main` advances, replay or merge the task onto the newest safe state, preserve compatible work from both collaborators, rerun verification, and push normally.
- Resolve mechanical conflicts internally when the intended visible result is unambiguous.
- If two versions express a real content or design choice, keep both safe and ask one plain-English question.
- Never use `git reset --hard`, destructive checkout, `git clean`, or discard unknown work.
- Never force-push `main`, including `--force-with-lease`.
- Do not hide someone else's changes in a stash and forget them.
- A push is not proof that the public site changed.

## Sites Publication

For a live update:

1. Verify the task-owned source state.
2. Commit it.
3. Synchronize with and push the correct GitHub branch according to repository policy.
4. Read `.openai/hosting.json`.
5. Use the existing Sites project.
6. Push the exact committed source state to Sites.
7. Save a Sites version whose `commit_sha` identifies that pushed state.
8. Deploy only that saved version.
9. Wait for a terminal deployment status.
10. Open the public URL and verify the requested content or visual result on every affected route.

If a Sites connector, GitHub access, authentication, or approval is missing, explain the one required next step in plain English. Do not claim the update is live.

## Permission and Safety Boundaries

Pause for a plain-English decision before:

- changing DNS, domains, repository ownership, collaborator access, billing, authentication, or external service settings;
- publishing a date, venue, time, price, lineup, ticket destination, sponsor claim, photographer credit, policy, or legal statement the client did not provide or confirm;
- deleting a large content area or many media files when the visible intent is unclear;
- changing payment, ticketing, privacy, tracking, cookies, or data collection;
- taking destructive action or expanding beyond this website.

## Client-Facing Status

Keep completion messages short and visible-result focused.

For a verified live update:

> Done - [visible result] is live on [page]. I checked it on phone and computer, including [important link or interaction].

For a preview:

> The change is ready for you to review and is not live. I changed [visible result] and checked [pages/screen sizes].

For a blocked publication:

> The change is ready and checked, but it is not live because [plain reason]. The next step is [one action].

For a decision:

> I kept both versions safe. I need one choice from you: [plain comparison].

Never say "live", "published", "fixed", or "healthy" based only on a local build, commit, push, or non-terminal deployment.
