import Link from "next/link";
import { AnnouncementCountdown, announcementPending } from "@/components/announcement-countdown";
import { HomeHero } from "@/components/home-hero";
import { archives, getArchiveForEvent } from "@/content/archives";
import { eventEndTime, formatEventDate, getNextEvent, getPastEvents, ticketLabel } from "@/content/events";
import { eventStatusLabels } from "@/content/types";

const firstNight = [...archives].sort((a, b) => a.dateIso.localeCompare(b.dateIso))[0];
const since = firstNight
  ? new Date(`${firstNight.dateIso}T12:00:00Z`).toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    })
  : null;

// The highlight: Frequency Fest at Club SAW, in five of its photographs (the first one large)
const highlight = archives.find((night) => night.slug === "frequency-fest");
const highlightFrames = highlight ? [17, 7, 24, 25, 15].map((i) => highlight.gallery[i]).filter(Boolean) : [];

// the reel: two photographs from each of the other nights with photographs, in the archive's order
const reel = archives
  .filter((night) => night !== highlight && night.gallery.length)
  .flatMap((night) =>
    [...new Set([...(night.featureImageIndices ?? []), night.coverImageIndex, Math.floor(night.gallery.length / 2)])]
      .slice(0, 2)
      .map((i) => night.gallery[i])
      .filter(Boolean),
  );

// under the reel, the flyers of past nights drift the other way. Each flyer has a copy 480 wide beside it
// (`name-480.webp` in public/media/events/). The page carries each flyer once; public/home-page.js repeats them in
// the browser until the row is as long as the photographs' row. Each flyer opens its night: the night's archive page,
// or its event page if it has none.
const flyers = getPastEvents()
  .filter((event) => event.coverImage)
  .map((event) => {
    const night = getArchiveForEvent(event.slug);
    return {
      src: event.coverImage!.replace(/\.webp$/, "-480.webp"),
      alt: event.coverAlt || `${event.title} flyer`,
      href: night ? `/archive/${night.slug}` : `/events/${event.slug}`,
      label: night ? `See ${night.title} in the archive` : `Open ${event.title} event details`,
    };
  });

/** a photograph's smaller copy (archive-media.ts makes one 480 and one 800 wide of any wider than those) */
function sized(image: { src: string; width: number }, width: 480 | 800) {
  return image.width > width ? image.src.replace(/\.webp$/, `-${width}.webp`) : image.src;
}

