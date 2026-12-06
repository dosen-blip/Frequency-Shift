import { nextAnnouncement } from "@/content/site";

const UNITS = ["days", "hours", "minutes", "seconds"] as const;

function partsUntil(at: string, now = Date.now()) {
  let s = Math.max(0, Math.floor((Date.parse(at) - now) / 1000));
  const days = Math.floor(s / 86400);
  s -= days * 86400;
  const hours = Math.floor(s / 3600);
  s -= hours * 3600;
  const minutes = Math.floor(s / 60);
  return { days, hours, minutes, seconds: s - minutes * 60 };
}

export function announcementPending(now = Date.now()) {
  return nextAnnouncement !== null && Date.parse(nextAnnouncement.at) > now;
}

// The countdown to the next announcement: no name, no details, only when. Drawn with the time left as the page was
// made; public/announcement-countdown.js keeps it running and, once it reaches zero, takes it away and shows the
// line that follows it in the page (`data-countdown-after`) instead.
export function AnnouncementCountdown({ className = "", withTeaser = false }: { className?: string; withTeaser?: boolean }) {
  if (!nextAnnouncement || !announcementPending()) return null;
  const parts = partsUntil(nextAnnouncement.at);
  const teaser = withTeaser ? nextAnnouncement.teaser : undefined;
  const panel = (
    <div
      className={`empty-state countdown ${teaser ? "" : className}`.trim()}
      data-countdown={teaser ? undefined : nextAnnouncement.at}
      data-reveal="up"
    >
      <p className="countdown__label">Announcement · {nextAnnouncement.dateLabel}</p>
      <h2 className="countdown__heading">{nextAnnouncement.heading}</h2>
      <p className="countdown__clock" role="timer" aria-label={`Announcement on ${nextAnnouncement.dateLabel}`}>
        {UNITS.map((unit) => (
          <span className="countdown__unit" key={unit}>
            {/* the script may tick it on before the page's own script takes over: that is expected, not a mismatch */}
            <b data-unit={unit} suppressHydrationWarning>
              {String(parts[unit]).padStart(2, "0")}
            </b>
            <small>{unit}</small>
          </span>
        ))}
      </p>
    </div>
  );
  if (!teaser) return panel;
  // with its teaser photo the pair leaves together at zero: the countdown attribute sits on the pair
  return (
    <div className={`countdown-feature ${className}`.trim()} data-countdown={nextAnnouncement.at}>
      {panel}
      <figure className="countdown-feature__photo" data-reveal="media">
        <img
          src={teaser.src}
          srcSet={`${teaser.small} 480w, ${teaser.src} 956w`}
          sizes="(max-width: 760px) 90vw, 30rem"
          width={956}
          height={1434}
          alt={teaser.alt}
          loading="lazy"
          decoding="async"
        />
      </figure>
    </div>
  );
}
