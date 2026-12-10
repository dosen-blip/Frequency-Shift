import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";

const builtArchiveRoot = fileURLToPath(
  new URL("../dist/client/media/archive/", import.meta.url),
);
const builtClientRoot = fileURLToPath(new URL("../dist/client/", import.meta.url));
const globalStylesPath = fileURLToPath(
  new URL("../app/globals.css", import.meta.url),
);
const siteMotionPath = fileURLToPath(
  new URL("../components/site-motion.tsx", import.meta.url),
);
const neonWordmarkPath = fileURLToPath(
  new URL("../components/neon-wordmark.tsx", import.meta.url),
);

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${path}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the Frequency Shift homepage", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Frequency Shift — Ottawa, Canada<\/title>/i);
  assert.match(html, /For the love of house\./);
  // no night is on sale after Frequency in the Garage (20 Nov 2026): the section under the hero is one line, or,
  // while an announcement is coming (content/site.ts), its countdown, with the line waiting behind it for zero.
  // The countdown names nothing: no event, no place.
  assert.match(html, /<p class="empty-state" data-reveal="up"( data-countdown-after="true"( hidden="")?)?>Upcoming events will show up here\.<\/p>/);
  const countdown = html.match(/<div class="countdown"[\s\S]*?<\/div>/)?.[0] ?? "";
  assert.ok(countdown, "the countdown is on the page");
  assert.doesNotMatch(countdown, /permafrost|snider|block party/i);
  // its numbers sent as plain text (public/announcement-countdown.js gives each figure its cell on the first tick)
  assert.match(countdown, /<b data-unit="seconds">\d\d<\/b>/);
  assert.doesNotMatch(html, /<span>Next event<\/span>/);
  assert.match(html, /frequency-shift-wordmark-neon\.svg/);
  assert.match(html, /frequency-shift-wordmark-neon-mobile\.svg/);
  assert.match(
    html,
    /<img class="neon-wordmark__asset" src="\/media\/brand\/fs-icon-neon\.svg" alt="" loading="lazy"\/>/,
  );
  assert.match(
    html,
    /neon-wordmark__interactive-asset[^>]*><img class="neon-wordmark__interactive-base" src="\/media\/brand\/fs-icon-neon\.svg"/,
  );
  assert.match(html, /neon-wordmark__layer--ambient/);
  assert.match(html, /neon-wordmark__layer--bloom/);
  assert.doesNotMatch(html, /neon-glow\.png/);
  // the hero is the laser room now: no crowd photo, a stage for the scene, its loader and the launch flag
  assert.doesNotMatch(html, /hero-crowd/);
  assert.match(html, /class="home-hero__stage" data-laser-stage/);
  assert.match(html, /src="\/laser-hero\.js"/);
  assert.match(html, /classList\.add\("is-launching"\)/);
  assert.match(html, /In case you/);
  assert.match(html, /Skip to content/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton/i);
});

