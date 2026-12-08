# Media pipeline

Place approved source media outside the public route, then export web-ready assets here.

- Use AVIF or WebP for photographs, SVG for simple marks, and MP4/WebM for intentional motion.
- Store at least two responsive widths for editorial images (roughly 960px and 1920px).
- Keep meaningful alt text in the content record, not in the filename.
- Do not publish an entire full-resolution event gallery. Curate the edit and lazy-load below the fold.
- Record photographer credit and usage approval before adding an archive gallery entry.
- Recorded sets live on YouTube; `sets/` holds each set's cover (the video's own thumbnail) as `<slug>-1280.webp` and `<slug>-640.webp`, so nothing loads from YouTube until play is pressed.
- Event promo films live in `events/` as `<event>-promo-1080p.mp4` with a full-size `-poster.webp`, load only on play, and keep a source note in `docs/media/`.

## Current Figma exports

The `figma/` directory contains the first approved working set from frame `6:2`:
the FS mark, hero crowd image, one draft-safe event cover, event moments, and small
utility icons. Photography is stored as metadata-free WebP at display-appropriate
dimensions. The Figma file remains the source for original-resolution exports and
the unused dated poster concepts.

## Fonts

`fonts/` holds the site's self-hosted typefaces, each with its SIL Open Font License text:

- `fraunces-latin-soft-wonk-400-700.woff2` — Fraunces for headlines, the one the site loads: optical size and weight 400–700 kept, SOFT 100 and WONK 1 fixed (as every title sets them). Cut from the file below with fontTools' instancer.
- `fraunces-latin-full.woff2` — Fraunces variable (weight, optical size, SOFT, WONK), not loaded: kept as the source to cut the one above from again.
- `instrument-sans-latin-wght.woff2` — Instrument Sans variable weight for everything that is not a title: reading text, subheads, controls, dates and labels.

Two typefaces only; do not add a third.

## Stone

`stone/` holds the stone the glass panels, cards and footer are made of, from licensed Adobe Stock originals (kept outside the repository): `stone-slate-1000.webp` and `stone-slate-700.webp` (slate, evened out and centred on mid grey, for soft-light relief in panels and cards; the smaller on phones) and `stone-concrete-1800.webp` and `stone-concrete-1200.webp` (scratched concrete, evened out, for the footer slab). Each has had the photograph's own light falloff removed, so the site's light is the only light on it. `stone-concrete-relief-1200.webp` is the concrete's depth (grey: pale stands proud, dark is pits and scratches), lined up with the concrete's colour, for the footer drawn live (`public/stone-light.js`); remake it with `python3 scripts/stone-maps.py <original> <outdir> stone-concrete 3600 1200 concrete 0` (numpy and Pillow).

All files are the Latin subset from Fontsource. Keep the matching `OFL-*.txt` file next to any font you add, and do not load fonts from third-party services at runtime.
