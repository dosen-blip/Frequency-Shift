import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { archiveCount } from "@/components/archive-card";
import { RoomStage } from "@/components/room-stage";
import { archives, getArchive } from "@/content/archives";

type ArchivePageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return archives.map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({ params }: ArchivePageProps): Promise<Metadata> {
  const entry = getArchive((await params).slug);
  return entry
    ? { title: entry.title, description: entry.summary }
    : { title: "Archive entry not found" };
}

export default async function ArchivePage({ params }: ArchivePageProps) {
  const entry = getArchive((await params).slug);
  if (!entry) notFound();

  return (
    <article className="page-shell">
      <RoomStage room="night" />
      <header className="archive-detail-hero">
        <div>
          <h1 className="detail-title">{entry.title}</h1>
        </div>
        <dl className="detail-meta" data-reveal="up" style={{ "--reveal-delay": "90ms" } as React.CSSProperties}>
          <div>
            <dt>Date</dt>
            <dd>
              <time dateTime={entry.dateIso}>{entry.dateLabel}</time>
            </dd>
          </div>
          {entry.locationLabel ? (
            <div>
              <dt>Location</dt>
              <dd>{entry.locationLabel}</dd>
            </div>
          ) : null}
          <div>
            <dt>Archive</dt>
            <dd>
              {archiveCount(entry)}
            </dd>
          </div>
        </dl>
      </header>

      <div className="archive-detail-layout">
        <div className="detail-content">
          <p className="archive-summary" data-reveal="up">{entry.summary}</p>
          <div className="prose prose--large" data-reveal="up" style={{ "--reveal-delay": "70ms" } as React.CSSProperties}>
            {entry.story.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          {entry.videos?.length ? (
            <section className="archive-films" aria-label={`${entry.title} videos`}>
              <div className="archive-films__grid">
                {entry.videos.map((video) => (
                  <figure className="archive-film" key={video.src}>
                    <video
                      controls
                      playsInline
                      preload="none"
                      poster={video.poster}
                      width={video.width}
                      height={video.height}
                      aria-label={`${entry.title}: ${video.title}`}
                    >
                      <source src={video.src} type="video/mp4" />
                      <a href={video.src}>Watch {video.title}</a>
                    </video>
                    <button className="archive-film__play" type="button" hidden aria-label={`Play ${video.title}`} />
                  </figure>
                ))}
              </div>
            </section>
          ) : null}
          {entry.gallery.length ? (
            <section className="archive-gallery" aria-labelledby="gallery-heading">
              <h2 id="gallery-heading" className="sr-only">
                {entry.title} event gallery
              </h2>
              {entry.gallery.map((image, index) => (
                <figure
                  key={image.src}
                  data-reveal="media"
                  style={{ "--reveal-delay": `${Math.min(index, 3) * 70}ms` } as React.CSSProperties}
                >
                  <picture>
                    <source
                      media="(max-width: 760px)"
                      srcSet={image.mobileSrcSet}
                      sizes="calc(100vw - 2rem)"
                    />
                    <img
                      src={image.src}
                      srcSet={image.srcSet}
                      sizes="(max-width: 1280px) 48vw, 600px"
                      alt={image.alt}
                      width={image.width}
                      height={image.height}
                      loading="lazy"
                      decoding="async"
                    />
                  </picture>
                </figure>
              ))}
            </section>
          ) : entry.flyer ? (
            <section className="archive-gallery archive-gallery--flyer" aria-label={`${entry.title} flyer`}>
              <figure data-reveal="media">
                <img
                  src={entry.flyer.src}
                  srcSet={`${entry.flyer.small} 480w, ${entry.flyer.src} ${entry.flyer.width}w`}
                  sizes="(max-width: 760px) calc(100vw - 2rem), 32rem"
                  alt={entry.flyer.alt}
                  width={entry.flyer.width}
                  height={entry.flyer.height}
                  loading="lazy"
                  decoding="async"
                />
              </figure>
            </section>
          ) : null}
        </div>
        <aside data-reveal="up" style={{ "--reveal-delay": "80ms" } as React.CSSProperties}>
          <dl className="archive-provenance">
            {entry.photoCredit ? (
              <div>
                <dt>Photo credit</dt>
                <dd>{entry.photoCredit}</dd>
              </div>
            ) : null}
            <div>
              <dt>Sources</dt>
              <dd>
                {entry.sourceLinks.map((source) => (
                  <a key={source.href} href={source.href} target="_blank" rel="noreferrer">
                    {source.label}
                  </a>
                ))}
              </dd>
            </div>
          </dl>
          <Link className="text-link" href="/archive">
            Back to archive
          </Link>
        </aside>
      </div>
    </article>
  );
}