test("gives every other page a laser room of its own", async () => {
  // each page names its room on a stage, leaves a band for that room's neon, and carries the loader; the
  // wordmark's power-on stays the home page's
  const rooms = {
    "/events": "events",
    "/events/frequency-in-the-garage": "event",
    "/archive": "archive",
    "/archive/techno-special": "night",
    "/sets": "sets",
    "/about": "about",
    "/contact": "contact",
    "/privacy": "legal",
    "/terms": "legal",
  };
  for (const [path, room] of Object.entries(rooms)) {
    const html = await (await render(path)).text();
    assert.match(html, new RegExp(`class="room-stage" data-laser-stage[^>]*data-room="${room}"`), path);
    assert.match(html, /class="room-mark" style="--room-aspect:/, path);
    assert.match(html, /src="\/laser-hero\.js"/, path);
    assert.match(html, /classList\.add\("expects-room"\)/, path);
    assert.doesNotMatch(html, /is-launching/, path);
  }
});

test("hangs the mirror ball in the Events room, and nowhere else", async () => {
  // the Events page's sign is the mirror ball (components/laser-room/disco-ball.ts), hung in a square box; a night's
  // own page keeps its own room and neon (play)
  const events = await (await render("/events")).text();
  assert.match(events, /data-room="events"/);
  assert.match(events, /class="room-mark" style="--room-aspect:1"/);
  const night = await (await render("/events/frequency-shift-014")).text();
  assert.match(night, /data-room="event"/);
  const rooms = await readFile(new URL("../components/laser-room/rooms.ts", import.meta.url), "utf8");
  assert.match(rooms, /fixture: "mirror-ball"/);
  assert.equal(rooms.match(/fixture: "/g)?.length, 1);

  // the practice site's wall-sign picker is gone (no page offers a choice of signs), and so is the Sets page's
  // 3D television
  await assert.rejects(readFile(`${builtClientRoot}try-signs.js`, "utf8"));
  assert.doesNotMatch(events, /try-signs/);
  assert.doesNotMatch(rooms, /TRY_SIGN|fs-try-sign/);
  const sets = await (await render("/sets")).text();
  assert.doesNotMatch(sets, /sets-tv/);
  await assert.rejects(readFile(new URL("../components/laser-room/sets-tv.ts", import.meta.url)));
});

test("keeps the neon hover field broad and its flicker trail persistent", async () => {
  const component = await readFile(neonWordmarkPath, "utf8");
  const styles = await readFile(globalStylesPath, "utf8");

  assert.match(component, /querySelectorAll<SVGPathElement>\("path"\)/);
  assert.match(component, /lockupRect\.width \* 0\.135/);
  assert.match(component, /\.slice\(0, 6\)/);
  assert.match(component, /path\.classList\.remove\("is-proximity-flicker"\), 1380/);
  assert.match(component, /fadeTrail\(\)/);
  assert.match(
    styles,
    /\.neon-wordmark__flicker-overlay path\.is-proximity-flicker\s*\{[^}]*1320ms/s,
  );
  assert.doesNotMatch(
    styles,
    /\.neon-wordmark__flicker-overlay path\s*\{[^}]*opacity:\s*0\s*!important/s,
  );
});

test("guarantees the mobile wordmark reaches its fully lit state", async () => {
  const component = await readFile(neonWordmarkPath, "utf8");
  const styles = await readFile(globalStylesPath, "utf8");

  assert.match(component, /classList\.add\("is-neon-settled"\)/);
  assert.match(component, /}, 2600\)/);
  assert.match(
    component,
    /neon-wordmark__asset--mobile[\s\S]*?loading="eager"/,
  );
  assert.match(
    styles,
    /\.neon-lockup\.is-neon-settled \.neon-wordmark \.neon-wordmark__layer--face\s*\{[^}]*filter:\s*none[^}]*opacity:\s*1/s,
  );
});

test("keeps the hero wordmark face completely sharp above its glow layers", async () => {
  const styles = await readFile(globalStylesPath, "utf8");
  const faceRule = styles.match(
    /\.neon-wordmark__layer--face\s*\{([^}]*)\}/,
  );

  assert.ok(faceRule, "Expected a dedicated sharp wordmark face");
  assert.match(faceRule[1], /background:\s*#ffd7ef/);
  assert.match(faceRule[1], /filter:\s*none/);
  assert.match(faceRule[1], /opacity:\s*1/);
});

