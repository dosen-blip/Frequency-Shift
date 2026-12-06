// TEMPORARY: pick between wall signs on the practice site (the signs are in components/laser-room/rooms.ts,
// TRY_SIGNS). Shown on the Events, Archive and About pages; remove once each page's sign is chosen.
(function () {
  "use strict";
  var NAMES = {
    events: ["Calendar", "Ticket", "Disco ball", "3D disco ball"],
    archive: ["Film strip", "Camera", "Instant photos"],
    about: ["Heartbeat", "House with a heart", "Speakers"],
    sets: ["3D TV"],
  };
  // the Sets page shows the 3D TV unless "Now" is picked
  var DEFAULT = { sets: "1" };
  var OF = { night: "archive", artist: "about" };

  function setup() {
    var stage = document.querySelector(".room-stage[data-room]");
    var room = stage && stage.getAttribute("data-room");
    room = OF[room] || room;
    var names = NAMES[room];
    var old = document.querySelector(".try-signs");
    if (old && old.dataset.room === room) return;
    if (old) document.querySelectorAll(".try-signs").forEach(function (el) { el.remove(); });
    if (!names) return;
    var key = "fs-try-sign-" + room;
    var current = localStorage.getItem(key) || DEFAULT[room] || "0";

    var css = document.querySelector("style[data-try-signs]") || document.createElement("style");
    css.setAttribute("data-try-signs", "");
    css.textContent =
      ".try-signs{position:fixed;right:1rem;bottom:1rem;z-index:400;display:flex;flex-wrap:wrap;gap:.25rem;max-width:calc(100vw - 2rem);padding:.3rem;border:1px solid rgba(255,255,255,.2);border-radius:1.2rem;background:rgba(8,6,10,.92);backdrop-filter:blur(12px);font:600 .72rem/1 var(--font-body);letter-spacing:.04em}" +
      ".try-signs span{align-self:center;padding:0 .5rem;color:rgba(255,255,255,.55);white-space:nowrap}" +
      ".try-signs button{padding:.5rem .75rem;border:0;border-radius:999px;background:transparent;color:#fff;font:inherit;cursor:pointer;white-space:nowrap}" +
      ".try-signs button[aria-pressed=true]{background:#fff;color:#09070a}" +
      "@media (width<761px){.try-signs{right:.6rem;left:.6rem;bottom:calc(6.2rem + env(safe-area-inset-bottom));justify-content:center}}";
    document.head.appendChild(css);

    function makeBar(title, labels, storeKey, picked) {
      var el = document.createElement("div");
      el.className = "try-signs";
      el.dataset.room = room;
      el.innerHTML = "<span>" + title + "</span>";
      ["Now"].concat(labels).forEach(function (label, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = label;
        b.setAttribute("aria-pressed", String(String(i) === picked));
        b.addEventListener("click", function () {
          localStorage.setItem(storeKey, String(i));
          location.reload();
        });
        el.appendChild(b);
      });
      document.body.appendChild(el);
      return el;
    }
    makeBar(room === "sets" ? "Sets page" : "Wall sign", names, key, current);

    // the 3D mirror ball hangs in the sign's box (components/laser-room/disco-ball.ts; development server only)
    var mark = document.querySelector("main .room-mark");
    if (room === "events" && current === "4" && mark && !mark.querySelector(".disco-ball")) {
      mark.style.setProperty("--room-aspect", "1");
      import("/components/laser-room/disco-ball.ts").then(function (m) {
        m.mountDiscoBall(mark);
      });
    }

    // the 3D television above the sets (components/laser-room/sets-tv.ts; development server only)
    var lead = document.querySelector("main .sets-page .set--lead");
    if (room === "sets" && current === "1" && lead && !document.querySelector(".sets-tv")) {
      var tvBox = document.createElement("div");
      tvBox.className = "sets-tv";
      lead.parentNode.insertBefore(tvBox, lead);
      import("/components/laser-room/sets-tv.ts").then(function (m) {
        m.mountSetsTv(tvBox);
      });
    }
  }

  // moving between pages with the menu swaps the page in place: look again each time
  var timer = 0;
  function watch() {
    setup();
    new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(setup, 300);
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "complete") setTimeout(watch, 600);
  else addEventListener("load", function () { setTimeout(watch, 600); });
})();
