"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { primaryNavigation } from "@/content/site";

// The phone's navigation: a dock along the bottom of the screen, in thumb's reach, laid out like the room's wall.
// The pages hang side by side along the wall in this same order (see components/laser-room/travel.ts), so the dock
// is a map of it: a rail with a stop for each page, and the stop you are at lit. Going to another page, the camera
// travels along the wall to it and the light runs along the rail with it; a swipe along the dock goes to the page
// beside this one. A page deeper in a section (a night, an event) lights its section's stop, with a mark to its
// right, the way its bay hangs to the right of the section's own.
//
// Plain links: without the room, or without scripts, it is an ordinary menu that is always there.
//
// Each stop is a familiar picture bent from neon tube, the way the rooms' own signs are (components/laser-room/
// rooms.ts): thick round-ended tubes, each picture made of a few tubes that stop just short of one another, as real
// neon does. A house for home, a calendar for events, a photograph for the archive, a play button on a screen for the
// recorded sets, an "i" for About and an envelope for Contact. Unlit they are pale glass; the page you are at is lit
// in its room's colour. The page's name is there for screen readers.

const ICONS: Record<string, ReactNode> = {
  "/": <path d="M3.5 11.5 12 4.5l8.5 7M6 12.5V18a2 2 0 0 0 2 2h2v-3.5a2 2 0 0 1 4 0V20h2a2 2 0 0 0 2-2v-5.5" />,
  "/events": (
    <>
      <rect x="3.75" y="5.75" width="16.5" height="14.5" rx="3.5" />
      <path d="M8.5 3.5v4M15.5 3.5v4M7.75 10.75h8.5" />
      <circle cx="12" cy="15.5" r="1" />
    </>
  ),
  "/archive": (
    <>
      <rect x="3.25" y="4.75" width="17.5" height="14.5" rx="3" />
      <path d="m6.75 16 3.75-4.25 3 3 1.75-1.75 2 2.25" />
      <circle cx="15.25" cy="8.75" r="0.9" />
    </>
  ),
  "/sets": (
    <>
      <rect x="2.75" y="5" width="18.5" height="14" rx="4" />
      <path d="M10 9.25v5.5l4.75-2.75z" />
    </>
  ),
  "/about": (
    <>
      <circle cx="12" cy="12" r="8.75" />
      <path d="M12 11.25V16" />
      <circle cx="12" cy="7.9" r="0.6" />
    </>
  ),
  "/contact": (
    <>
      <rect x="3" y="5.25" width="18" height="13.5" rx="3" />
      <path d="m6.75 9.25 5.25 3.75 5.25-3.75" />
    </>
  ),
};

const DEPLOYMENT_PREFIX = "/Frequency-Shift";
const STOPS = [{ label: "Home", href: "/" }, ...primaryNavigation] as const;

function normalizePathname(pathname: string) {
  let normalized = pathname || "/";
  if (normalized === DEPLOYMENT_PREFIX) normalized = "/";
  if (normalized.startsWith(`${DEPLOYMENT_PREFIX}/`)) normalized = normalized.slice(DEPLOYMENT_PREFIX.length);
  if (normalized.length > 1) normalized = normalized.replace(/\/+$/, "");
  return normalized || "/";
}

export function SiteDock() {
  const pathname = normalizePathname(usePathname() ?? "/");
  return (
    <nav className="dock" aria-label="Pages">
      <div className="dock__rail">
        {STOPS.map((stop) => {
          const here = stop.href === "/" ? pathname === "/" : pathname === stop.href;
          const deeper = stop.href !== "/" && pathname.startsWith(`${stop.href}/`);
          const className = here || deeper ? `is-active${deeper ? " is-deep" : ""}` : undefined;
          return (
            <Link
              className={className}
              href={stop.href}
              key={stop.href}
              data-stop={stop.href === "/" ? "home" : stop.href.slice(1)}
              aria-current={here ? "page" : deeper ? "location" : undefined}
            >
              <svg className="dock__icon" viewBox="0 0 24 24" aria-hidden="true">
                {ICONS[stop.href]}
              </svg>
              <span className="sr-only">{stop.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
