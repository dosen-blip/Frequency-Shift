// The home page's featured night (app/page.tsx, `.home-feature`): a wide stage of five photographs with small frames
// along its foot. Pressing a frame, or resting the pointer on it, brings its photograph forward with a slow
// cross-fade. Until the visitor picks one, the stage moves on by itself every few seconds, but only while it is on
// screen and the tab is in front; once they pick, it stays where they put it. With reduced motion it never moves by
// itself. Plain script: it runs in the static export, which ships no React, and looks for the stage again whenever
// the page is swapped in place.
(function () {
  "use strict";
  if (window.frequencyShiftFeature) return;
  window.frequencyShiftFeature = true;

  var EVERY = 6500;
  // stages already started (kept here, not written on the page, so the page's own markup is left as it came)
  var started = typeof WeakSet === "function" ? new WeakSet() : null;
  var still = matchMedia("(prefers-reduced-motion: reduce)");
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
    }

    function schedule() {
      clearTimeout(timer);
      if (chosen || still.matches || !inView || hovering || document.hidden) return;
      timer = setTimeout(function () {
        show((current + 1) % frames.length);
        schedule();
      }, EVERY);
    }

    function pick(i) {
      chosen = true;
      clearTimeout(timer);
      show(i);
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
    section.addEventListener("pointerleave", function () {
      hovering = false;
      schedule();
    });
    document.addEventListener("visibilitychange", schedule);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        function (entries) {
          inView = entries[entries.length - 1].isIntersecting;
          schedule();
        },
        { threshold: 0.4 },
      ).observe(section);
    }
  }

  function scan() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-feature]"), start);
  }

  if (document.readyState === "loading") addEventListener("DOMContentLoaded", scan);
  else scan();
  new MutationObserver(scan).observe(document.body || document.documentElement, { childList: true, subtree: true });
})();