export default function HomePage() {
  const featuredEvent = getNextEvent();
  const tickets = featuredEvent ? ticketLabel(featuredEvent) : null;

  return (
    <>
      <HomeHero />

      <section
        id="next-event"
        className="home-event"
        aria-labelledby={featuredEvent ? "next-event-title" : undefined}
        aria-label={featuredEvent ? undefined : "Upcoming events"}
      >
        {/* with nothing on sale the section is just the one line below, without its "Next event" label */}
        {featuredEvent ? (
          <div className="home-section-index" data-reveal="up">
            <span>Next event</span>
            <span>
              {formatEventDate(featuredEvent.startsAt, { weekday: true })}
              {featuredEvent.venue ? ` / ${featuredEvent.venue.split(" · ")[0]}` : ""}
            </span>
          </div>
        ) : null}
        {featuredEvent ? (
          <div className="home-event__layout">
            <Link
              className="home-event__visual"
              href={`/events/${featuredEvent.slug}`}
              data-reveal="media"
              aria-label={`Open ${featuredEvent.title} event details`}
            >
              <span className="home-event__media">
                <img
                  src={featuredEvent.coverImage ?? ""}
                  alt={featuredEvent.coverAlt}
                  width="1200"
                  height="1598"
                  loading="lazy"
                  decoding="async"
                />
              </span>
            </Link>
            <div className="home-event__content" data-reveal="up">
              <p className="kicker">{eventStatusLabels[featuredEvent.status]}</p>
              <h2 id="next-event-title">{featuredEvent.title}</h2>
              <p className="home-event__summary">{featuredEvent.summary}</p>
              <dl className="home-event__facts">
                <div>
                  <dt>Date</dt>
                  <dd>{featuredEvent.dateLabel}</dd>
                </div>
                <div>
                  <dt>Venue</dt>
                  <dd>{[featuredEvent.venue, featuredEvent.city].filter(Boolean).join(", ")}</dd>
                </div>
                {featuredEvent.lineup.length ? (
                  <div>
                    <dt>Lineup</dt>
                    <dd>{featuredEvent.lineup.join(" / ")}</dd>
                  </div>
                ) : null}
                {featuredEvent.genre ? (
                  <div>
                    <dt>Sound</dt>
                    <dd>{featuredEvent.genre}</dd>
                  </div>
                ) : null}
              </dl>
              <div className="home-event__actions">
                {featuredEvent.ticketUrl && tickets ? (
                  <a
                    className="button button--solid"
                    href={featuredEvent.ticketUrl}
                    rel="noreferrer"
                    target="_blank"
                    data-event-end={eventEndTime(featuredEvent) ?? undefined}
                  >
                    {tickets}
                  </a>
                ) : null}
                <Link className="button button--ghost" href={`/events/${featuredEvent.slug}`}>
                  Event details
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <>
            <AnnouncementCountdown withTeaser />
            <p className="empty-state" data-reveal="up" data-countdown-after hidden={announcementPending()}>
              Upcoming events will show up here.
            </p>
          </>
        )}
      </section>

      {highlight ? (
        <section className="home-event home-highlight" aria-labelledby="highlight-title">
          <div className="home-section-index" data-reveal="up">
            <span>Highlight</span>
            <span>
              {[highlight.dateLabel, highlight.locationLabel?.split(" · ")[0]].filter(Boolean).join(" / ")}
            </span>
          </div>
          <div className="home-event__layout">
            <Link
              className="home-highlight__mosaic"
              href={`/archive/${highlight.slug}`}
              aria-label={`See every photo from ${highlight.title}`}
            >
              {highlightFrames.map((image, index) => (
                <figure
                  key={image.src}
                  data-reveal="media"
                  style={{ "--reveal-delay": `${index * 70}ms` } as React.CSSProperties}
                >
                  <img
                    src={sized(image, index ? 480 : 800)}
                    alt={image.alt}
                    width={image.width}
                    height={image.height}
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
              ))}
            </Link>
            <div className="home-event__content" data-reveal="up">
              <p className="kicker">{highlight.archiveLabel}</p>
              <h2 id="highlight-title">{highlight.title.replace(/ (\S+)$/, "\u00a0$1")}</h2>
              <p className="home-event__summary">{highlight.summary}</p>
              <dl className="home-event__facts">
                <div>
                  <dt>Date</dt>
                  <dd>{highlight.dateLabel}</dd>
                </div>
                <div>
                  <dt>Venue</dt>
                  <dd>{highlight.locationLabel}</dd>
                </div>
                <div>
                  <dt>Photos</dt>
                  <dd>{highlight.gallery.length}</dd>
                </div>
              </dl>
              <div className="home-event__actions">
                <Link className="button button--ghost" href={`/archive/${highlight.slug}`}>
                  See all {highlight.gallery.length} photos
                </Link>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section className="home-memory" aria-labelledby="memory-title">
        <div className="home-section-index" data-reveal="up">
          <span>From the archive</span>
          <span>{archives.length} nights on record</span>
        </div>
        <div className="home-memory__heading">
          <div data-reveal="clip">
            <h2 id="memory-title">In case you missed it.</h2>
          </div>
          <Link className="button button--ghost" href="/archive" data-reveal="up">
            Open the archive
          </Link>
        </div>
        <div className="home-reel" aria-label="Photos and flyers from past nights" data-reveal="up">
          <div className="home-reel__rows">
            <div className="home-reel__track">
              {reel.map((image) => (
                <img
                  key={image.src}
                  src={sized(image, 480)}
                  alt={image.alt}
                  width={image.width}
                  height={image.height}
                  loading="lazy"
                  decoding="async"
                />
              ))}
            </div>
            {flyers.length ? (
              <div className="home-reel__track home-reel__track--flyers">
                {flyers.map((flyer) => (
                  <Link key={flyer.src} href={flyer.href} aria-label={flyer.label}>
                    <img src={flyer.src} alt={flyer.alt} width={480} height={600} loading="lazy" decoding="async" />
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="home-manifesto" aria-labelledby="manifesto-title">
        <div className="home-section-index" data-reveal="up">
          <span>About</span>
          {since ? <span>Ottawa since {since}</span> : null}
        </div>
        <div className="home-manifesto__layout">
          <h2 id="manifesto-title" data-reveal="clip">
            Ottawa’s underground,
            <span> on its own frequency.</span>
          </h2>
          <div className="home-manifesto__copy" data-reveal="up">
            <p>
              We bring the raw energy of a rave into Ottawa rooms built for
              dancers. Whether it’s one of our own nights, a partner takeover, or
              a two-stage gathering, the point stays the same: freedom,
              self-expression, and a community that connects through sound.
            </p>
            <Link className="text-link" href="/about">
              Read our story
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
