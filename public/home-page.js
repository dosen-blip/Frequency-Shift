// Two things for the home page.
//
// The flyers row: the page carries each past night's flyer once (each a link to its night); here they repeat, as copies hidden from screen
// readers, until the row is as long as the photographs' row above it, so the two rows pass each other end to end.
//
// The landing: a scroll that stops between the hero and the section after it (the announcement, or the
// next event) is carried on in the direction it was going. Going down, the page glides until that section is in
// place (the announcement centred on the screen, the next event at the top); going back up, until the hero fills
// the screen again. Below that section the page scrolls freely. It waits for a finger to lift and for a fling to
// finish before it moves, and never fights a scroll in progress. Plain script: it runs in the static export, which
// ships no React, and looks for the hero again whenever the page changes.
(function () {
  "use strict";
  if (window.frequencyShiftLanding) return;
  window.frequencyShiftLanding = true;

  var still = matchMedia("(prefers-reduced-motion: reduce)");
  var rest = scrollY; // where the page last came to rest
  var startY = null; // where the current scroll began
  var touching = false;
  var gliding = false;
  var timer = 0;

  function landing() {
    if (!document.querySelector(".home-hero")) return null;
    var pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    var feature = document.querySelector("#next-event > .countdown-feature");
    var section = document.getElementById("next-event");
    if (!section) return null;
    var r = (feature || section).getBoundingClientRect();
    var y = feature ? r.top + scrollY - (innerHeight + pad - r.height) / 2 : r.top + scrollY - pad;
    return Math.max(0, Math.round(y));
  }

  function glide(to) {
    gliding = true;
    scrollTo({ top: to, behavior: still.matches ? "auto" : "smooth" });
  }

  function settle() {
    timer = 0;
    if (touching) return;
    var from = startY;
    startY = null;
    rest = scrollY;
    if (gliding) {
      gliding = false;
      return;
    }
    var end = landing();
    var y = scrollY;
    if (end === null || from === null || y <= 1 || y >= end - 1) return;
    glide(y > from ? end : 0);
  }

  addEventListener(
    "scroll",
    function () {
      if (startY === null) startY = rest;
      clearTimeout(timer);
      timer = setTimeout(settle, 140);
    },
    { passive: true },
  );
  function fillFlyers() {
    var row = document.querySelector(".home-reel__track--flyers");
    if (!row || row.hasAttribute("data-filled")) return;
    var originals = Array.prototype.slice.call(row.children);
    if (!originals.length) return;
    row.setAttribute("data-filled", "");
    var need = row.getBoundingClientRect().width;
    var each = originals[0].getBoundingClientRect().width || 200;
    var gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    var have = originals.length * (each + gap);
    for (var i = 0; have < need + innerWidth && i < 200; i++) {
      // each flyer is a link to its night: the copies open it too, but are left out for screen readers and the Tab key
      var copy = originals[i % originals.length].cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      copy.setAttribute("tabindex", "-1");
      var picture = copy.querySelector("img") || copy;
      picture.alt = "";
      row.appendChild(copy);
      have += each + gap;
    }
  }
  // after the page's own script has taken it over, and again whenever the page is swapped in place
  function soon() {
    setTimeout(fillFlyers, 400);
  }
  if (document.readyState === "complete") soon();
  else addEventListener("load", soon);
  new MutationObserver(function () {
    if (document.querySelector(".home-reel__track--flyers:not([data-filled])")) soon();
  }).observe(document.body || document.documentElement, { childList: true, subtree: true });

  addEventListener("touchstart", function () { touching = true; }, { passive: true });
  addEventListener(
    "touchend",
    function () {
      touching = false;
      clearTimeout(timer);
      timer = setTimeout(settle, 140);
    },
    { passive: true },
  );
})();
