// The home page's featured night (app/page.tsx, `.home-feature`): a wide stage of five photographs with small frames
// along its foot. Pressing a frame, or resting the pointer on it, brings its photograph forward with a slow
// cross-fade. Until the visitor picks one, the stage moves on by itself every few seconds, but only while it is on
// screen and the tab is in front; once they pick, it stays where they put it. With reduced motion it never moves by
// itself. Plain script: it runs in the static export, which ships no React, and looks for the stage again whenever
// the page is swapped in place.
//
// It is loaded on every page, so it also carries these trials, each off unless named in ?try= (comma list, or
// ?try=all), judged side by side before one is kept:
//   page-feature    the stage fetches only the photograph on show; the next is fetched once the stage is on screen
//                   and each after that as the one before it comes forward (all of them once the pointer reaches the
//                   small frames), and a photograph is never brought forward before it has arrived
//   page-reel       the reel of photographs stops drifting while it is off the screen
//   page-beam       the point of light on the line between sections runs in a piece of its own, moved by transform
//                   ("Between sections" in app/globals.css): one is put in each line, and stops while off the screen
//   page-flyerfill  the blurred flyer filling an archive card behind its flyer is a small copy blurred ahead of time
//                   (public/media/events/*-fill.webp) instead of the flyer blurred as the page is drawn
//   page-posters    an event's poster (Events page, home page) offers its 480-wide copy, to screens that need no more
// The trials change the page's own markup, so they run on the static pages only (on the development server React
// owns that markup and would find it changed under it).
(function () {
  "use strict";
  if (window.frequencyShiftFeature) return;
  window.frequencyShiftFeature = true;

  var TRY = document.querySelector("[data-static-pages-runtime]") ? (new URLSearchParams(location.search).get("try") || "").split(",") : [];
  // trials on by default (see components/laser-room/try.ts: ?try=none for the way it was, ?try=-name drops one)
  var ON = ["page-reel", "page-beam"];
  function tried(n) {
    if (TRY.indexOf(n) >= 0 || TRY.indexOf("all") >= 0) return true;
    return ON.indexOf(n) >= 0 && TRY.indexOf("none") < 0 && TRY.indexOf("-" + n) < 0;
  }
  var lazy = tried("page-feature");

  var EVERY = 6500;
  // stages already started (kept here, not written on the page, so the page's own markup is left as it came)
  var started = typeof WeakSet === "function" ? new WeakSet() : null;
  var still = matchMedia("(prefers-reduced-motion: reduce)");
  // the stages running, so one the page has let go of can be stopped when the page changes
  var running = [];
  var fine = matchMedia("(hover: hover) and (pointer: fine)");

  function start(section) {
    if (!started || started.has(section)) return;
    started.add(section);
    var frames = section.querySelectorAll(".home-feature__frame");
    var picks = section.querySelectorAll(".home-feature__pick");
    if (frames.length < 2) return;
    var current = 0;
    var chosen = false;
    var inView = false;
    var hovering = false;
    var timer = 0;
    var watcher = null;
    var wanted = 0;

    // (page-feature) a frame's photograph kept back until it is wanted, then fetched; `then` once it can be shown
    function hold(img) {
      img.__src = [img.getAttribute("srcset"), img.getAttribute("src")];
      img.removeAttribute("srcset");
      img.removeAttribute("src");
    }
    function fetch(img, then) {
      if (img.__src) {
        img.loading = "eager";
        if (img.__src[0]) img.setAttribute("srcset", img.__src[0]);
        img.setAttribute("src", img.__src[1]);
        img.__src = null;
      }
      if (!then) return;
      // (decoded first, so the cross-fade never starts on an empty frame)
      var go = function () {
        img.decode().then(then, then);
      };
      if (img.complete && img.naturalWidth) go();
      else {
        img.addEventListener("load", go, { once: true });
        img.addEventListener("error", then, { once: true });
      }
    }
    if (lazy) for (var f = 1; f < frames.length; f++) hold(frames[f]);
    function bring(i, then) {
      wanted = i;
      if (!lazy) return then();
      fetch(frames[i], function () {
        if (wanted === i) then();
      });
    }

    function show(i) {
      if (i === current) return;
      current = i;
      for (var k = 0; k < frames.length; k++) {
        if (k === i) {
          frames[k].setAttribute("data-shown", "");
          frames[k].removeAttribute("aria-hidden");
        } else {
          frames[k].removeAttribute("data-shown");
          frames[k].setAttribute("aria-hidden", "true");
        }
      }
      for (var j = 0; j < picks.length; j++) picks[j].setAttribute("aria-pressed", j === i ? "true" : "false");
      // (page-feature) the one after it starts on its way
      if (lazy) fetch(frames[(i + 1) % frames.length]);
    }

    function schedule() {
      clearTimeout(timer);
      // (the page moved on without a reload, taking the stage with it: let it go)
      if (!section.isConnected) {
        document.removeEventListener("visibilitychange", schedule);
        if (watcher) watcher.disconnect();
        return;
      }
      if (chosen || still.matches || !inView || hovering || document.hidden) return;
      timer = setTimeout(function () {
        bring((current + 1) % frames.length, function () {
          show(wanted);
          schedule();
        });
      }, EVERY);
    }

    function pick(i) {
      chosen = true;
      clearTimeout(timer);
      bring(i, function () {
        show(i);
      });
    }

    Array.prototype.forEach.call(picks, function (button) {
      var i = +button.getAttribute("data-show");
      button.addEventListener("click", function () {
        pick(i);
      });
      button.addEventListener("pointerenter", function () {
        if (fine.matches) pick(i);
      });
    });

    section.addEventListener("pointerenter", function () {
      hovering = true;
      schedule();
    });
    // (page-feature) the pointer at the small frames, or a key on them: every photograph is fetched
    var strip = section.querySelector(".home-feature__frames");
    if (lazy && strip) {
      var all = function () {
        for (var k = 0; k < frames.length; k++) fetch(frames[k]);
      };
      strip.addEventListener("pointerenter", all);
      strip.addEventListener("focusin", all);
    }
    section.addEventListener("pointerleave", function () {
      hovering = false;
      schedule();
    });
    document.addEventListener("visibilitychange", schedule);

    if ("IntersectionObserver" in window) {
      watcher = new IntersectionObserver(
        function (entries) {
          inView = entries[entries.length - 1].isIntersecting;
          if (lazy && inView) fetch(frames[(current + 1) % frames.length]);
          schedule();
        },
        { threshold: 0.4 },
      );
      watcher.observe(section);
    }
    running.push({ section: section, stop: schedule });
  }

  function scan() {
    running = running.filter(function (r) {
      if (r.section.isConnected) return true;
      r.stop();
      return false;
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-feature]"), start);
    if (tried("page-reel")) Array.prototype.forEach.call(document.querySelectorAll(".home-reel"), reel);
    if (tried("page-beam")) Array.prototype.forEach.call(document.querySelectorAll(BEAMS), beam);
    if (tried("page-flyerfill")) Array.prototype.forEach.call(document.querySelectorAll("img.archive-card__flyer-fill:not([data-fill])"), fill);
    if (tried("page-posters")) Array.prototype.forEach.call(document.querySelectorAll(".event-card__image:not([sizes]), .home-event__media img:not([sizes])"), poster);
  }

  // ---- the trials' own parts ----
  var seen = typeof WeakSet === "function" ? new WeakSet() : null;
  function once(el) {
    if (!seen || seen.has(el)) return false;
    seen.add(el);
    return true;
  }
  var away =
    TRY.join("") && "IntersectionObserver" in window
      ? new IntersectionObserver(
          function (entries) {
            entries.forEach(function (e) {
              var off = !e.isIntersecting;
              if (e.target.classList.contains("home-reel")) {
                var track = e.target.querySelector(".home-reel__track");
                if (track) track.style.animationPlayState = off ? "paused" : "";
              } else e.target.classList.toggle("is-away", off);
            });
          },
          { rootMargin: "64px 0px" },
        )
      : null;

  // page-reel: the reel stops while off the screen (on it, the pointer still stops it as before)
  function reel(el) {
    if (away && once(el)) away.observe(el);
  }

  // page-beam: a running light put in each line between sections
  var BEAMS = ".home-feature, .home-memory, .home-manifesto, .page-shell .section--rule, .page-shell > .detail-grid, .archive-detail-layout";
  function beam(host) {
    if (!once(host)) return;
    var run = document.createElement("span");
    run.className = "beam-run";
    run.setAttribute("aria-hidden", "true");
    run.appendChild(document.createElement("i"));
    host.appendChild(run);
    if (away) away.observe(run);
  }

  // page-flyerfill: the fill blurred ahead of time, in the card's shape on a computer (frequency-in-the-garage-480.webp:
  // frequency-in-the-garage-fill.webp) or on a phone (-fill-phone.webp), where the card is squarer
  function fill(img) {
    var src = img.getAttribute("src") || "";
    if (!/-480\.webp$/.test(src)) return;
    img.setAttribute("data-fill", "");
    img.setAttribute("src", src.replace(/-480\.webp$/, matchMedia("(max-width: 760px)").matches ? "-fill-phone.webp" : "-fill.webp"));
  }

  // page-posters: the poster's 480-wide copy beside it, the browser choosing by the width it is drawn at
  function poster(img) {
    var src = img.getAttribute("src") || "";
    if (!/\.webp$/.test(src) || /-480\.webp$/.test(src)) return;
    img.setAttribute("sizes", "auto, (max-width: 760px) 100vw, 40vw");
    img.setAttribute("srcset", src.replace(/\.webp$/, "-480.webp") + " 480w, " + src + " " + (img.getAttribute("width") || 1200) + "w");
  }

  if (document.readyState === "loading") addEventListener("DOMContentLoaded", scan);
  else scan();
  // (looked for again only when something is put in the page, not for every change of text in it)
  new MutationObserver(function (records) {
    for (var i = 0; i < records.length; i++) {
      var added = records[i].addedNodes;
      for (var n = 0; n < added.length; n++) {
        if (added[n].nodeType === 1) return scan();
      }
    }
  }).observe(document.body || document.documentElement, { childList: true, subtree: true });
})();
