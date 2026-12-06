export const eventStatuses = [
  "announced",
  "tickets-live",
  "limited",
  "sold-out",
  "event-day",
  "archived",
] as const;

export type EventStatus = (typeof eventStatuses)[number];

export const eventStatusLabels: Record<EventStatus, string> = {
  announced: "Announced",
  "tickets-live": "Tickets live",
  limited: "Limited tickets",
  "sold-out": "Sold out",
  "event-day": "Tonight",
  archived: "Archived",
};

export type VideoClip = {
  src: string;
  poster: string;
  title: string;
  width: number;
  height: number;
};

export type EventRecord = {
  slug: string;
  title: string;
  summary: string;
  description: string[];
  dateLabel: string;
  // Historical dates can be known without a confirmed opening time.
  dateIso?: string;
  startsAt: string | null;
  endsAt: string | null;
  venue: string | null;
  city: string | null;
  status: EventStatus;
  ticketUrl: string | null;
  genre: string | null;
  lineup: string[];
  artistSlugs: string[];
  featured: boolean;
  coverImage: string | null;
  coverAlt: string;
  // Shown on the event's own page, under its details.
  promoVideo?: VideoClip;
};

export type ArtistRecord = {
  slug: string;
  name: string;
  city: string | null;
  bio: string[];
  links: Array<{ label: string; href: string }>;
  portrait: string | null;
};

export type ArchiveRecord = {
  slug: string;
  title: string;
  archiveLabel: string;
  dateLabel: string;
  dateIso: string;
  locationLabel: string | null;
  summary: string;
  story: string[];
  eventSlug: string | null;
  gallery: Array<{
    src: string;
    srcSet?: string;
    mobileSrcSet?: string;
    alt: string;
    width: number;
    height: number;
  }>;
  coverImageIndex: number;
  // the night's flyer, shown when the archive has no photographs of it yet (public/media/events/, with a -480 copy)
  flyer?: { src: string; small: string; alt: string; width: number; height: number };
  videos?: VideoClip[];
  featured?: boolean;
  featureImageIndices?: number[];
  photoCredit: string | null;
  sourceNote: string;
  sourceLinks: Array<{ label: string; href: string }>;
};

// A recorded set, hosted on YouTube and played on the Sets page.
export type SetRecord = {
  slug: string;
  // billed exactly as supplied
  artists: string;
  // the night it was recorded at (content/events.ts)
  eventSlug: string;
  dateIso: string;
  venue: string;
  city: string;
  summary: string;
  youtubeId: string;
  durationSeconds: number;
  // the video's cover, saved to public/media/sets/ at 1280 and 640 wide (16:9)
  cover: { src: string; small: string };
};