test("preserves the full hero glow inside an expanded paint surface", async () => {
  const styles = await readFile(globalStylesPath, "utf8");
  const mobileRulesStart = styles.lastIndexOf("@media (max-width: 760px)");
  const mobileRules = styles.slice(mobileRulesStart);
  const paintSurfaceRule = styles.match(
    /\.neon-wordmark__layer--ambient,\s*\.neon-wordmark__layer--bloom,\s*\.neon-wordmark__layer--core\s*\{([^}]*)\}/,
  );
  const mobilePaintSurfaceRule = mobileRules.match(
    /\.neon-wordmark__layer--ambient,\s*\.neon-wordmark__layer--bloom,\s*\.neon-wordmark__layer--core\s*\{([^}]*)\}/,
  );
  const ambientRule = styles.match(
    /\.neon-wordmark__layer--ambient\s*\{([^}]*)\}/,
  );
  const bloomRule = styles.match(
    /\.neon-wordmark__layer--bloom\s*\{([^}]*)\}/,
  );
  const coreRule = [
    ...styles.matchAll(/\.neon-wordmark__layer--core\s*\{([^}]*)\}/g),
  ].find((match) => /brightness\(1\.36\)/.test(match[1]));

  assert.ok(paintSurfaceRule, "Expected an expanded hero paint surface");
  assert.ok(
    mobilePaintSurfaceRule,
    "Expected a stable mobile hero paint surface",
  );
  assert.ok(ambientRule, "Expected the ambient glow layer");
  assert.ok(bloomRule, "Expected the bloom glow layer");
  assert.ok(coreRule, "Expected an animated hero core rule");
  assert.match(
    paintSurfaceRule[1],
    /inset:\s*calc\(var\(--neon-paint-gutter\) \* -1\)/,
  );
  assert.match(
    paintSurfaceRule[1],
    /padding:\s*var\(--neon-paint-gutter\)/,
  );
  assert.match(
    mobilePaintSurfaceRule[1],
    /box-shadow:\s*inset 0 0 0 1px rgba\(5, 5, 6, 0\.004\)/,
  );
  assert.match(ambientRule[1], /opacity:\s*0\.17/);
  assert.match(ambientRule[1], /blur\(1\.6rem\) saturate\(1\.5\)/);
  assert.match(bloomRule[1], /opacity:\s*0\.46/);
  assert.match(bloomRule[1], /drop-shadow\(0 0 1\.1rem/);
  // A blurred copy of the artwork would soften the tube edges.
  assert.doesNotMatch(bloomRule[1], /blur\(/);
  assert.match(coreRule[1], /brightness\(1\.36\)/);
  assert.match(coreRule[1], /drop-shadow\(0 0 0\.85rem/);
});

test("renders the primary public routes", async () => {
  const routes = [
    ["/events", /Our upcoming nights/],
    ["/archive", /Frequency Shift 001/],
    ["/archive/frequency-shift-001", /frequency-shift-001-01\.webp/],
    ["/sets", /<h1 class="page-title">Sets<\/h1>[\s\S]*Sean Vincent[\s\S]*Balla B2B Evander/],
    ["/about", /Built for the dancefloor/],
    ["/contact", /send us a message/i],
    ["/events/the-experiment", /Yaan, Valium, Seb B, Balla/],
    ["/events/september-4", /Fantom K, Zak Black, ENKO b2b DJ Gabby, and DOSEN/],
    ["/events/boat-party", /We’re closing out the summer on the Ottawa River/],
    ["/events/frequency-shift-014", /dark tech house rave/],
    ["/events/frequency-in-the-garage", /UK garage rave night/],
    ["/privacy", /<title>Privacy — Frequency Shift<\/title>/i],
    ["/terms", /<title>Terms — Frequency Shift<\/title>/i],
  ];

  for (const [path, expected] of routes) {
    const response = await render(path);
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), expected, path);
  }
});

