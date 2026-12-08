// Trial switches. The changes judged on 7 December 2026 (before/after views in .claude/audits/2026-12-07/perf-try/)
// are kept as switches: the ones chosen are on by default (ON below, and the same lists in the page scripts in
// public/ and the html:not(.try-none, …) rules in app/globals.css), the rest are off and can still be tried.
//   ?try=name,name   turns trials on (?try=all: every one, the dropped ones included)
//   ?try=-name       turns one of the defaults off
//   ?try=none        turns every default off: the site as it was before them, to compare
// CSS reads html.try-<name> (public/static-pages.js sets it for each word in ?try=).
const list: string[] =
  typeof location === "undefined" ? [] : (new URLSearchParams(location.search).get("try") || "").split(",").filter(Boolean);

/** the trials on by default (the room, its signs and the mirror ball) */
const ON = [
  "room-exact", "room-depth", "room-rt-side", "room-smoke-shadow", "room-grade",
  "ball-near", "ball-reach", "ball-exact", "ball-core", "ball-hot", "ball-tiles",
  "sign-cap", "sign-r8", "sign-hidden", "sign-mesh", "sign-free", "sign-warm",
  "page-wordmark",
];

/** whether the trial `name` is on for this visit */
export function tried(name: string): boolean {
  if (list.includes(name) || list.includes("all")) return true;
  return ON.includes(name) && !list.includes("none") && !list.includes("-" + name);
}
