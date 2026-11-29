import type { Metadata } from "next";
import { NeonCursor } from "@/components/neon-cursor";
import { NextEventBar } from "@/components/next-event-bar";
import { SiteFooter } from "@/components/site-footer";
import { SiteDock } from "@/components/site-dock";
import { SiteHeader } from "@/components/site-header";
import { SiteMotion } from "@/components/site-motion";
import { siteConfig } from "@/content/site";
import "./globals.css";

const faviconUrl = new URL(
  "favicon.png",
  `${siteConfig.canonicalBase.replace(/\/+$/, "")}/`,
).toString();

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.canonicalBase),
  title: {
    default: `${siteConfig.name} — ${siteConfig.location}`,
    template: `%s — ${siteConfig.name}`,
  },
  description: siteConfig.description,
  icons: {
    icon: {
      url: faviconUrl,
      type: "image/png",
      sizes: "256x256",
    },
    shortcut: faviconUrl,
  },
  openGraph: {
    title: siteConfig.name,
    description: siteConfig.description,
    type: "website",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Frequency Shift — Ottawa, for the love of house.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.name,
    description: siteConfig.description,
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // the hero's launch script marks <html> before React hydrates it (see components/home-hero.tsx)
    <html lang="en" suppressHydrationWarning>
      <body>
        <SiteMotion />
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main-content" className="site-main">
          {children}
        </main>
        <SiteFooter />
        <SiteDock />
        <NextEventBar />
        <NeonCursor />
        {/* the cursor as a light on the site's glass (mouse and trackpad only) */}
        <script src="/glass-light.js" defer />
        {/* recorded sets play in place when pressed (components/set-player.tsx) */}
        <script src="/set-player.js" defer />
      </body>
    </html>
  );
}
