import Link from "next/link";
import { getEvent } from "@/content/events";
import { describeSetLength, formatSetDate, formatSetLength, youtubeWatchUrl } from "@/content/sets";
import type { SetRecord } from "@/content/types";

// A recorded set: its cover with a play button, and what it is under it. Nothing from YouTube loads until the
// play button is pressed; public/set-player.js then puts YouTube's player (privacy-enhanced mode) in the cover's
// place. Without that script the button opens the set on YouTube.
export function SetPlayer({ set, lead = false }: { set: SetRecord; lead?: boolean }) {
  const event = getEvent(set.eventSlug);
  const night = event?.title ?? null;
  const length = formatSetLength(set.durationSeconds);
  const Title = lead ? "h2" : "h3";

  return (
    <article className={lead ? "set set--lead" : "set"} id={set.slug} aria-labelledby={`${set.slug}-title`}>
      <div className="set-player">
        <a
          className="set-player__start"
          href={youtubeWatchUrl(set.youtubeId)}
          target="_blank"
          rel="noreferrer"
          data-set-player={set.youtubeId}
          data-set-title={night ? `${set.artists} at ${night}` : set.artists}
        >
          <img
            src={set.cover.src}
            srcSet={`${set.cover.small} 640w, ${set.cover.src} 1280w`}
            sizes={lead ? "(max-width: 760px) 100vw, min(72rem, 90vw)" : "(max-width: 760px) 100vw, 36rem"}
            alt=""
            width={1280}
            height={720}
            loading={lead ? "eager" : "lazy"}
            decoding="async"
          />
          <span className="set-player__play" aria-hidden="true">
            <span className="set-player__icon" />
            <span className="set-player__label">
              Play set <span className="set-player__length">{length}</span>
            </span>
          </span>
          <span className="sr-only">
            {`Play the ${set.artists} set (${describeSetLength(set.durationSeconds)})`}
          </span>
        </a>
      </div>

      <div className="set__info">
        <div className="set__heading">
          <Title className="set__title" id={`${set.slug}-title`}>
            {set.artists}
          </Title>
          <p className="set__meta">
            <span className="set__meta-line">
              {[night, `${set.venue}, ${set.city}`, formatSetDate(set.dateIso)]
                .filter(Boolean)
                .map((part, i) => (
                  <span key={i}>{part}</span>
                ))}
            </span>
          </p>
        </div>
        <div className="set__about">
          <p>{set.summary}</p>
          <div className="card-actions">
            {event ? (
              <Link className="button button--ghost" href={`/events/${event.slug}`}>
                The night
              </Link>
            ) : null}
            <a className="button button--ghost" href={youtubeWatchUrl(set.youtubeId)} target="_blank" rel="noreferrer">
              Watch on YouTube
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