test("lists the full past-night history once, newest first, using archive names", async () => {
  const response = await render("/events");
  const html = await response.text();
  const list = html.match(/<ol class="past-events__list">([\s\S]*?)<\/ol>/)?.[1];
  assert.ok(list, "Expected the past-night listing");
  const names = [...list.matchAll(/class="past-events__name">([^<]+)<\/span>/g)].map((match) => match[1]);
  assert.deepEqual(names, [
    "Frequency in the Garage", "Frequency Shift 014", "Frequency Shift: Boat Special", "Techno Special", "The Experiment",
    "Frequency Fest Vol. 1", "World Cup", "Frequency Shift 005", "Solstice",
    "Dopamine", "Frequency Shift 004", "Frequency Shift 003", "Frequency Shift 002",
    "Frequency Shift 001",
  ]);
  assert.match(list, /2025-07-18/);
  assert.match(list, /18 Jul 2025/);
  assert.match(list, /31 May 2025/);
  assert.match(list, /href="\/archive\/frequency-shift-002"/);
  assert.match(list, /href="\/archive\/frequency-shift-005"[\s\S]*?past-events__action">Details/);
  assert.doesNotMatch(list, /Invalid Date/);

  for (const slug of ["frequency-fest", "world-cup", "frequency-shift-005", "solstice", "dopamine", "frequency-shift-004", "frequency-shift-003", "frequency-shift-002", "frequency-shift-001"]) {
    const detail = await render(`/events/${slug}`);
    assert.equal(detail.status, 200, slug);
    const detailHtml = await detail.text();
    assert.match(detailHtml, /Past event/);
    assert.match(detailHtml, new RegExp(`href="/archive/${slug}"`));
    assert.doesNotMatch(detailHtml.match(/<article class="page-shell">[\s\S]*?<\/article>/)?.[0] ?? "", />Get tickets<|>Ticket info</);
  }
});

test("renders every requested archive slot", async () => {
  const archiveRoutes = [
    ["/archive/techno-special", /16(?:<!-- -->)? photographs.*6 videos/i],
    ["/archive/frequency-fest", /27(?:<!-- -->)? photographs/i],
    ["/archive/frequency-shift-001", /20(?:<!-- -->)? photographs/i],
    ["/archive/frequency-shift-002", /11(?:<!-- -->)? photographs/i],
    ["/archive/frequency-shift-003", /16(?:<!-- -->)? photographs/i],
    ["/archive/frequency-shift-004", /2(?:<!-- -->)? photographs/i],
    ["/archive/frequency-shift-005", /Event record/i],
    ["/archive/world-cup", /10(?:<!-- -->)? photographs/i],
    ["/archive/solstice", /Event record/i],
    ["/archive/dopamine", /20(?:<!-- -->)? photographs/i],
  ];

  for (const [path, expected] of archiveRoutes) {
    const response = await render(path);
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), expected, path);
  }
});

test("uses event photography for completed archive cards and galleries", async () => {
  const indexResponse = await render("/archive");
  const indexHtml = await indexResponse.text();
  assert.match(indexHtml, /archive-card archive-card--featured/);
  // the big nights take the full width: Techno Special and Frequency Fest
  assert.equal((indexHtml.match(/<article class="archive-card archive-card--featured"/g) ?? []).length, 2);
  assert.match(indexHtml, /archive-card archive-card--featured[\s\S]*?View Techno Special archive/);
  assert.match(indexHtml, /archive-card archive-card--featured[\s\S]*?View Frequency Fest Vol\. 1 archive/);
  assert.ok(indexHtml.indexOf("View Techno Special archive") < indexHtml.indexOf("View Frequency Fest Vol. 1 archive"));
  assert.match(indexHtml, /frequency-fest-18\.webp/);
  assert.ok(
    indexHtml.indexOf("Frequency Fest Vol. 1") < indexHtml.indexOf("Frequency Shift 001"),
  );
  assert.match(indexHtml, /frequency-shift-001-01\.webp/);
  assert.match(indexHtml, /world-cup-01\.webp/);
  assert.match(indexHtml, /dopamine-01\.webp/);
  // the big cards carry their summary; the others keep to the picture, date and title, the summary on their own page
  assert.match(indexHtml, /two-stage mini festival at Club SAW/i);
  assert.doesNotMatch(indexHtml, /sunset boat party on the Ottawa River/i);
  const boatHtml = await (await render("/archive/boat-party")).text();
  assert.match(boatHtml, /sunset boat party on the Ottawa River/i);

  const photoArchive = await render("/archive/frequency-shift-003");
  const photoHtml = await photoArchive.text();
  assert.match(photoHtml, /frequency-shift-003-16\.webp/);
  assert.doesNotMatch(photoHtml, /placeholder|final edit pending/i);

  const reelArchive = await render("/archive/frequency-shift-004");
  const reelHtml = await reelArchive.text();
  assert.match(reelHtml, /frequency-shift-004-02\.webp/);
  assert.match(reelHtml, /Two event-night frames hold onto the red lasers/i);
  assert.doesNotMatch(reelHtml, /placeholder|final edit pending/i);

  const recordArchive = await render("/archive/solstice");
  const recordHtml = await recordArchive.text();
  assert.match(recordHtml, /Event announcement/);
  assert.doesNotMatch(recordHtml, /Event context|Record notes/);
  assert.doesNotMatch(recordHtml, /Context, lineup, venue, and original source posts are preserved here/);
  assert.doesNotMatch(recordHtml, /A documentary edit drawn from the original event record/);
  assert.doesNotMatch(recordHtml, /placeholder|image pending|image slots|final edit pending/i);
});

