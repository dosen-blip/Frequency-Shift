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
export function AnnouncementCountdown({ className = "" }: { className?: string }) {
  if (!nextAnnouncement || !announcementPending()) return null;
  const parts = partsUntil(nextAnnouncement.at);
  return (
    <div className={`empty-state countdown ${className}`.trim()} data-countdown={nextAnnouncement.at} data-reveal="up">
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
}
