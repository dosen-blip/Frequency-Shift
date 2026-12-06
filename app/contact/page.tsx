import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { RoomStage } from "@/components/room-stage";
import { siteConfig } from "@/content/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Email or message us for bookings, partnerships, media, and set submissions.",
};

// an email to us, its subject filled in so we can tell the enquiries apart
const mailto = (subject?: string) =>
  `mailto:${siteConfig.email}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;

const enquiries = [
  {
    topic: "Artists & bookings",
    detail: "Who you are, where we can hear you, and the dates you have in mind.",
    subject: "Booking",
  },
  {
    topic: "Venues & partners",
    detail: "The room or project, the date, and what you’d like to build together.",
    subject: "Partnership",
  },
  {
    topic: "Photo & video",
    detail: "A link to your work and which night you’d like to cover.",
    subject: "Photo & video",
  },
  {
    topic: "Press",
    detail: "Your outlet, the angle, and your deadline.",
    subject: "Press",
  },
] as const;

const setChecklist = [
  "A link to the set: SoundCloud, Mixcloud, YouTube, or a download link.",
  "Your name as you’d like it billed, and where you’re based.",
  "Your Instagram, so we can hear what you’re up to.",
] as const;

// Contact: the two ways to reach us first, then what to send for a message, then how to send us a set.
export default function ContactPage() {
  return (
    <div className="page-shell contact-page">
      <RoomStage room="contact" />
      <PageHeader
        title="Contact"
        intro="Bookings, partnerships, press, or a set you want us to hear: email us or send us a message on Instagram."
      />

      <section className="contact-ways" aria-label="Ways to reach us">
        <div className="contact-way" data-reveal="up">
          <p className="contact-way__label">Email</p>
          <a className="contact-way__address" href={mailto()}>
            {/* if it ever has to wrap, it wraps at the @ */}
            {siteConfig.email.split("@")[0]}
            <wbr />@{siteConfig.email.split("@")[1]}
          </a>
          <p className="contact-way__detail">For bookings, partnerships, press, and sets.</p>
          <a className="button button--solid" href={mailto()}>
            Email us
          </a>
        </div>
        <div className="contact-way" data-reveal="up" style={{ "--reveal-delay": "70ms" } as React.CSSProperties}>
          <p className="contact-way__label">Instagram</p>
          <a className="contact-way__address" href={siteConfig.instagram.href} target="_blank" rel="noreferrer">
            {siteConfig.instagram.handle}
          </a>
          <p className="contact-way__detail">For quick questions and messages.</p>
          <a className="button button--ghost" href={siteConfig.instagram.href} target="_blank" rel="noreferrer">
            Message us
          </a>
        </div>
      </section>

      <section className="split-section section--rule contact-section">
        <h2>Send us a message.</h2>
        <div className="prose prose--large" data-reveal="up" style={{ "--reveal-delay": "90ms" } as React.CSSProperties}>
          <p>
            We work with artists, promoters, photographers, production teams,
            venues, and community partners across Ottawa. Pick what fits and a
            few lines up front help:
          </p>
          <ul className="contact-enquiries">
            {enquiries.map((item) => (
              <li key={item.topic}>
                <a href={mailto(item.subject)}>
                  <span className="contact-enquiries__topic">{item.topic}</span>
                  <span className="contact-enquiries__detail">{item.detail}</span>
                  <span className="contact-enquiries__go" aria-hidden="true">Email</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="split-section section--rule contact-section" id="send-a-set">
        <h2>Send us a set.</h2>
        <div className="prose prose--large" data-reveal="up" style={{ "--reveal-delay": "90ms" } as React.CSSProperties}>
          <p>
            Want to play a Frequency Shift night? Email us a recent mix or a
            recorded set, with:
          </p>
          <ul className="contact-checklist">
            {setChecklist.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div className="contact-actions">
            <a className="button button--solid" href={mailto("Set submission")}>
              Email your set
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
