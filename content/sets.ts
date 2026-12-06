import type { SetRecord } from "./types";

// Recorded sets from our nights, newest first. The first is shown large at the top of /sets.
export const sets: SetRecord[] = [
  {
    slug: "sean-vincent-014",
    artists: "Sean Vincent",
    eventSlug: "frequency-shift-014",
    dateIso: "2026-10-16",
    venue: "GRIDWRKS",
    city: "Ottawa",
    summary: "A dark, gritty tech house set that had the crowd moving all set long, recorded live at Frequency Shift 014.",
    youtubeId: "tj1IedEOPUU",
    durationSeconds: 4448,
    cover: {
      src: "/media/sets/sean-vincent-014-1280.webp",
      small: "/media/sets/sean-vincent-014-640.webp",
    },
  },
  {
    slug: "balla-b2b-evander-014",
    artists: "Balla B2B Evander",
    eventSlug: "frequency-shift-014",
    dateIso: "2026-10-16",
    venue: "GRIDWRKS",
    city: "Ottawa",
    summary: "A full tech house set with groovy rhythms and plenty of energy, recorded live at Frequency Shift 014.",
    youtubeId: "myk33DUc0D4",
    durationSeconds: 4594,
    cover: {
      src: "/media/sets/balla-b2b-evander-014-1280.webp",
      small: "/media/sets/balla-b2b-evander-014-640.webp",
    },
  },
];

export function getSetsForEvent(eventSlug: string) {
  return sets.filter((set) => set.eventSlug === eventSlug);
}

/** 4594 → "1:16:34" */
export function formatSetLength(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** 4594 → "1 hr 16 min", for words read aloud */
export function describeSetLength(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return [h ? `${h} hr` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
}

/** "2026-10-16" → "Oct 16, 2026" */
export function formatSetDate(dateIso: string) {
  const [y, mo, d] = dateIso.split("-").map(Number);
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][mo - 1];
  return `${month} ${d}, ${y}`;
}

export const youtubeWatchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