test("renders collective-voice editorial and event facts", async () => {
  const homepage = await render("/");
  const homepageHtml = await homepage.text();
  assert.match(homepageHtml, /Ottawa’s underground,/);
  assert.match(homepageHtml, /on its own frequency/);
  assert.match(homepageHtml, /freedom, self-expression, and a community/i);
  assert.doesNotMatch(homepageHtml, /frequency-shift-x-mooses-garage-tickets-2004491756804/);
  assert.doesNotMatch(homepageHtml, /frequency-shift-014-tickets-2002572255524/);
  assert.doesNotMatch(homepageHtml, /href="\/events\/boat-party"/);
  assert.doesNotMatch(homepageHtml, /events\/september-4/);

  const eventsPage = await render("/events");
  const eventsHtml = await eventsPage.text();
  assert.match(eventsHtml, /Frequency in the Garage/);
  assert.match(eventsHtml, /20 Nov 2026/);
  assert.doesNotMatch(eventsHtml, /frequency-shift-x-mooses-garage-tickets-2004491756804/);
  assert.doesNotMatch(eventsHtml, /Location to be announced|Details soon/i);

  // The promo lives on its event's own page, at full resolution, loading only on play.
  assert.doesNotMatch(eventsHtml, /event-promo/);
  const eventHtml = await (await render("/events/frequency-shift-014")).text();
  const promo = eventHtml.match(/<section[^>]*class="archive-films event-promo"[\s\S]*?<\/section>/)?.[0];
  assert.ok(promo, "Expected the Frequency Shift 014 promo");
  assert.match(promo, /src="\/media\/events\/frequency-shift-014-promo-1080p\.mp4"/);
  assert.match(promo, /poster="\/media\/events\/frequency-shift-014-promo-1080p-poster\.webp"/);
  assert.match(promo, /width="1920"[^>]*height="1080"/);
  assert.match(promo, /preload="none"/);
  assert.doesNotMatch(promo, /autoplay/i);

  // Nights that have ended move to a dated list and stop selling tickets.
  assert.match(eventsHtml, /Past nights/);
  assert.match(eventsHtml, /Frequency Shift 014/);
  assert.match(eventsHtml, /16 Oct 2026/);
  assert.doesNotMatch(eventsHtml, /frequency-shift-014-tickets-2002572255524/);
  assert.match(eventsHtml, /Frequency Shift: Boat Special/);
  assert.match(eventsHtml, /17 Sep 2026/);
  assert.match(eventsHtml, /04 Sep 2026/);
  assert.match(eventsHtml, /href="\/archive\/techno-special"/);
  assert.doesNotMatch(eventsHtml, /frequency-shift-techno-special-tickets-1998427471363/);
  assert.doesNotMatch(eventsHtml, /frequency-shift-boat-special-tickets-2000050919139/);

  const boatHtml = await (await render("/events/boat-party")).text();
  assert.match(boatHtml, /TOPAZ b2b EMBLEM, MAC:D b2b DANFORD, FASTR b2b CAMILLIE, and SEB B b2b BALLA/);
  assert.match(boatHtml, /Boarding starts at 6:30 PM/);
  assert.match(boatHtml, /7 PM to 11 PM/);
  assert.match(boatHtml, /19\+ with valid ID required/);
  assert.match(boatHtml, /Parc Jacques-Cartier · 160 Rue Laurier, Gatineau, QC/);
  assert.match(boatHtml, /Past event/);
  assert.doesNotMatch(boatHtml, /frequency-shift-boat-special-tickets-2000050919139/);

  const technoHtml = await (await render("/events/september-4")).text();
  assert.match(technoHtml, /href="\/archive\/techno-special"/);

  const octoberHtml = await (await render("/events/frequency-shift-014")).text();
  assert.match(octoberHtml, /Barry, Balla B2B Evander, Sean Vincent, and Tev.N/);
  assert.match(octoberHtml, /Past event/);
  assert.doesNotMatch(octoberHtml, /frequency-shift-014-tickets-2002572255524/);

  const garageHtml = await (await render("/events/frequency-in-the-garage")).text();
  assert.match(garageHtml, /Moose’s Garage/);
  assert.match(garageHtml, /Justus Walker, FASTR B2B Boukine, Moose B2B Seb B, and Caploch/);
  assert.match(garageHtml, /10 PM to 2:30 AM/);
  assert.match(garageHtml, /19\+ and bring valid ID/);
  assert.match(garageHtml, /Tickets are on sale now/);
  assert.match(garageHtml, /Past event/);
  assert.match(garageHtml, /<li>Caploch<\/li>/);
  assert.doesNotMatch(garageHtml, /frequency-shift-x-mooses-garage-tickets-2004491756804/);
  assert.doesNotMatch(garageHtml, /data-event-end=/);

  // Labels carry facts, not filler.
  assert.doesNotMatch(homepageHtml, /Next transmission|FS \/ LIVE|>Signal<|>Room</);
  // with nothing on sale there is no floating next-event bar
  assert.doesNotMatch(homepageHtml, /class="next-bar"/);

  const about = await render("/about");
  const aboutHtml = await about.text();
  assert.match(aboutHtml, /intimacy of a local room/i);
  assert.match(aboutHtml, /Made together/i);
  assert.doesNotMatch(aboutHtml, /70 people|nearly 200/i);
  assert.match(aboutHtml, /DMdwuDnvnKH/);

  const contact = await render("/contact");
  const contactHtml = await contact.text();
  assert.match(contactHtml, /@frequency___shift/);
  assert.doesNotMatch(contactHtml, /Instagram is currently the active route/);

  const factChecks = [
    ["/archive/frequency-shift-003", /GRIDWRKS/],
    ["/archive/frequency-shift-004", /Maggie Tipenko/],
    ["/archive/frequency-shift-005", /opened at 10 PM/],
    ["/archive/world-cup", /free-entry edition ran from 9 PM to 2 AM/],
    ["/archive/solstice", /222 Slater Street/],
    ["/archive/dopamine", /8 PM opening/],
  ];

  for (const [path, expected] of factChecks) {
    const response = await render(path);
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), expected, path);
  }

  const ogs018 = await render("/archive/frequency-shift-003");
  const ogs018Html = await ogs018.text();
  assert.match(ogs018Html, /later released the full sets/i);
  assert.match(ogs018Html, /DPAOdRxDzCV/);
  assert.match(ogs018Html, /DPNJv_KEW9M/);
  assert.match(ogs018Html, /DPXgfzYEZX9/);

  const ogs041 = await render("/archive/frequency-shift-004");
  const ogs041Html = await ogs041.text();
  assert.match(ogs041Html, /ran it back/i);
  assert.match(ogs041Html, /DSfs0EuDE7I/);
});

