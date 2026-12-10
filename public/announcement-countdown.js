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

  // Each figure has a cell of its own holding two layers, the figure shown (.is-on) and the one before it: a new
  // figure goes into the other layer and the two swap, so it fades across (globals.css, "The countdown"). With
  // reduced motion the shown layer is simply changed. The page is sent with plain numbers (it is smaller so); the
  // cells are made on the first tick, and again only when a number gains or loses a figure (a hundred days and over).
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function cell(figure) {
    var c = document.createElement("span");
    c.className = "countdown__figure";
    var on = document.createElement("span");
    on.className = "is-on";
    on.textContent = figure;
    var off = document.createElement("span");
    off.setAttribute("aria-hidden", "true");
    c.appendChild(on);
    c.appendChild(off);
    return c;
  }
  function figures(b, v) {
    var cells = b.children;
    if (cells.length !== v.length || !(cells[0] && cells[0].classList.contains("countdown__figure"))) {
      b.textContent = "";
      for (var n = 0; n < v.length; n++) b.appendChild(cell(v[n]));
      return;
    }
    for (var i = 0; i < v.length; i++) {
      var a = cells[i].children[0], z = cells[i].children[1];
      if (!a || !z) continue;
      var on = a.classList.contains("is-on") ? a : z;
      if (on.textContent === v[i]) continue;
      if (still) {
        write(on, v[i]);
        continue;
      }
      var off = on === a ? z : a;
      write(off, v[i]);
      off.classList.add("is-on");
      off.removeAttribute("aria-hidden");
      on.classList.remove("is-on");
      on.setAttribute("aria-hidden", "true");
    }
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
        figures(b, pad(parts[b.getAttribute("data-unit")]));
      });
    });
  }

  tick();
  setInterval(tick, 1000);
  document.addEventListener("visibilitychange", tick);
})();
