export const siteConfig = {
  name: "Frequency Shift",
  location: "Ottawa, Canada",
  description:
    "For the love of house: raw underground energy, self-expression, and community on Ottawa dancefloors.",
  canonicalBase:
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://dosen-blip.github.io/Frequency-Shift",
  email: "events@frequencyshift.ca",
  instagram: {
    handle: "@frequency___shift",
    href: "https://www.instagram.com/frequency___shift/",
  },
};

export const primaryNavigation = [
  { label: "Events", href: "/events" },
  { label: "Archive", href: "/archive" },
  { label: "Sets", href: "/sets" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
] as const;

export const footerNavigation = [
  ...primaryNavigation,
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
] as const;

// The next announcement: a countdown on the home and Events pages, with no event name or details, until the moment
// passes. After it, the pages' plain empty lines come back on their own (public/announcement-countdown.js), so
// nothing stale is left at zero. Midnight on Christmas Day, Ottawa time. Set to null to take the countdown away.
// `teaser` is the photo shown beside it on the home page, saved in public/media/events/ at 956 and 480 wide.
export const nextAnnouncement: {
  at: string;
  dateLabel: string;
  heading: string;
  teaser?: { src: string; small: string; alt: string };
} | null = {
  at: "2026-12-25T00:00:00-05:00",
  dateLabel: "Dec 25",
  heading: "Something cold is coming.",
  teaser: {
    src: "/media/events/announcement-teaser-956.webp",
    small: "/media/events/announcement-teaser-480.webp",
    alt: "A first look: a bright yellow timber frame against an old red-brick building.",
  },
};

// Winter on the site: snow drifting through the smoke below the hero, and the lasers there in ice blue and white
// (public/after-hero-haze.js). Set to false when the season is over.
export const winter = true;