test("publishes only finished event records in the sitemap", async () => {
  const response = await render("/sitemap.xml");
  assert.equal(response.status, 200);
  const sitemap = await response.text();
  assert.doesNotMatch(sitemap, /next-frequency-shift/);
  assert.match(sitemap, /events\/the-experiment/);
  assert.match(sitemap, /events\/september-4/);
  assert.match(sitemap, /events\/boat-party/);
  assert.match(sitemap, /events\/frequency-shift-014/);
  assert.match(sitemap, /events\/frequency-in-the-garage/);
  assert.match(sitemap, /archive\/frequency-fest/);
});

test("keeps scaffold language out of public pages", async () => {
  const routes = [
    "/events",
    "/events/september-4",
    "/events/boat-party",
    "/events/frequency-shift-014",
    "/events/frequency-in-the-garage",
    "/archive",
    "/archive/frequency-shift-005",
    "/archive/solstice",
    "/privacy",
    "/terms",
  ];
  const scaffoldLanguage =
    /placeholder|image pending|image slots|final edit pending|draft only|policy scaffold|content-ready shell|details soon|not yet available/i;

  for (const path of routes) {
    const response = await render(path);
    assert.equal(response.status, 200, path);
    assert.doesNotMatch(await response.text(), scaffoldLanguage, path);
  }
});

