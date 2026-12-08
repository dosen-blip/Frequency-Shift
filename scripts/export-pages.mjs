import { createHash } from "node:crypto";
import { access, cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Build-level trials, for changes that cannot be switched by the page's address (?try=): TRY_BUILD=name,name (or
// all), as in vite.config.ts. Without the variable the export is exactly as before.
//   assets-minify: the page scripts from public/ go out minified (Vite's own minifier, no new package); the files in
//     public/ stay as written, readable.
//   assets-version: every page script, and the room's code that laser-hero.js loads, carries ?v= (the release, or
//     a hash of the scripts when there is none), so a copy a browser kept from the last release is never run
//     against this one's pages (GitHub Pages lets browsers keep files ten minutes).
//   assets-nojpg: the archive's original .jpg photographs stay out of the export: nothing shows them (the site uses
//     their .webp copies), they only make the upload larger.
// Kept on 7 December 2026: assets-nojpg is on by default (TRY_BUILD=none or -assets-nojpg builds without it).
const tryBuild = (process.env.TRY_BUILD ?? "").split(",").filter(Boolean);
const BUILD_ON = ["assets-tailwind-lite", "assets-nojpg"];
const triedBuild = (name) =>
  tryBuild.includes(name) || tryBuild.includes("all") || (BUILD_ON.includes(name) && !tryBuild.includes("none") && !tryBuild.includes("-" + name));

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const clientRoot = fileURLToPath(new URL("../dist/client/", import.meta.url));
const outputRoot = fileURLToPath(new URL("../out/", import.meta.url));

function normalizeBasePath(value) {
  const trimmed = (value ?? "").trim();
  if (!trimmed || trimmed === "/") return "";
  return `/${trimmed.replace(/^\/+|\/+$/g, "")}`;
}

const basePath = normalizeBasePath(
  process.env.PAGES_BASE_PATH ?? "/Frequency-Shift",
);
const pagesOrigin = (process.env.PAGES_ORIGIN ?? "https://dosen-blip.github.io").replace(
  /\/$/,
  "",
);
const pagesRelease = process.env.PAGES_RELEASE?.trim();
const runtimeVersion = pagesRelease
  ? `?v=${encodeURIComponent(pagesRelease.slice(0, 12))}`
  : "";
// the page scripts' version: as before (static-pages.js only, and only with a release) unless assets-version is on
let scriptVersion = runtimeVersion;

function prefixSrcset(value) {
  return value
    .split(",")
    .map((candidate) => {
      const match = candidate.match(/^(\s*)\/(?!\/)(.*)$/s);
      if (!match) return candidate;
      const baseSegment = basePath.slice(1);
      if (
        baseSegment &&
        (match[2] === baseSegment || match[2].startsWith(`${baseSegment}/`))
      ) {
        return candidate;
      }
      return `${match[1]}${basePath}/${match[2]}`;
    })
    .join(",");
}

function stripClientRuntime(html) {
  return html
    .replace(
      /<link\b(?=[^>]*\brel=["']modulepreload["'])[^>]*>/gi,
      "",
    )
    .replace(
      /<script\b[^>]*\bid=["']_R_["'][^>]*>[\s\S]*?<\/script>/gi,
      "",
    )
    .replace(
      /<script\b[^>]*>\s*self\.__VINEXT_[\s\S]*?<\/script>/gi,
      "",
    );
}

function addTrailingSlashesToRouteHrefs(html) {
  return html.replace(
    /(\bhref=["'])(\/[^"'?#]*)([?#][^"']*)?(["'])/gi,
    (match, opening, pathname, suffix = "", closing) => {
      if (basePath && pathname !== basePath && !pathname.startsWith(`${basePath}/`)) {
        return match;
      }

      const lastSegment = pathname.split("/").filter(Boolean).at(-1) ?? "";
      if (!pathname.endsWith("/") && !lastSegment.includes(".")) pathname += "/";
      return `${opening}${pathname}${suffix}${closing}`;
    },
  );
}

function rewriteHtml(html) {
  let rewritten = stripClientRuntime(html).replace(
    /(\b(?:href|src|action|content|poster|data-rsc-css-href)=["'])\/(?!\/)/gi,
    (match, opening, offset, source) => {
      const remainder = source.slice(offset + match.length);
      const baseSegment = basePath.slice(1);
      if (
        baseSegment &&
        (remainder === baseSegment || remainder.startsWith(`${baseSegment}/`))
      ) {
        return match;
      }
      return `${opening}${basePath}/`;
    },
  );

  if (basePath) {
    const baseSegment = basePath.slice(1);
    rewritten = rewritten.replace(
      /(["'])\/(?![\/>\s])/g,
      (match, quote, offset, source) => {
        const remainder = source.slice(offset + 2);
        if (
          remainder === baseSegment ||
          remainder.startsWith(`${baseSegment}/`)
        ) {
          return match;
        }
        return `${quote}${basePath}/`;
      },
    );
  }

  rewritten = rewritten.replace(
    /(\b(?:srcset|imagesrcset)=["'])([^"']*)(["'])/gi,
    (_match, opening, value, closing) =>
      `${opening}${prefixSrcset(value)}${closing}`,
  );

  rewritten = rewritten.replace(/url\(\/(?!\/)/gi, `url(${basePath}/`);
  rewritten = addTrailingSlashesToRouteHrefs(rewritten);
  if (triedBuild("assets-version")) {
    rewritten = rewritten.replace(
      new RegExp(`(<script\\b[^>]*\\bsrc=["']${basePath}/[\\w-]+\\.js)(["'])`, "g"),
      `$1${scriptVersion}$2`,
    );
  }
  return rewritten.replace(
    "</body>",
    `<script src="${basePath}/static-pages.js${scriptVersion}" defer data-static-pages-runtime></script></body>`,
  );
}

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function routeOutputPath(pathname) {
  const cleanPath = pathname.replace(/^\/+|\/+$/g, "");
  return cleanPath
    ? fileURLToPath(new URL(`../out/${cleanPath}/index.html`, import.meta.url))
    : fileURLToPath(new URL("../out/index.html", import.meta.url));
}

const workerUrl = new URL("../dist/server/index.js", import.meta.url);
workerUrl.searchParams.set("pages-export", Date.now().toString());
const { default: worker } = await import(workerUrl.href);

const runtimeEnv = {
  ASSETS: {
    fetch: async () => new Response("Not found", { status: 404 }),
  },
};
const runtimeContext = {
  waitUntil() {},
  passThroughOnException() {},
};

async function fetchBuiltRoute(pathname) {
  return worker.fetch(
    new Request(`http://frequency-shift.local${pathname}`, {
      headers: { accept: "text/html" },
    }),
    runtimeEnv,
    runtimeContext,
  );
}

const sitemapResponse = await fetchBuiltRoute("/sitemap.xml");
if (!sitemapResponse.ok) {
  throw new Error(`Could not render sitemap.xml (${sitemapResponse.status})`);
}

const sourceSitemap = await sitemapResponse.text();
const routes = [
  ...new Set([
    "/",
    ...[...sourceSitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(
      ([, location]) => {
        const pathname = new URL(location).pathname;
        if (
          basePath &&
          (pathname === basePath || pathname.startsWith(`${basePath}/`))
        ) {
          return pathname.slice(basePath.length) || "/";
        }
        return pathname;
      },
    ),
  ]),
];

await rm(outputRoot, { recursive: true, force: true });
await mkdir(outputRoot, { recursive: true });
await cp(clientRoot, outputRoot, {
  recursive: true,
  filter: (source) => !(triedBuild("assets-nojpg") && /[\\/]media[\\/]archive[\\/].*\.jpe?g$/i.test(source)),
});

// the page scripts copied from public/ (the room's own code is built minified already)
const pageScripts = (await readdir(outputRoot)).filter((name) => name.endsWith(".js"));
if (triedBuild("assets-version")) {
  if (!pagesRelease) {
    const hash = createHash("sha256");
    for (const name of [...pageScripts, "laser-room/laser-room.js"].sort()) {
      hash.update(await readFile(fileURLToPath(new URL(`../out/${name}`, import.meta.url))));
    }
    scriptVersion = `?v=${hash.digest("hex").slice(0, 10)}`;
  }
  // laser-hero.js loads the room's code: the same version on it (the room's own chunks are named by their content)
  const heroPath = fileURLToPath(new URL("../out/laser-hero.js", import.meta.url));
  const hero = await readFile(heroPath, "utf8");
  const bundle = '"/laser-room/laser-room.js"';
  if (!hero.includes(bundle)) throw new Error("assets-version: laser-hero.js no longer names /laser-room/laser-room.js");
  await writeFile(heroPath, hero.replace(bundle, `"/laser-room/laser-room.js${scriptVersion}"`));
}
if (triedBuild("assets-minify")) {
  const { minifySync } = await import("rolldown/utils");
  for (const name of pageScripts) {
    const path = fileURLToPath(new URL(`../out/${name}`, import.meta.url));
    const { code, errors } = minifySync(name, await readFile(path, "utf8"), {
      // plain scripts: their top-level names stay (others read them), and nothing newer than the site's oldest target
      compress: { target: "safari13" },
      mangle: { toplevel: false },
      codegen: { removeWhitespace: true },
    });
    if (errors.length) throw new Error(`assets-minify: ${name}: ${errors.map((e) => e.message).join("; ")}`);
    await writeFile(path, code);
  }
}

for (const route of routes) {
  const response = await fetchBuiltRoute(route);
  if (!response.ok) {
    throw new Error(`Could not render ${route} (${response.status})`);
  }

  const outputPath = routeOutputPath(route);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, rewriteHtml(await response.text()));
}

const notFoundResponse = await fetchBuiltRoute("/__static_pages_not_found__");
await writeFile(
  fileURLToPath(new URL("../out/404.html", import.meta.url)),
  rewriteHtml(await notFoundResponse.text()),
);
await writeFile(fileURLToPath(new URL("../out/.nojekyll", import.meta.url)), "");

const deployedSitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map((route) => {
    const suffix = route === "/" ? "/" : `${route.replace(/\/+$/, "")}/`;
    return `  <url><loc>${escapeXml(`${pagesOrigin}${basePath}${suffix}`)}</loc></url>`;
  })
  .join("\n")}
</urlset>
`;
await writeFile(
  fileURLToPath(new URL("../out/sitemap.xml", import.meta.url)),
  deployedSitemap,
);

// Confirm the copied client bundle is present before reporting success.
await access(fileURLToPath(new URL("../out/assets/", import.meta.url)));

console.log(
  `Exported ${routes.length} routes from ${projectRoot} for ${pagesOrigin}${basePath}/`,
);
