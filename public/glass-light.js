// Light on the glass. The site's panels, cards, buttons, dock and event bar are glass ("Glass, the buttons' way" in
// app/globals.css); the cursor is a small light held over them. This places that light on every pane within reach,
// and the styles under "Light on the glass" draw what a thick slab of glass does with it:
//
//   - on its face: a soft, uneven glow where the light falls, no hard spot. It is three loose clouds of light that
//     follow the pointer at different paces, so the glow smears a little while the pointer moves and gathers again
//     when it rests, and it thins over the middle of the pane and gathers toward the edges, unevenly, as light does
//     in a slab of slightly uneven thickness (a mask drawn once per pane)
//   - through it: light caught inside the slab runs to its edges, so a soft band just inside the edge glows,
//     brightest nearest the light and fading round the pane; light that enters off-centre crosses the slab and comes
//     out faintly on the far side, pink nearer the light and cyan further on (dispersion, kept faint)
//   - on its edges: the bevel nearest the light catches it as a fine line, glowing a little out past the edge and in
//     across the glass; the far bevel catches the light that came through
//
// Light reaching a pane from just off its edge still lights that edge, so panes catch the light before the cursor is
// over them. Every piece eases in as the light arrives and out as it leaves, a little slower going than coming.
// Everything is drawn once at a fixed size and then only moved, turned, stretched and faded (transform and opacity),
// so the light never repaints a pane however large; the masks that shape it to each pane are drawn once per size.
// Mice and trackpads only, never touch. Plain script: it runs in the static export, which ships no React.
//
// To judge one layer alone, add ?glint=face,slab,spread,edge (any of them) to the address; add fixed to place the
// face's random patches the same way on every visit (glint=fixed alone keeps every layer), for comparing two
// captures. ?glint=debug adds
// window.__glint.bench(n, w, h): the time to draw one pane's masks (n panes of w by h CSS px, at this screen's
// sharpness), drawn into a canvas and read back after each so the drawing is really done (with whichever trials
// below are on).
//
// Trials, each off unless named in ?try= (comma list, or ?try=all), judged side by side before one is kept:
//   page-glassblur    the face's uneven patches blurred together as one group instead of each on its own: one blur
//                     where there were up to eighteen when a pane first lights. Where patches overlap they now mix
//                     before the blur rather than after, so the unevenness is a little different
//   page-glasscache   panes of one size share their masks, so the page draws each once. The face's patches were
//                     meant to differ from pane to pane, but the little number generator placing them settles on the
//                     same value after its first step, whatever the pane's seed, so every pane's patches already sit
//                     in one pile at about a third of the way across and down: sharing changes at most the first
//                     patch of a pane by a few pixels
//   page-glasssmall   the soft masks (face and slab at a third, the narrow inner band at half the screen's
//                     sharpness) drawn as small pictures and stretched to fit; the one round the outside keeps its
//                     sharp cut at the pane's edge, so it stays drawn in full
//   page-glasslayers  the light's soft pieces drawn at half size and doubled by transform
//   page-glassexact   the same light for less work: a new pane's styles read before anything is written (no forced
//                     re-layout per pane), each blur given only the room it can reach, nothing done while the room
//                     travels between pages (the light holds still on the sliding page instead of following it) or
//                     on scrolling with no light about, panes the page has dropped let go of at once
(function () {
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)");
  if (!fine || !fine.matches) return;

  var TRY = (new URLSearchParams(location.search).get("try") || "").split(",");
  // trials on by default (see components/laser-room/try.ts: ?try=none for the way it was, ?try=-name drops one)
  var ON = "page-glassblur,page-glasscache,page-glassexact".split(",");
  function tried(n) {
    if (TRY.indexOf(n) >= 0 || TRY.indexOf("all") >= 0) return true;
    return ON.indexOf(n) >= 0 && TRY.indexOf("none") < 0 && TRY.indexOf("-" + n) < 0;
  }
  var T_BLUR = tried("page-glassblur");
  var T_CACHE = tried("page-glasscache");
  var T_SMALL = tried("page-glasssmall") && typeof URL.createObjectURL === "function";
  var T_LAYERS = tried("page-glasslayers");
  var T_EXACT = tried("page-glassexact");
  // (the half-size pieces' styles; the static pages set this too)
  if (T_LAYERS) document.documentElement.classList.add("try-page-glasslayers");
  var DOUBLE = T_LAYERS ? " scale(2)" : "";
  var cache = {};
  var cached = 0;

  var SELECTOR = [
    ".home-event__content",
    ".home-manifesto__copy",
    ".home-event .empty-state",
    ".page-shell .prose",
    ".page-shell .empty-state",
    ".contact-way",
    ".past-events__list",
    ".detail-grid > aside",
    ".archive-detail-hero .detail-meta",
    ".archive-detail-layout > aside",
    ".event-card",
    ".archive-card > a",
    ".set-player",
    ".button",
    ".header-cta",
    ".dock",
    ".next-bar",
  ].join(",");
  var REACH = 190; // px beyond a pane at which its edge starts to catch the light
  var FACE_REACH = 36; // px beyond a pane at which its face stops showing the light
  var OUT = 26; // px the glint reaches past the pane for the glow outside its edge (matches --glint-out)
  var SPREAD = 420; // px: the length the far-side spread is drawn at (matches .glint__spread's width)
  // the light's springs (rad/s): the main glow, then two looser clouds that trail it, so the light has some weight
  var SPRINGS = [15, 9.5, 6];
  var EASE_IN = 0.16; // s: how quickly a piece brightens toward where it should be
  var EASE_OUT = 0.38; // s: and how slowly it lets go

  var PIECES = ["glowA", "glowB", "glowC", "spread", "slab", "slabFar", "edge", "farEdge", "inner", "farInner", "outer", "farOuter"];
  var GROUP = { glowA: "face", glowB: "face", glowC: "face", spread: "spread", slab: "slab", slabFar: "slab" };
  var only = /[?&]glint=([^&]*)/.exec(location.search);
  only = only ? decodeURIComponent(only[1]).split(",") : null;
  // (fixed and debug are not layers: taken out, and with no layer named, every layer shows)
  var fixed = !!only && only.indexOf("fixed") >= 0;
  var debug = !!only && only.indexOf("debug") >= 0;
  var dealt = 0;
  if (only) {
    only = only.filter(function (o) {
      return o !== "fixed" && o !== "debug";
    });
    if (!only.length) only = null;
  }
  function shown(name) {
    return !only || only.indexOf(GROUP[name] || "edge") >= 0;
  }

  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  var panes = [];
  var dirty = true;
  var lit = [];
  var pointer = null;
  var lights = null;
  var last = 0;
  var raf = 0;

  function kick() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function glint(el, position) {
    var g = el.__glint;
    if (g && g.root.parentNode === el) return g;
    var root = document.createElement("span");
    root.className = "glint";
    root.setAttribute("aria-hidden", "true");
    root.innerHTML =
      '<span class="glint__outer"><i class="glint__outer-near" data-p="outer"></i><i class="glint__outer-far" data-p="farOuter"></i></span>' +
      '<span class="glint__face"><i class="glint__glow-a" data-p="glowA"></i><i class="glint__glow-b" data-p="glowB"></i>' +
      '<i class="glint__glow-c" data-p="glowC"></i><i class="glint__spread" data-p="spread"></i></span>' +
      '<span class="glint__slab"><i class="glint__slab-near" data-p="slab"></i><i class="glint__slab-far" data-p="slabFar"></i></span>' +
      '<span class="glint__inner"><i class="glint__inner-near" data-p="inner"></i><i class="glint__inner-far" data-p="farInner"></i></span>' +
      '<span class="glint__bevel"><i class="glint__edge-near" data-p="edge"></i><i class="glint__edge-far" data-p="farEdge"></i></span>';
    if ((position || getComputedStyle(el).position) === "static") el.classList.add("glint-host");
    el.appendChild(root);
    g = { root: root, w: -1, h: -1, k: 1, op: {}, to: {}, tf: {}, seed: fixed ? (++dealt * 0.618034) % 1 : Math.random(), mask: {}, wait: {}, own: {} };
    ["face", "slab", "inner", "outer"].forEach(function (k) {
      g.mask[k] = root.querySelector(".glint__" + k).style;
    });
    var pieces = root.querySelectorAll("i");
    for (var i = 0; i < pieces.length; i++) g[pieces[i].getAttribute("data-p")] = pieces[i].style;
    for (var k = 0; k < PIECES.length; k++) g.op[PIECES[k]] = g.to[PIECES[k]] = 0;
    el.__glint = g;
    return g;
  }

  // The masks that shape the light to a pane: drawn once per pane size, so they never show seams at the corners
  // and cost nothing while the light moves.
  function svg(w, h, body) {
    return (
      "data:image/svg+xml," +
      encodeURIComponent(
        "<svg xmlns='http://www.w3.org/2000/svg' width='" + w + "' height='" + h + "' viewBox='0 0 " + w + " " + h + "'>" + body + "</svg>",
      )
    );
  }

  function n(v) {
    return Math.max(0, v).toFixed(1);
  }

  // a blur's working area round the shape it blurs (x, y, w, h): half the shape's size each way, as first drawn;
  // with page-glassexact no further than the blur reaches (three of its spreads), since nothing shows beyond that
  function room(x, y, w, h, sd) {
    if (!T_EXACT) return "x='-50%' y='-50%' width='200%' height='200%'";
    var ex = Math.min(Math.max(0, w) / 2, 3 * sd);
    var ey = Math.min(Math.max(0, h) / 2, 3 * sd);
    return "filterUnits='userSpaceOnUse' x='" + (x - ex).toFixed(1) + "' y='" + (y - ey).toFixed(1) +
      "' width='" + (Math.max(0, w) + 2 * ex).toFixed(1) + "' height='" + (Math.max(0, h) + 2 * ey).toFixed(1) + "'";
  }

  // a band just inside the edge, fading in across the glass: a blurred rounded rectangle cut out of a sharp one
  function band(w, h, r, width, soft) {
    return svg(
      n(w),
      n(h),
      "<defs><filter id='f' " + room(width, width, w - 2 * width, h - 2 * width, width / soft) +
        "><feGaussianBlur stdDeviation='" +
        n(width / soft) +
        "'/></filter><mask id='m'><rect width='100%' height='100%' fill='white'/><rect x='" +
        n(width) + "' y='" + n(width) + "' width='" + n(w - 2 * width) + "' height='" + n(h - 2 * width) +
        "' rx='" + n(r - width * 0.6) + "' fill='black' filter='url(#f)'/></mask></defs>" +
        "<rect width='100%' height='100%' fill='white' mask='url(#m)'/>",
    );
  }

  function shape(el, g, b, radius) {
    var w = b.width;
    var h = b.height;
    var short = Math.min(w, h);
    var r = Math.min((radius === undefined ? parseFloat(getComputedStyle(el).borderTopLeftRadius) : radius) || 0, short / 2);
    // (shared by panes of one size, with page-glasscache)
    var key = T_CACHE ? Math.round(w) + "x" + Math.round(h) + "r" + r.toFixed(1) : "";
    var masks = key && cache[key];
    if (!masks) {
      masks = draw(w, h, r, g.seed);
      if (T_SMALL) masks = small(masks, w, h);
      if (key) {
        // (a page has only a few sizes of pane; past that, start again)
        if (++cached > 64) {
          cache = {};
          cached = 1;
        }
        cache[key] = masks;
      }
    }
    wear(g, masks);
    g.w = w;
    g.h = h;
    // a button is all edge: its face and slab light are kept low, so it is lit no louder than a card
    g.k = Math.max(0.35, Math.min(1, short / 160));
  }

  // put a set of masks on a pane's pieces (a mask still being drawn small is put on when ready, the piece hidden
  // meanwhile)
  function wear(g, masks) {
    for (var k in masks) {
      var s = g.mask[k];
      var m = masks[k];
      if (typeof m === "string") {
        s.webkitMaskImage = s.maskImage = 'url("' + m + '")';
        s.visibility = "";
        continue;
      }
      s.visibility = "hidden";
      (function (s, m, k) {
        var mine = (g.wait[k] = {});
        m.then(function (u) {
          if (g.wait[k] !== mine) return;
          s.webkitMaskImage = s.maskImage = 'url("' + u + '")';
          s.visibility = "";
          // a picture drawn for this pane alone goes once the pane has moved on to another
          if (!T_CACHE) {
            if (g.own[k]) setTimeout(URL.revokeObjectURL.bind(URL, g.own[k]), 2000);
            g.own[k] = u;
          }
        });
      })(s, m, k);
    }
  }

  // page-glasssmall: the soft masks drawn as small pictures (a promise of each picture's address)
  var SMALL = { face: 1 / 3, slab: 1 / 3, inner: 1 / 2 };
  function small(masks, w, h) {
    var out = {};
    var dpr = window.devicePixelRatio || 1;
    for (var k in masks) out[k] = SMALL[k] ? picture(masks[k], Math.max(1, Math.round(w * dpr * SMALL[k])), Math.max(1, Math.round(h * dpr * SMALL[k]))) : masks[k];
    return out;
  }
  function picture(url, pw, ph) {
    return new Promise(function (done) {
      var img = new Image();
      img.onload = function () {
        try {
          var c = document.createElement("canvas");
          c.width = pw;
          c.height = ph;
          c.getContext("2d").drawImage(img, 0, 0, pw, ph);
          c.toBlob(function (blob) {
            done(blob ? URL.createObjectURL(blob) : url);
          });
        } catch {
          done(url);
        }
      };
      img.onerror = function () {
        done(url);
      };
      img.src = url;
    });
  }

  // the four masks of a pane w by h with corners r (its face's patches placed from `seed`)
  function draw(w, h, r, seed) {
    var short = Math.min(w, h);
    var o = OUT;
    // the face: full toward the edges, thinner over the middle, and not evenly so: a few soft patches where the
    // slab is a touch thicker or thinner, placed at random for each pane
    var mid = Math.min(short * 0.32, 120);
    var rnd = seed;
    function next() {
      rnd = (rnd * 9301 + 49297) % 233280 / 233280 + 0.137;
      rnd -= Math.floor(rnd);
      return rnd;
    }
    // patches about a hand's width across whatever the pane's size, so a long list is as uneven as a small card
    var size = Math.min(short * 0.24, 130);
    var count = Math.max(3, Math.min(18, Math.round((w * h) / (2.4 * size * size))));
    var patches = "";
    var spread = size * 0.4;
    for (var i = 0; i < count; i++) {
      patches +=
        "<ellipse cx='" + n(w * next()) + "' cy='" + n(h * next()) +
        "' rx='" + n(size * (0.6 + 0.8 * next())) + "' ry='" + n(size * (0.5 + 0.7 * next())) +
        "' fill='" + (i % 2 ? "white" : "black") + "' opacity='" + (0.14 + 0.16 * next()).toFixed(2) + "'" +
        (T_BLUR ? "" : " filter='url(#p)'") + "/>";
    }
    // (page-glassblur: the patches blurred together, over the pane and as far round it as the blur reaches)
    if (T_BLUR) patches = "<g filter='url(#p)'>" + patches + "</g>";
    var face = svg(
      n(w),
      n(h),
      "<defs><filter id='f' " + room(mid, mid, w - 2 * mid, h - 2 * mid, mid / 1.6) + "><feGaussianBlur stdDeviation='" +
        n(mid / 1.6) +
        "'/></filter><filter id='p' " +
        (T_BLUR
          ? "filterUnits='userSpaceOnUse' x='" + (-3 * spread).toFixed(1) + "' y='" + (-3 * spread).toFixed(1) +
            "' width='" + (w + 6 * spread).toFixed(1) + "' height='" + (h + 6 * spread).toFixed(1) + "'"
          : "x='-50%' y='-50%' width='200%' height='200%'") +
        "><feGaussianBlur stdDeviation='" +
        n(spread) +
        "'/></filter><mask id='m'><rect width='100%' height='100%' fill='white'/><rect x='" +
        n(mid) + "' y='" + n(mid) + "' width='" + n(w - 2 * mid) + "' height='" + n(h - 2 * mid) +
        "' rx='" + n(r) + "' fill='#a2a2a2' filter='url(#f)'/>" + patches + "</mask></defs>" +
        "<rect width='100%' height='100%' fill='white' mask='url(#m)'/>",
    );
    var slab = band(w, h, r, Math.min(46, short * 0.42), 2);
    var inner = band(w, h, r, Math.min(16, short * 0.36), 2.6);
    var grow = o * 0.2;
    var outer = svg(
      n(w + 2 * o),
      n(h + 2 * o),
      "<defs><filter id='f' " + room(o - grow, o - grow, w + 2 * grow, h + 2 * grow, o / 3.2) + "><feGaussianBlur stdDeviation='" +
        n(o / 3.2) +
        "'/></filter><mask id='m'><rect width='100%' height='100%' fill='white'/><rect x='" +
        o + "' y='" + o + "' width='" + n(w) + "' height='" + n(h) + "' rx='" + n(r) + "' fill='black'/></mask></defs>" +
        "<rect x='" + n(o - grow) + "' y='" + n(o - grow) + "' width='" + n(w + 2 * grow) + "' height='" + n(h + 2 * grow) +
        "' rx='" + n(r + grow) + "' fill='white' filter='url(#f)' mask='url(#m)'/>",
    );
    return { face: face, slab: slab, inner: inner, outer: outer };
  }

  function at(x, y, turn, stretch) {
    return (
      "translate(" +
      x.toFixed(1) +
      "px," +
      y.toFixed(1) +
      "px)" +
      (turn === undefined ? "" : " rotate(" + turn.toFixed(4) + "rad)") +
      (stretch === undefined ? "" : " scaleX(" + stretch.toFixed(3) + ")") +
      DOUBLE
    );
  }

  // Not until React has taken over the page (on the development server and the hosted site): a light added to a
  // pane before then makes the page's own markup differ from what React expects, and React rebuilds the page. The
  // static export has no React, so it starts straight away.
  var ready = !!document.querySelector("[data-static-pages-runtime]");
  var readyAt = 0;
  function owned() {
    if (ready) return true;
    var main = document.querySelector("main");
    if (!readyAt && main && Object.keys(main).some(function (k) { return k.indexOf("__reactFiber$") === 0; })) {
      readyAt = performance.now();
    }
    // and a moment more, so React has finished the pass that claimed it
    if (readyAt && performance.now() - readyAt > 400) ready = true;
    return ready;
  }

  // a critically damped spring: each light glides after the pointer and settles without overshooting
  function follow(l, w, dt) {
    l.vx += (w * w * (pointer.x - l.x) - 2 * w * l.vx) * dt;
    l.vy += (w * w * (pointer.y - l.y) - 2 * w * l.vy) * dt;
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    return Math.abs(pointer.x - l.x) + Math.abs(pointer.y - l.y) + (Math.abs(l.vx) + Math.abs(l.vy)) / 60 > 0.2;
  }

  // place the pieces of one pane for the light where it is now, and say how bright each should be
  function aim(g, b, dist) {
    var L = lights[0];
    var x = L.x - b.left;
    var y = L.y - b.top;
    var hw = b.width / 2;
    var hh = b.height / 2;
    var cx = x - hw;
    var cy = y - hh;
    var len = Math.sqrt(cx * cx + cy * cy) || 1;
    var ux = cx / len;
    var uy = cy / len;
    // how far out from the middle the light is: 0 in the middle, 1 at the edge, more beyond it
    var out = Math.max(Math.abs(cx) / (hw || 1), Math.abs(cy) / (hh || 1));
    var inside = dist === 0;
    var edgeOn = Math.min(1, out);
    var face = inside ? 1 : Math.max(0, 1 - dist / FACE_REACH);
    face *= face;
    var t = 1 - dist / REACH;
    var reach = t * t * (3 - 2 * t);
    // the near bevel: brightest as the light grazes it, from either side
    var bevel = inside ? 0.3 + 0.7 * edgeOn * edgeOn : reach;
    // where light that came in near the pointer leaves the slab: straight on through the middle, at the far edge.
    // From the very middle there is no "far side", so the light carried through fades to nothing there.
    var sx = Math.abs(ux) * hh > Math.abs(uy) * hw ? hw / Math.abs(ux || 1) : hh / Math.abs(uy || 1);
    var fx = hw - ux * sx;
    var fy = hh - uy * sx;
    var span = Math.sqrt((fx - x) * (fx - x) + (fy - y) * (fy - y));
    var through = inside ? Math.pow(edgeOn, 1.6) : 0.75 * reach;

    var to = g.to;
    var k = g.k;
    to.glowA = face * k;
    to.glowB = face * (0.7 + 0.3 * edgeOn) * k;
    to.glowC = face * k;
    to.spread = inside ? through * k : 0;
    to.slab = (inside ? 0.55 + 0.45 * edgeOn : 0.85 * reach) * k;
    to.slabFar = through * 0.8 * k;
    to.edge = bevel;
    to.inner = bevel;
    to.outer = inside ? edgeOn * edgeOn * 0.8 : reach;
    to.farEdge = through;
    to.farInner = through * 0.85;
    to.farOuter = through * 0.6;

    // the face's three clouds: the first on the light, the others trailing it, the second turning slowly with where
    // the light is on the pane and the third drawn out along the way it is moving
    var B = lights[1];
    var C = lights[2];
    put(g, "glowA", x, y);
    put(g, "glowB", B.x - b.left, B.y - b.top, (x / (b.width || 1) - 0.5) * 1.1 + (y / (b.height || 1) - 0.5) * 0.7 + g.seed * 6);
    var speed = Math.sqrt(C.vx * C.vx + C.vy * C.vy);
    put(g, "glowC", C.x - b.left, C.y - b.top, Math.atan2(C.vy, C.vx || 1e-6), 1 + Math.min(0.6, speed / 1600));
    put(g, "spread", x, y, Math.atan2(fy - y, fx - x), span / SPREAD);
    put(g, "slab", x, y);
    put(g, "slabFar", fx, fy);
    put(g, "edge", x, y);
    put(g, "inner", x, y);
    put(g, "outer", x + OUT, y + OUT);
    put(g, "farEdge", fx, fy);
    put(g, "farInner", fx, fy);
    put(g, "farOuter", fx + OUT, fy + OUT);
  }

  // move a piece, unless it is dark and staying dark, or already there
  function put(g, name, x, y, turn, stretch) {
    if (g.op[name] < 0.002 && g.to[name] < 0.002) return;
    var t = at(x, y, turn, stretch);
    if (g.tf[name] !== t) g[name].transform = g.tf[name] = t;
  }

  // ease every piece toward its brightness; say whether anything is still changing
  function settle(g, dt) {
    var busy = false;
    for (var i = 0; i < PIECES.length; i++) {
      var k = PIECES[i];
      var want = shown(k) ? g.to[k] : 0;
      var v = g.op[k];
      if (v === want) continue;
      var nv = v + (want - v) * (1 - Math.exp(-dt / (want > v ? EASE_IN : EASE_OUT)));
      if (Math.abs(want - nv) < 0.008) nv = want;
      else busy = true;
      var o = nv.toFixed(3);
      if (o !== g[k].opacity) g[k].opacity = o;
      g.op[k] = nv;
    }
    return busy;
  }

  function frame(now) {
    raf = 0;
    if (!owned()) {
      if (pointer) kick();
      return;
    }
    // (page-glassexact: while the room carries one page off and the next on, the light holds still; look again
    // shortly, in case the pointer rests through the arrival)
    if (T_EXACT && document.documentElement.classList.contains("is-travelling")) {
      setTimeout(kick, 250);
      return;
    }
    if (dirty) {
      panes = Array.prototype.slice.call(document.querySelectorAll(SELECTOR));
      dirty = false;
    }
    var dt = Math.min(0.05, last && now - last < 200 ? (now - last) / 1000 : 1 / 60);
    last = now;

    var busy = false;
    if (pointer) {
      if (!lights || reduce.matches) {
        lights = SPRINGS.map(function () {
          return { x: pointer.x, y: pointer.y, vx: 0, vy: 0 };
        });
      } else {
        for (var s = 0; s < SPRINGS.length; s++) if (follow(lights[s], SPRINGS[s], dt)) busy = true;
      }
    }

    // read every pane's place first, then write, so the page is laid out once per frame
    var vh = innerHeight;
    var near = [];
    if (pointer) {
      var L = lights[0];
      for (var i = 0; i < panes.length; i++) {
        var el = panes[i];
        var r = el.getBoundingClientRect();
        if (!r.width || r.bottom < -REACH || r.top > vh + REACH) continue;
        var dx = Math.max(r.left - L.x, 0, L.x - r.right);
        var dy = Math.max(r.top - L.y, 0, L.y - r.bottom);
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d >= REACH) continue;
        // (page-glassexact: a pane about to be lit for the first time, or at a new size, has its styles read here,
        // with the other reads, rather than among the writes below, which would lay the page out again for each)
        var pre = null;
        if (T_EXACT) {
          var o = el.__glint;
          if (!o || o.root.parentNode !== el || Math.abs(o.w - r.width) > 0.5 || Math.abs(o.h - r.height) > 0.5) {
            var cs = getComputedStyle(el);
            pre = [cs.position, parseFloat(cs.borderTopLeftRadius) || 0];
          }
        }
        near.push([el, r, d, pre]);
      }
    }

    var nowLit = [];
    for (var j = 0; j < near.length; j++) {
      var p = near[j][0];
      var b = near[j][1];
      var pre = near[j][3];
      var g = glint(p, pre ? pre[0] : undefined);
      // the masks follow the pane's own shape: draw them again if the pane changes size
      if (Math.abs(g.w - b.width) > 0.5 || Math.abs(g.h - b.height) > 0.5) shape(p, g, b, pre ? pre[1] : undefined);
      aim(g, b, near[j][2]);
      if (!g.root.classList.contains("is-lit")) g.root.classList.add("is-lit");
      if (settle(g, dt)) busy = true;
      nowLit.push(p);
    }
    // panes the light has left: let them go gently, where they were, and put them out once dark
    for (var m = 0; m < lit.length; m++) {
      var q = lit[m];
      if (nowLit.indexOf(q) >= 0) continue;
      var h = q.__glint;
      if (!h || (T_EXACT && !q.isConnected)) continue;
      for (var k = 0; k < PIECES.length; k++) h.to[PIECES[k]] = 0;
      if (settle(h, dt)) {
        busy = true;
        nowLit.push(q);
      } else h.root.classList.remove("is-lit");
    }
    lit = nowLit;
    if (!pointer && !lit.length) lights = null;

    if (busy) kick();
  }

  document.addEventListener(
    "pointermove",
    function (e) {
      if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      pointer = { x: e.clientX, y: e.clientY };
      kick();
    },
    { passive: true },
  );
  document.documentElement.addEventListener("pointerleave", function () {
    pointer = null;
    kick();
  });
  addEventListener("blur", function () {
    pointer = null;
    kick();
  });
  // (page-glassexact: scrolling with no light about has nothing to move)
  function moved() {
    if (!T_EXACT || pointer || lit.length) kick();
  }
  addEventListener("scroll", moved, { passive: true });
  addEventListener("resize", moved, { passive: true });
  // pages arrive without a reload (the room's travel between pages): look again for panes when the page changes (not
  // when the change is only this light's own pieces, the slate's torch or the cursor coming and going, or text)
  function pageChange(records) {
    for (var i = 0; i < records.length; i++) {
      var lists = [records[i].addedNodes, records[i].removedNodes];
      for (var l = 0; l < 2; l++) {
        for (var n = 0; n < lists[l].length; n++) {
          var node = lists[l][n];
          if (node.nodeType === 1 && !/(^|\s)(glint|stone-torch|neon-cursor)(\s|$)/.test(node.getAttribute("class") || "")) return true;
        }
      }
    }
    return false;
  }
  new MutationObserver(function (records) {
    if (pageChange(records)) dirty = true;
  }).observe(document.body, { childList: true, subtree: true });

  // ?glint=debug: window.__glint.bench(n, w, h) resolves to the ms taken to draw one pane's four masks, as the page
  // would (n panes of w by h CSS px at this screen's sharpness, small with page-glasssmall), each read back so the
  // drawing is finished before the clock stops
  if (debug) {
    window.__glint = {
      bench: function (count, w, h) {
        count = count || 8;
        w = w || 600;
        h = h || 420;
        var dpr = window.devicePixelRatio || 1;
        var sets = [];
        for (var i = 0; i < count; i++) sets.push(draw(w, h, 24, Math.random()));
        var c = document.createElement("canvas");
        var x = c.getContext("2d");
        // the masks' pictures loaded first (their drawing is what is timed)
        var load = [];
        sets.forEach(function (m) {
          for (var k in m) {
            load.push(
              new Promise(function (done) {
                var img = new Image();
                img.onload = img.onerror = function () {
                  done(img);
                };
                img.src = m[k];
                img.k = k;
              }),
            );
          }
        });
        return Promise.all(load).then(function (imgs) {
          x.getImageData(0, 0, 1, 1);
          var t0 = performance.now();
          imgs.forEach(function (img) {
            var s = T_SMALL && SMALL[img.k] ? SMALL[img.k] : 1;
            var pw = Math.round(w * dpr * s);
            var ph = Math.round(h * dpr * s);
            if (c.width !== pw || c.height !== ph) {
              c.width = pw;
              c.height = ph;
            } else x.clearRect(0, 0, pw, ph);
            x.drawImage(img, 0, 0, pw, ph);
            x.getImageData(0, 0, 1, 1);
          });
          return (performance.now() - t0) / count;
        });
      },
    };
  }
})();