test("keeps reveal motion from clipping interactive glow effects", async () => {
  const styles = await readFile(globalStylesPath, "utf8");
  const generalRevealRule = styles.match(
    /\.motion-enabled \[data-reveal\]\.is-revealed\s*\{([^}]*)\}/,
  );

  assert.ok(generalRevealRule, "general revealed-state rule is present");
  assert.doesNotMatch(generalRevealRule[1], /clip-path/);
  assert.match(
    styles,
    /\.motion-enabled \[data-reveal="clip"\]\.is-revealed\s*\{[^}]*clip-path:\s*inset\(0\)/,
  );
});

test("gives touch devices scroll-driven neon states without horizontal spill", async () => {
  const [styles, motion] = await Promise.all([
    readFile(globalStylesPath, "utf8"),
    readFile(siteMotionPath, "utf8"),
  ]);

  assert.match(styles, /html\s*\{[^}]*overflow-x:\s*clip/);
  assert.match(styles, /\.mobile-neon-enabled \.button\.is-mobile-neon-active/);
  assert.match(styles, /\.mobile-neon-enabled \.event-card\.is-mobile-neon-active/);
  assert.match(motion, /mobileNeonObserver\s*=\s*new IntersectionObserver/);
  assert.match(motion, /rootMargin:\s*"-18% 0px -18% 0px"/);
  assert.match(motion, /is-mobile-neon-active/);
});

test("renders page titles without waiting for client-side reveal motion", async () => {
  const response = await render("/about");
  const html = await response.text();

  assert.match(html, /<h1 class="page-title">About<\/h1>/);
  assert.match(html, /<h2>Built for the dancefloor\.<\/h2>/);
  assert.match(html, /<h2>Made together\.<\/h2>/);
  assert.doesNotMatch(
    html,
    /<h1[^>]*class="page-title"[^>]*data-reveal/,
  );
});

test("keeps the glass material lab local-only", async () => {
  const response = await render("/glass-lab");
  assert.equal(response.status, 404);

  const sitemapResponse = await render("/sitemap.xml");
  assert.doesNotMatch(await sitemapResponse.text(), /glass-lab/);

  const clientFiles = await readdir(builtClientRoot, { recursive: true });
  assert.doesNotMatch(
    clientFiles.join("\n"),
    /(?:glass-demo|glass-lab|realtime-glass|true-glass)/i,
  );

  const clientText = (
    await Promise.all(
      clientFiles
        .filter((path) => /\.(?:js|css)$/.test(path))
        .map((path) => readFile(`${builtClientRoot}${path}`, "utf8")),
    )
  ).join("\n");
  assert.doesNotMatch(clientText, /True glass system|realtimeGlassLens|glass-lab-root/);
});

