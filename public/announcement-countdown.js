// Keeps the announcement countdown running (components/announcement-countdown.tsx), once a second. When it reaches
// zero the countdown leaves and the line marked `data-countdown-after` beside it comes back, so the page never sits
// at zero. Plain script: it runs in the static export, which ships no React, and finds new countdowns as the page
// changes.
(function () {
  "use strict";
  if (window.frequencyShiftCountdown) return;
  window.frequencyShiftCountdown = true;

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  // On the app server the page's own script takes the page over after it loads (hydration). Changing the numbers
  // before then would make it find a page that no longer matches the one it was sent and draw the page again,
  // dropping the layers other scripts added (the smoke). So each countdown waits until React has taken it over;
  // the static site has no React, and starts at once.
  var isStatic = !!document.querySelector("[data-static-pages-runtime]");
  var claimed = typeof WeakSet === "function" ? new WeakSet() : null;
  function owned(el) {
    if (isStatic || (claimed && claimed.has(el))) return true;
    for (var key in el) {
      if (key.indexOf("__reactFiber$") === 0) {
        if (claimed) claimed.add(el);
        return true;
      }
    }
    return false;
  }

  // A number is changed in place, in the text it already has: putting new text in its place would be a change to the
  // page's structure, which the scripts that watch for new content (a page arriving) would each look into, every second.
  function write(b, v) {
    var t = b.firstChild;
    if (t && t.nodeType === 3 && !t.nextSibling) {
      if (t.nodeValue !== v) t.nodeValue = v;
    } else if (b.textContent !== v) b.textContent = v;
  }

  function tick() {
    // (nothing to show while the tab is in the background; it is set right the moment the tab comes back)
    if (document.hidden) return;
    var now = Date.now();
    document.querySelectorAll("[data-countdown]").forEach(function (el) {
      if (!owned(el)) return;
      var left = Math.floor((Date.parse(el.getAttribute("data-countdown")) - now) / 1000);
      if (!(left > 0)) {
        var after = el.parentElement && el.parentElement.querySelector("[data-countdown-after]");
        if (after) after.hidden = false;
        el.remove();
        return;
      }
      var parts = {
        days: Math.floor(left / 86400),
        hours: Math.floor((left % 86400) / 3600),
        minutes: Math.floor((left % 3600) / 60),
        seconds: left % 60,
      };
      el.querySelectorAll("[data-unit]").forEach(function (b) {
        write(b, pad(parts[b.getAttribute("data-unit")]));
      });
    });
  }

  tick();
  setInterval(tick, 1000);
  document.addEventListener("visibilitychange", tick);
})();
