import Link from "next/link";
import type { ArchiveRecord } from "@/content/types";

// "16 photographs · 6 videos", "1 video", or "Event record" for a night kept by its flyer and details alone
export function archiveCount(entry: ArchiveRecord) {
  const photos = entry.gallery.length;
  const videos = entry.videos?.length ?? 0;
  const parts = [
    photos ? `${photos} photograph${photos === 1 ? "" : "s"}` : "",
    videos ? `${videos} video${videos === 1 ? "" : "s"}` : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Event record";
}

type ArchiveCardProps = {
  entry: ArchiveRecord;
  revealIndex?: number;
};

export function ArchiveCard({ entry, revealIndex = 0 }: ArchiveCardProps) {
  const cover = entry.gallery[entry.coverImageIndex];
  // a night with no photographs yet shows its flyer
  const flyer = cover ? undefined : entry.flyer;
  const featureImages = (entry.featureImageIndices ?? [])
    .map((imageIndex) => entry.gallery[imageIndex])
    .filter(Boolean);

  return (
    <article
      className={`archive-card${entry.featured ? " archive-card--featured" : ""}`}
      data-reveal="card"
      style={{ "--reveal-delay": `${Math.min(revealIndex, 3) * 70}ms` } as React.CSSProperties}
    >
      <Link href={`/archive/${entry.slug}`} aria-label={`View ${entry.title} archive`}>
        <div
          className={`archive-card__visual${cover ? " archive-card__visual--photo" : flyer ? " archive-card__visual--photo archive-card__visual--flyer" : " archive-card__visual--record"}`}
          aria-hidden="true"
        >
          {featureImages.length ? (
            <div className="archive-card__feature-mosaic">
              {featureImages.map((image) => (
                <picture key={image.src}>
                  <source
                    media="(max-width: 760px)"
                    srcSet={image.mobileSrcSet}
                    sizes="calc(100vw - 2rem)"
                  />
                  <img
                    src={image.src}
                    srcSet={image.srcSet}
                    sizes="30vw"
                    alt=""
                    width={image.width}
                    height={image.height}
                    loading="lazy"
                    decoding="async"
                  />
                </picture>
              ))}
            </div>
          ) : cover ? (
            <picture>
              <source
                media="(max-width: 760px)"
                srcSet={cover.mobileSrcSet}
                sizes="calc(100vw - 2rem)"
              />
              <img
                src={cover.src}
                srcSet={cover.srcSet}
                sizes="48vw"
                alt=""
                width={cover.width}
                height={cover.height}
                loading="lazy"
                decoding="async"
              />
            </picture>
          ) : flyer ? (
            <>
              <img className="archive-card__flyer-fill" src={flyer.small} alt="" width={480} height={600} loading="lazy" decoding="async" />
              <img
                className="archive-card__flyer"
                src={flyer.src}
                srcSet={`${flyer.small} 480w, ${flyer.src} ${flyer.width}w`}
                sizes="(max-width: 760px) 60vw, 18rem"
                alt=""
                width={flyer.width}
                height={flyer.height}
                loading="lazy"
                decoding="async"
              />
            </>
          ) : null}
          <span className="archive-card__index">{entry.archiveLabel}</span>
          {cover || flyer ? null : <span className="archive-card__mark">F/S</span>}
        </div>
        <div className="archive-card__overlay">
          <div className="archive-card__meta">
            {/* on phones the kind of night sits here, beside the date, instead of on the picture */}
            <span className="archive-card__kind" aria-hidden="true">{entry.archiveLabel}</span>
            <time dateTime={entry.dateIso}>{entry.dateLabel}</time>
            <span className="archive-card__count">
              {archiveCount(entry)}
            </span>
          </div>
          <h2>{entry.title}</h2>
          {/* only the featured card carries its summary: the others keep to their date, count and title */}
          {entry.featured ? <p className="archive-card__summary">{entry.summary}</p> : null}
          <span className="archive-card__action button button--ghost">
            {entry.gallery.length ? "View archive" : "Read record"}
          </span>
        </div>
      </Link>
    </article>
  );
}