test("ships every declared archive photograph as responsive WebP assets", async () => {
  const expectedCounts = {
    "techno-special": 16,
    "frequency-fest": 27,
    "frequency-shift-001": 20,
    "frequency-shift-002": 11,
    "frequency-shift-003": 16,
    "frequency-shift-004": 2,
    "world-cup": 10,
    dopamine: 20,
  };

  for (const [slug, count] of Object.entries(expectedCounts)) {
    const directory = `${builtArchiveRoot}${slug}`;
    const filenames = (await readdir(directory))
      .filter((filename) => /-\d{2}\.webp$/.test(filename))
      .toSorted();
    assert.equal(filenames.length, count, slug);

    for (let index = 1; index <= count; index += 1) {
      const filename = `${slug}-${String(index).padStart(2, "0")}.webp`;
      assert.equal(filenames[index - 1], filename, `${slug} sequence`);
      const image = await readFile(`${directory}/${filename}`);
      assert.ok(image.length > 12, filename);
      assert.equal(image.subarray(0, 4).toString("ascii"), "RIFF", filename);
      assert.equal(image.subarray(8, 12).toString("ascii"), "WEBP", filename);

      const mobileImage = await readFile(
        `${directory}/${slug}-${String(index).padStart(2, "0")}-480.webp`,
      );
      assert.equal(mobileImage.subarray(8, 12).toString("ascii"), "WEBP", filename);
    }
  }
});

test("keeps archive films playable without JavaScript and styled with it", async () => {
  const html = await (await render("/archive/techno-special")).text();
  const films = html.match(/<figure class="archive-film">[\s\S]*?<\/figure>/g) ?? [];

  assert.equal(films.length, 6);
  for (const film of films) {
    assert.match(film, /<video controls=""/);
    assert.match(film, /<button class="archive-film__play" type="button" hidden="" aria-label="Play [^"]+"/);
  }
});

test("plays recorded sets in place, loading nothing from YouTube until play is pressed", async () => {
  const html = await (await render("/sets")).text();
  const lead = html.match(/<article class="set set--lead"[\s\S]*?<\/article>/)?.[0] ?? "";

  // the play button is a link to the set on YouTube (so it works without the script) that the script plays in place
  assert.match(lead, /id="sean-vincent-014"/);
  assert.match(
    lead,
    /<a class="set-player__start" href="https:\/\/www\.youtube\.com\/watch\?v=tj1IedEOPUU"[^>]*data-set-player="tj1IedEOPUU"/,
  );
  assert.match(lead, /Play the Sean Vincent set \(1 hr 14 min\)/);
  assert.match(lead, /1:14:08/);
  assert.match(lead, /src="\/media\/sets\/sean-vincent-014-1280\.webp"/);
  assert.match(lead, /Frequency Shift 014[\s\S]*GRIDWRKS, Ottawa[\s\S]*Oct 16, 2026/);
  assert.match(lead, /href="\/events\/frequency-shift-014"/);
  // the earlier set moves under it
  const more = html.match(/<section class="sets-more"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(more, /id="balla-b2b-evander-014"[\s\S]*data-set-player="myk33DUc0D4"[\s\S]*1:16:34/);
  // nothing from YouTube is on the page before play: no player, no images from its servers
  assert.doesNotMatch(html, /<iframe/);
  assert.doesNotMatch(html, /ytimg\.com|youtube-nocookie/);
  assert.match(html, /<script src="\/set-player\.js" defer="?"?/);

  const script = await readFile(new URL("../public/set-player.js", import.meta.url), "utf8");
  assert.match(script, /document\.addEventListener\("click"/);
  assert.match(script, /https:\/\/www\.youtube-nocookie\.com\/embed\//);

  for (const slug of ["sean-vincent-014", "balla-b2b-evander-014"]) {
    for (const width of [640, 1280]) {
      const image = await readFile(`${builtClientRoot}media/sets/${slug}-${width}.webp`);
      assert.equal(image.subarray(8, 12).toString("ascii"), "WEBP", `${slug} ${width}`);
    }
  }

  const night = await (await render("/events/frequency-shift-014")).text();
  assert.match(night, /href="\/sets"[^>]*>Watch the sets</);

  const privacy = await (await render("/privacy")).text();
  assert.match(privacy, /hosted on YouTube\. Nothing\s+from YouTube loads until you press play/);
});
