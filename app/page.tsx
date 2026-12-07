import Link from "next/link";
import { AnnouncementCountdown, announcementPending } from "@/components/announcement-countdown";
import { HomeHero } from "@/components/home-hero";
import { archives } from "@/content/archives";
import { eventEndTime, getNextEvent, ticketLabel } from "@/content/events";

// The featured night: Frequency Fest at Club SAW, on a wide stage of five of its landscape photographs (gallery
// positions, counted from 0). The first is shown as the page loads; public/home-page.js lets the small frames along
// the stage's foot bring each one forward, and moves on by itself, slowly, until the visitor picks one.
const highlight = archives.find((night) => night.slug === "frequency-fest");
const highlightFrames = highlight ? [16, 18, 26, 15, 24].map((i) => highlight.gallery[i]).filter(Boolean) : [];

// the reel: a chosen set of the other nights' photographs, all landscape and in the room's own pink, red and blue
// light (no black and white, no video stills), ordered so neighbouring colours alternate. Each pick is a night and the
// photograph's number as its file is named (frequency-shift-003-02.webp is 2); a pick whose photo is gone is skipped.
const reelPicks: Array<[slug: string, photo: number]> = [
  ["world-cup", 3],
  ["techno-special", 4],
  ["frequency-shift-003", 2],
  ["frequency-shift-001", 1],
  ["world-cup", 4],
  ["frequency-shift-003", 8],
  ["frequency-shift-003", 15],
  ["techno-special", 6],
  ["world-cup", 2],
  ["frequency-shift-001", 11],
  ["frequency-shift-003", 11],
  ["techno-special", 14],
];
const reel = reelPicks
  .map(([slug, photo]) => archives.find((night) => night.slug === slug)?.gallery[photo - 1])
  .filter((image) => image !== undefined);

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

      {highlight && highlightFrames.length ? (
        <section className="home-feature" aria-labelledby="feature-title" data-feature>
          <div className="home-memory__heading home-feature__heading" data-reveal="clip">
            <h2 id="feature-title">Featured media</h2>
          </div>
          <div className="home-feature__stage" data-reveal="media">
            {highlightFrames.map((image, index) => (
              <img
                key={image.src}
                className="home-feature__frame"
                data-frame={index}
                data-shown={index === 0 ? "" : undefined}
                aria-hidden={index === 0 ? undefined : true}
                src={sized(image, 800)}
                srcSet={image.srcSet}
                sizes="(max-width: 760px) 100vw, min(100vw, 82rem)"
                alt={image.alt}
                width={image.width}
                height={image.height}
                loading="lazy"
                decoding="async"
              />
            ))}
            <div className="home-feature__copy">
              <h3 id="highlight-title">{highlight.title.replace(/ (\S+)$/, "\u00a0$1")}</h3>
              <p className="home-feature__facts">
                <time dateTime={highlight.dateIso}>{highlight.dateLabel}</time>
                {highlight.locationLabel ? <span>{highlight.locationLabel.split(" · ")[0]}</span> : null}
              </p>
              <p className="home-feature__summary">{highlight.summary}</p>
              <Link className="button button--solid" href={`/archive/${highlight.slug}`}>
                See all {highlight.gallery.length} photos
              </Link>
            </div>
          </div>
          {highlightFrames.length > 1 ? (
            <div className="home-feature__frames" role="group" aria-label={`Photos from ${highlight.title}`}>
              {highlightFrames.map((image, index) => (
                <button
                  key={image.src}
                  type="button"
                  className="home-feature__pick"
                  data-show={index}
                  aria-pressed={index === 0}
                  aria-label={`Show photo ${index + 1} of ${highlightFrames.length}`}
                >
                  <img src={sized(image, 480)} alt="" width={image.width} height={image.height} loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="home-memory" aria-labelledby="memory-title">
        <div className="home-memory__heading">
          <div data-reveal="clip">
            <h2 id="memory-title">In case you missed it.</h2>
          </div>
          <Link className="button button--ghost" href="/archive" data-reveal="up">
            Open the archive
          </Link>
        </div>
        <div className="home-reel" role="group" aria-label="Photos from past nights" data-reveal="up">
          <div className="home-reel__track">
            {reel.map((image) => (
              <img
                key={image.src}
                src={sized(image, 800)}
                srcSet={`${sized(image, 480)} 480w, ${sized(image, 800)} 800w`}
                sizes="(max-width: 760px) 15rem, 26rem"
                alt={image.alt}
                width={image.width}
                height={image.height}
                loading="lazy"
                decoding="async"
              />
            ))}
          </div>
        </div>
      </section>

      <section className="home-manifesto" aria-labelledby="manifesto-title">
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
