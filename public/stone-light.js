// Stone, lit. Two parts, each on its own: the cursor's light on the slate behind the panes' glass, then the footer's
// concrete slab with its depth, lit by everything round it (and snow on it in winter). Loaded on every page.

// The cursor's light through the glass onto the stone. Panels and cards are glass with slate behind it ("Stone" in
// app/globals.css); public/glass-light.js lights the glass itself. This lights the slate under it: the light passes
// through the pane and skims the stone, so the ridges turned toward it catch it and the hollows behind them fall into
// shadow, in a pool round the light that fades with distance.
//
// One small picture does it for the whole page: it is moved into whichever pane the pointer is over (behind the
// pane's words and photographs, over its slate) and drawn only while the light is on it. The slate's relief is read
// from the same slate photograph the pane shows (public/media/stone/stone-slate-1000.webp), so it lines up and costs
// nothing more to load. Mice and trackpads only, where the room runs (html.has-room); plain script, so it runs in the
// static export. ?stone-cards=0 turns it off, to compare.
//
// Trials, being judged before they are kept (?try=name,name or ?try=all; off by default, so without them this part is
// exactly as it was):
//   footer-slate-r8       the slate's relief kept as one grey channel rather than four: a quarter of the memory, and
//                         lighter reads for the same grey
//   footer-slate-early    a point too far from the light is let go before its relief is read, not after (the same
//                         picture; it only saves work far out on a very large pane)
//   footer-slate-scissor  only a square round the light is drawn, with the light fading to nothing by its edge (the
//                         faintest far glints go), so a tall pane does not redraw every one of its pixels as the light
//                         moves
// ?stone-debug=time: window.__stoneCards.measure(n) draws the light n times on a pane, waiting for each, and gives
// the milliseconds per drawing; .snapshot() gives the light as drawn, to compare two versions exactly.
(function () {
  if (window.__stoneCards) return;
  window.__stoneCards = true;
  // trials on by default (see components/laser-room/try.ts: ?try=none shows the slab as it was, ?try=-name drops one)
  var TRY = (new URLSearchParams(location.search).get("try") || "").split(",");
  var ON = "footer-slate-r8".split(",");
  function tried(n) {
    if (TRY.indexOf(n) >= 0 || TRY.indexOf("all") >= 0) return true;
    return ON.indexOf(n) >= 0 && TRY.indexOf("none") < 0 && TRY.indexOf("-" + n) < 0;
  }
  var T_R8 = tried("footer-slate-r8"), T_EARLY = tried("footer-slate-early"), T_SCISSOR = tried("footer-slate-scissor");
  // (the square's half-width, and where the light starts fading out inside it, in CSS px)
  var REACH = 840, FADE = 590;
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)");
  if (!fine || !fine.matches || !window.WebGL2RenderingContext) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (/[?&]stone-cards=0/.test(location.search)) return;
  var root = document.documentElement;
  var script = document.currentScript;
  var base = script && script.src ? new URL(script.src).pathname.replace(/\/stone-light\.js$/, "") : "";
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
  ].join(",");
  var PINK = [1, 0.3, 0.68];

  var canvas = null, gl = null, prog = null, tex = null, img = null, vao = null;
  var host = null, want = null, level = 0, raf = 0, ready = false, loading = false;
  var ptr = null, light = null, last = 0;

  var VS =
    "#version 300 es\nlayout(location=0) in vec2 aP;uniform vec2 uSize;out vec2 vPx;" +
    "void main(){vPx=(aP*.5+.5)*uSize;vPx.y=uSize.y-vPx.y;gl_Position=vec4(aP,0.,1.);}";
  var FS =
    "#version 300 es\nprecision highp float;in vec2 vPx;out vec4 O;\n" +
    "uniform sampler2D uS;uniform vec4 uCover;uniform vec2 uSize;uniform vec3 uL;uniform float uK;uniform vec3 uC;\n" +
    // the slate's relief from its photograph: its light and shade, a little softened, as height
    (T_R8
      ? "float h(vec2 uv){return textureLod(uS,uv,.6).r*.99;}\n"
      : "float h(vec2 uv){return dot(textureLod(uS,uv,.6).rgb,vec3(.33));}\n") +
    "void main(){vec2 p=vPx;vec2 uv=(p-uCover.xy)/uCover.zw;vec2 t=1./uCover.zw;float D=9.;\n" +
    (T_EARLY
      ? " vec3 d=vec3(uL.xy-p,uL.z);float r=length(d);vec3 L=d/r;float att=uK/(1.+pow(r/165.,2.)*3.2);\n" +
        (T_SCISSOR ? " att*=1.-smoothstep(" + FADE + "., " + REACH + "., length(uL.xy-p));\n" : "") +
        " if(att<.003){O=vec4(0.);return;}\n" +
        " float hx=(h(uv+vec2(t.x,0.))-h(uv-vec2(t.x,0.)))*.5,hy=(h(uv+vec2(0.,t.y))-h(uv-vec2(0.,t.y)))*.5;\n" +
        " vec3 N=normalize(vec3(-hx*D,-hy*D,1.));\n"
      : " float hx=(h(uv+vec2(t.x,0.))-h(uv-vec2(t.x,0.)))*.5,hy=(h(uv+vec2(0.,t.y))-h(uv-vec2(0.,t.y)))*.5;\n" +
        " vec3 N=normalize(vec3(-hx*D,-hy*D,1.));\n" +
        " vec3 d=vec3(uL.xy-p,uL.z);float r=length(d);vec3 L=d/r;float att=uK/(1.+pow(r/165.,2.)*3.2);\n" +
        (T_SCISSOR ? " att*=1.-smoothstep(" + FADE + "., " + REACH + "., length(uL.xy-p));\n" : "") +
        " if(att<.003){O=vec4(0.);return;}\n") +
    // shadows: walk toward the light over the relief
    " float h0=h(uv),sh=1.;float lx=max(length(L.xy),.05);vec2 st=L.xy/lx*t;float rise=L.z/lx/D;\n" +
    " for(int i=1;i<=6;i++){float s=float(i)*1.5;float hh=h(uv+st*s);sh=min(sh,1.-clamp((hh-(h0+s*rise))*D*.8,0.,1.));}\n" +
    // what the stone adds: mostly the faces turned toward the light, a little even glow, never a flat disc
    " float face=max(dot(N,L)-L.z*.92,0.);float even=L.z*.07;\n" +
    " vec3 c=uC*att*(face*2.3*sh+even);\n" +
    " c=1.-exp(-c*1.2);O=vec4(c,max(c.r,max(c.g,c.b)));}";

  function compile() {
    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {};
    ["uS", "uCover", "uSize", "uL", "uK", "uC"].forEach(function (n) {
      u[n] = gl.getUniformLocation(p, n);
    });
    return { p: p, u: u };
  }

  function setup() {
    if (loading) return;
    loading = true;
    img = new Image();
    img.decoding = "async";
    img.onload = function () {
      canvas = document.createElement("canvas");
      canvas.className = "stone-torch";
      canvas.setAttribute("aria-hidden", "true");
      gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
      if (!gl) return;
      try {
        prog = compile();
      } catch (e) {
        if (window.console) console.warn("stone cards:", e.message);
        return;
      }
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (T_R8) {
        // (one grey channel: the mean of the three, which the shader's .33s read as before)
        var c2 = document.createElement("canvas");
        c2.width = img.naturalWidth;
        c2.height = img.naturalHeight;
        var x2 = c2.getContext("2d");
        x2.drawImage(img, 0, 0);
        var px = x2.getImageData(0, 0, c2.width, c2.height).data;
        var grey = new Uint8Array(c2.width * c2.height);
        for (var i = 0, j = 0; i < grey.length; i++, j += 4) grey[i] = Math.round((px[j] + px[j + 1] + px[j + 2]) / 3);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, c2.width, c2.height, 0, gl.RED, gl.UNSIGNED_BYTE, grey);
      } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      var b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      canvas.addEventListener("webglcontextlost", function (e) {
        e.preventDefault();
        ready = false;
        if (canvas.parentNode) canvas.remove();
      });
      ready = true;
      kick();
    };
    img.src = base + "/media/stone/stone-slate-1000.webp";
  }

  function kick() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  addEventListener(
    "pointermove",
    function (e) {
      if (e.pointerType === "touch") return;
      ptr = { x: e.clientX, y: e.clientY };
      var t = e.target && e.target.closest ? e.target.closest(SELECTOR) : null;
      want = root.classList.contains("has-room") && !root.classList.contains("is-travelling") ? t : null;
      if (want && !ready) setup();
      kick();
    },
    { passive: true },
  );
  document.addEventListener("mouseleave", function () {
    want = null;
    kick();
  });
  // the pane moves under a still pointer when the page scrolls: follow it (and only then, once the light has settled),
  // and for a moment after, while a pane coming into view finishes sliding into place
  var followUntil = 0;
  function follow() {
    if (!host) return;
    followUntil = performance.now() + 1000;
    kick();
  }
  addEventListener("scroll", follow, { passive: true });
  addEventListener("resize", follow, { passive: true });

  function frame(now) {
    raf = 0;
    if (!ready) return;
    // (a pane taken off the page, as moving to the next page does: let go of it, rather than wait for it forever)
    if (want && !want.isConnected) want = null;
    var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    // the light comes up quickly on the pane under the pointer and lets go a little more slowly; it moves to the next
    // pane only once it has gone from the last
    var on = want && want === host;
    level += ((on ? 1 : 0) - level) * (1 - Math.exp(-dt * (on ? 9 : 5)));
    if (on && level > 0.998) level = 1;
    if (!on && level < 0.02) {
      level = 0;
      if (want && want !== host && want.isConnected) {
        host = want;
        // (last in the pane, not first: it is drawn behind everything in it either way, and first it would be the
        // pane's :first-child in place of its own first paragraph)
        host.appendChild(canvas);
        light = null;
      } else if (!want && host) {
        if (canvas.parentNode) canvas.remove();
        host = null;
      }
    }
    if (!host || !host.isConnected) {
      host = null;
      if (want) kick();
      return;
    }
    var r = host.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    var target = ptr ? [ptr.x - r.left, ptr.y - r.top] : [r.width / 2, r.height / 2];
    if (!light) light = target.slice();
    // the same weight as the light on the glass: it follows the pointer closely, never snaps
    var ease = 1 - Math.exp(-dt * 16);
    light[0] += (target[0] - light[0]) * ease;
    light[1] += (target[1] - light[1]) * ease;
    paint(r, w, h);
    var moving = Math.abs(target[0] - light[0]) + Math.abs(target[1] - light[1]) > 0.3;
    // drawn again only while something changes: the light gliding, coming up or going, or moving to another pane (a
    // light at rest over a still pane is the same picture every frame)
    if (moving || (on ? level < 1 : level > 0.002) || want !== host || now < followUntil) kick();
    // (at rest over a pane: the next move starts from a fresh frame, as it did when every frame was drawn)
    else if (on) last = 0;
  }

  function paint(r, w, h) {
    // the slate is laid like the panes lay it: covering the pane, centred
    var k = Math.max(r.width / img.naturalWidth, r.height / img.naturalHeight);
    var cw = img.naturalWidth * k, ch = img.naturalHeight * k;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (T_SCISSOR) {
      // (only the square round the light: past it the light has faded out)
      var sx = w / r.width, sy = h / r.height;
      var x0 = Math.max(0, Math.floor((light[0] - REACH) * sx)), x1 = Math.min(w, Math.ceil((light[0] + REACH) * sx));
      var y0 = Math.max(0, Math.floor((r.height - light[1] - REACH) * sy)), y1 = Math.min(h, Math.ceil((r.height - light[1] + REACH) * sy));
      if (x1 <= x0 || y1 <= y0) return;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, y0, x1 - x0, y1 - y0);
    }
    gl.useProgram(prog.p);
    gl.uniform2f(prog.u.uSize, r.width, r.height);
    gl.uniform4f(prog.u.uCover, (r.width - cw) / 2, (r.height - ch) / 2, cw, ch);
    gl.uniform3f(prog.u.uL, light[0], light[1], 70);
    gl.uniform1f(prog.u.uK, level);
    gl.uniform3fv(prog.u.uC, PINK);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(prog.u.uS, 0);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (T_SCISSOR) gl.disable(gl.SCISSOR_TEST);
  }

  // ?stone-debug=time: the light drawn n times on a pane (the one given, else the one it is on, else the first on the
  // page), waiting for each drawing to finish; gives the milliseconds per drawing (the first call loads the slate)
  if (/[?&]stone-debug=time/.test(location.search))
    window.__stoneCards = {
      measure: function (n, pane) {
        n = n || 60;
        if (!ready) {
          setup();
          return "loading the slate: call again in a moment";
        }
        var el = pane || host || document.querySelector(SELECTOR);
        if (!el) return "no pane on this page";
        if (canvas.parentNode !== el) el.appendChild(canvas);
        var r = el.getBoundingClientRect();
        var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
        canvas.width = w;
        canvas.height = h;
        var keep = [level, light];
        level = 1;
        var px = new Uint8Array(4);
        var t0 = performance.now();
        for (var i = 0; i < n; i++) {
          // (the light wandering over the pane, as it does under a moving pointer)
          light = [r.width * (0.5 + 0.3 * Math.sin(i * 0.37)), r.height * (0.5 + 0.3 * Math.cos(i * 0.23))];
          paint(r, w, h);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        }
        var ms = (performance.now() - t0) / n;
        level = keep[0];
        light = keep[1];
        if (host) host.appendChild(canvas);
        else canvas.remove();
        kick();
        return Math.round(ms * 1000) / 1000;
      },
      // the light as it is now on the pane it is on, raw (rgba, bottom row first), for comparing two versions exactly
      snapshot: function () {
        if (!ready || !host || !light) return null;
        var r = host.getBoundingClientRect(), w = canvas.width, h = canvas.height;
        paint(r, w, h);
        var buf = new Uint8Array(w * h * 4), s = "";
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        for (var i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        return { w: w, h: h, data: btoa(s), light: light.slice(), level: level };
      },
    };
})();

// The footer's concrete, lit by the site's own lights. The slab was a photograph with a flat light of its own laid
// under a world that is lit; here it is a surface with depth (public/media/stone/stone-concrete-relief-*: its pits,
// scratches and gentle roll, made from the same licensed photograph as its colour), drawn every frame and lit by
// what is around it:
//
//   - the neon name set into it: pink light skims out of the channel across the slab, so the pits near the letters
//     catch it on their near walls and fall into shadow on the far ones
//   - the room above: its light spills over the cut top edge, which is bevelled and catches it as a fine lit line, and
//     falls off down the face; the slab's top, seen a little from above, takes it full
//   - the haze's lamps, just off the edges of the screen (the same four as public/after-hero-haze.js), so the light on
//     the slab shifts as the page scrolls it past them
//   - the cursor (mouse and trackpad), a low torch: grooves throw short shadows away from it
//   - now and then a laser from the room lands on it as a sharp line that wobbles over the grooves
//   - a little of the haze drifts over the top edge, so the slab stands in the air rather than in front of it
//   - the slab is seen from where the visitor sits: its pits shift a little against their rims as it scrolls by
//     (parallax), and its top face shows when it is below the middle of the screen
//
// In winter (<html data-winter>) snow lies on it: a bank along the top of the slab with a rounded, slightly
// overhanging front, built by the snow falling past (some of it lands; the rest goes on down in front of the slab),
// shaped by the wind, held up by its own stickiness and slumping where it is piled too steep; where it is piled too
// high at the front a lump breaks away and falls, bursting into powder. A cursor dragged through the bank ploughs it.
// Snow also lies in the upward-facing pits near the top of the slab.
//
// Plain script (WebGL2), like the haze: it runs in the static export, which ships no React. It starts when the
// footer comes near, draws only while it is on screen, and only where the room runs (html.has-room: not with
// reduced motion). Without WebGL2 the footer keeps its photograph.
//
// To judge one layer alone: ?stone=base,neon,room,lamps,cursor,laser,frost,snow,flakes,fog (any of them),
// ?stone-par=0 (no parallax), ?stone-debug=height|normal|light, ?stone-light=x,y (the torch held at a point of the
// footer, in CSS px from its top left), ?stone-laser (a laser at once) or ?stone-laser=hold, ?stone-t=<s> (still).
// ?stone-debug=time: window.__stoneFooter.measure(n) draws n frames back to back, waiting for each to finish, and
// gives the milliseconds per frame (measure(n, "slab") the slab alone, no snow or haze); .snowCpu(n) the milliseconds
// per step of the snow and rebuild of its bank; .draw() draws one frame now and .warm(s) runs the snow on s seconds
// (for stills); .snapshot() gives the canvas as drawn, to compare two versions exactly; .rate(ms) counts the frames
// drawn over the next ms milliseconds.
//
// Trials, being judged before they are kept (?try=name,name or ?try=all; off by default, so without them this part
// is exactly as it was):
//   footer-aa          no smoothing of edges by drawing each pixel four times (antialias): far less memory and a
//                      cheaper frame; the slab is one flat picture, but the snow bank's outline and the top face's
//                      edge are geometry and may show steps
//   footer-power       asks for the low-power graphics chip on laptops with two, rather than waking the big one
//   footer-fps60       at most 60 frames a second (a 120 Hz screen drew it 120 times)
//   footer-fps30       30 a second while nothing is being touched: no cursor near, no laser, no lump falling, no
//                      neon striking, no scrolling (the falling snow is then drawn half as often)
//   footer-phone-dpr   on phones drawn at 1.25 pixels per point rather than 1.5 (footer-phone-dpr1: 1)
//   footer-bake        the concrete's tilt (from its relief and grain) worked out once per size rather than every
//                      pixel of every frame
//   footer-glow        the neon's glow and the way it falls off worked out once, at half resolution, rather than
//                      from twenty reads of the letters per pixel
//   footer-relh        one read of the relief that was thrown away is no longer made (the same picture)
//   footer-pom         the walk into the relief for its depth takes 6 steps rather than 12
//   footer-shadow      the cursor's shadows in the pits are worked out only where its light is strong enough to show
//                      them (they fade out from about 1,100 to 760 px from it), not across the whole slab
//   footer-fog         the haze over the edge is drawn only in the rows it reaches (the same picture)
//   footer-noise       the chipped bevel and the frost work out their noise only in the rows they touch (the same
//                      picture)
//   footer-late        starts after the home page's opening, and only when the footer is 350 px away rather than a
//                      screen away (on a fast scroll the photograph may show a moment before the lit slab)
//   footer-nowinter    out of winter, the snow's programs are not built at all
//   footer-cpu         the same snow, worked out with less: the lumps' noise and the front's angles looked up rather
//                      than recomputed every frame, no new arrays each frame, buffers refilled rather than remade,
//                      the sign's place measured on resize only
//   footer-snow-hz     the bank's slow settling worked out and sent 20 times a second, 60 only while the cursor
//                      ploughs it or a lump breaks (the falling snow still moves every frame)
(function () {
  if (window.__stoneFooter) return;
  window.__stoneFooter = true;
  // trials on by default (see components/laser-room/try.ts: ?try=none shows the slab as it was, ?try=-name drops one)
  var TRY = (new URLSearchParams(location.search).get("try") || "").split(",");
  var ON = "footer-fps60,footer-phone-dpr,footer-bake,footer-glow,footer-relh,footer-pom,footer-fog,footer-noise,footer-late,footer-nowinter,footer-cpu,footer-snow-hz".split(",");
  function tried(n) {
    if (TRY.indexOf(n) >= 0 || TRY.indexOf("all") >= 0) return true;
    return ON.indexOf(n) >= 0 && TRY.indexOf("none") < 0 && TRY.indexOf("-" + n) < 0;
  }
  var T = {
    aa: tried("footer-aa"),
    power: tried("footer-power"),
    fps60: tried("footer-fps60"),
    fps30: tried("footer-fps30"),
    dpr: tried("footer-phone-dpr"),
    dpr1: tried("footer-phone-dpr1"),
    bake: tried("footer-bake"),
    glow: tried("footer-glow"),
    relh: tried("footer-relh"),
    pom: tried("footer-pom"),
    shadow: tried("footer-shadow"),
    fog: tried("footer-fog"),
    noise: tried("footer-noise"),
    late: tried("footer-late"),
    nowinter: tried("footer-nowinter"),
    cpu: tried("footer-cpu"),
    snowHz: tried("footer-snow-hz"),
  };
  var root = document.documentElement;
  var footer = document.querySelector(".site-footer");
  if (!footer || !window.WebGL2RenderingContext) return;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches) return;

  var script = document.currentScript;
  var base = script && script.src ? new URL(script.src).pathname.replace(/\/stone-light\.js$/, "") : "";
  var q = location.search;
  function param(name) {
    var m = new RegExp("[?&]" + name + "(?:=([^&]*))?(?:&|$)").exec(q);
    return m ? decodeURIComponent(m[1] || "") || "1" : null;
  }
  var only = param("stone");
  only = only ? only.split(",") : null;
  function on(name) {
    return !only || only.indexOf(name) >= 0;
  }
  var DEBUG = { height: 1, normal: 2, light: 3 }[param("stone-debug")] || 0;
  var TIMING = param("stone-debug") === "time";
  var parOn = param("stone-par") !== "0";
  var fixedLight = param("stone-light");
  fixedLight = fixedLight ? fixedLight.split(",").map(Number) : null;
  var stillT = param("stone-t");
  stillT = stillT !== null ? +stillT : null;
  var laserParam = param("stone-laser");

  var fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  var phone = matchMedia("(pointer: coarse)").matches || innerWidth < 760;
  var winter = root.hasAttribute("data-winter");
  if (param("stone-winter")) winter = param("stone-winter") !== "0";

  // ------------------------------------------------------------------ sizes (CSS px)
  var DEPTH = phone ? 3.6 : 4.2; // how deep the deepest pit is
  var SLAB = phone ? 26 : 34; // how deep the slab's top face runs back from its front
  var BEVEL = 2.6; // the chamfer along the top edge
  var BAND = 0; // how far the canvas reaches above the slab (for the snow bank, the falling snow and the haze)
  var SNOW_EQ = phone ? 14 : 19; // the depth the snow on the top settles at

  // ------------------------------------------------------------------ the lights
  function lin(c) {
    return Math.pow(c / 255, 2.2);
  }
  var NEON = [1, 0.2, 0.62];
  var CURSOR = [1, 0.3, 0.68];
  var PINK = winter ? [0.5, 0.82, 1] : [1, 0.12, 0.56];
  var CYAN = winter ? [0.86, 0.95, 1] : [0.12, 0.78, 1];
  // the haze's lamps (public/after-hero-haze.js LAMPS, LAMP_LEVEL): x, y as shares of the screen, reach as a share
  // of its height; they stand a little in front of the slab, so their light comes across it at a low angle
  var LAMPS = [
    { x: 1.05, y: 0.1, reach: 0.66, c: [1, 0.24, 0.58], i: 1.15 },
    { x: -0.06, y: 0.94, reach: 0.5, c: [0.14, 0.62, 1], i: 0.5 },
    { x: 0.62, y: 1.14, reach: 0.55, c: [0.55, 0.26, 0.95], i: 0.55 },
    { x: -0.04, y: -0.06, reach: 0.4, c: [1, 0.2, 0.5], i: 0.32 },
  ];
  var LAMP_LEVEL = 0.74;
  var roomPink = [1, 0.12, 0.56];
  var roomCyan = [0.12, 0.78, 1];
  var roomShare = 0.5;
  function rgb(v, fb) {
    var m = /rgb\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(v || "");
    return m ? [lin(+m[1]), lin(+m[2]), lin(+m[3])] : fb;
  }
  function readRoom() {
    var s = root.style;
    roomPink = rgb(s.getPropertyValue("--laser-pink"), roomPink);
    roomCyan = rgb(s.getPropertyValue("--laser-cyan"), roomCyan);
    var share = parseFloat(s.getPropertyValue("--room-pink"));
    roomShare = isNaN(share) ? 0.5 : share;
  }

  // ------------------------------------------------------------------ GL
  var canvas, gl, progs, tex, bufs, vaos;
  var W = 0, H = 0, dpr = 1, edge = 0; // canvas size (CSS px) and the slab's top edge in it
  var footerH = 0;
  var alive = false, visible = false, raf = 0, started = false;

  var VS_QUAD =
    "#version 300 es\nlayout(location=0) in vec2 aP;uniform vec2 uSize;out vec2 vPx;" +
    "void main(){vPx=(aP*.5+.5)*uSize;vPx.y=uSize.y-vPx.y;gl_Position=vec4(aP,0.,1.);}";
  // (the trials' bakes: a quad over a texture, with its texture coordinates as they are)
  var VS_BAKE = "#version 300 es\nlayout(location=0) in vec2 aP;out vec2 vT;void main(){vT=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}";

  // shared: lighting helpers
  var COMMON =
    "#version 300 es\nprecision highp float;\n" +
    "uniform vec2 uSize;uniform float uEdge;uniform vec3 uEye;uniform float uT;uniform int uOn;\n" +
    "uniform vec4 uLampP[4];uniform vec4 uLampC[4];\n" +
    "uniform vec3 uRoomC;uniform float uRoomK;\n" +
    "uniform vec4 uCur;uniform vec3 uCurC;\n" +
    "uniform vec4 uLas;uniform vec4 uLas2;uniform vec3 uLasC;\n" +
    "uniform sampler2D uNeon;uniform vec4 uNeonR;uniform float uNeonK;uniform vec3 uNeonC;\n" +
    "bool sw(int b){return (uOn&b)!=0;}\n" +
    "float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n" +
    "float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);" +
    "return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}\n" +
    "float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=p*2.03+17.1;a*=.5;}return s;}\n" +
    // the neon's glow round the letters: a few blur levels of their shape summed into a long, smooth falloff
    "float glowAt(vec2 p){vec2 u=(p-uNeonR.xy)/uNeonR.zw;if(u.x<-.05||u.y<-.3||u.x>1.05||u.y>1.3)return 0.;" +
    "return textureLod(uNeon,u,1.5).a*.35+textureLod(uNeon,u,3.).a*.45+textureLod(uNeon,u,4.5).a*.55+textureLod(uNeon,u,6.).a*.6;}\n" +
    "vec3 lampL(int i,vec3 P,out float k){vec4 lp=uLampP[i];vec3 d=vec3(lp.xy,-lp.z)-P;float r=length(d);" +
    "k=uLampC[i].a/(1.+pow(r/lp.w,2.2)*2.5);return d/r;}\n" +
    // the laser's sheet of light meets the surface along a line; on a raised point the line lands nearer the beam's
    // source, so it wobbles over the relief (o = how far a point stands proud, in px)
    "float laserAt(vec2 p,float o){if(uLas.w<=0.)return 0.;vec2 n=vec2(-sin(uLas.y),cos(uLas.y));" +
    "float d=dot(p-vec2(uLas.x,uEdge),n)+o*uLas2.x;float w=uLas.z;" +
    "return uLas.w*(exp(-d*d/(w*w))+.18*exp(-abs(d)/(w*9.)));}\n" +
    // (footer-glow: the glow and its slope, baked once over the same box; uGlowOn is off where it can't be baked)
    (T.glow
      ? "uniform sampler2D uGlowB;uniform float uGlowOn;\n" +
        "vec3 glowG(vec2 p){vec2 u=(p-uNeonR.xy)/uNeonR.zw;if(u.x<-.05||u.y<-.3||u.x>1.05||u.y>1.3)return vec3(0.);" +
        "return texture(uGlowB,(u-vec2(-.05,-.3))/vec2(1.1,1.6)).rgb;}\n"
      : "");

  // The slab: its front face (relief, parallax, every light, frost), its bevelled top edge and its top face.
  var SLAB_FN =
    "float relH(vec2 uv){return texture(uRel,uv).r;}\n" +
    // the fine tooth of the surface, from the colour map's own grain
    "float grain(vec2 uv){float a=dot(texture(uAlb,uv).rgb,vec3(.3,.59,.11));float b=dot(textureLod(uAlb,uv,1.6).rgb,vec3(.3,.59,.11));return a-b;}\n" +
    "float hAt(vec2 uv){return relH(uv)+grain(uv)*.45;}\n" +
    "vec2 uvOf(vec2 p){return (p-uCover.xy)/uCover.zw;}\n";
  // the surface's tilt, from the relief and the grain
  var NORMAL_FD =
    " vec2 tx=1./uCover.zw;float e=.9;\n" +
    " float hx=(hAt(uv+vec2(tx.x*e,0.))-hAt(uv-vec2(tx.x*e,0.)))/(2.*e),hy=(hAt(uv+vec2(0.,tx.y*e))-hAt(uv-vec2(0.,tx.y*e)))/(2.*e);\n";
  var POM_N = T.pom ? "6" : "12";
  var FS_SLAB =
    COMMON +
    "in vec2 vPx;out vec4 O;\n" +
    "uniform sampler2D uAlb,uRel,uSnowF;uniform vec4 uCover;uniform float uDepth,uPar,uSlab,uBevel,uFrost,uDebug,uFoot;\n" +
    (T.bake ? "uniform sampler2D uBake;uniform vec4 uBakeR;uniform float uBakeOn;\n" : "") +
    SLAB_FN +
    "vec3 tone(vec3 c){c=max(c,0.);return 1.-exp(-c*1.15-c*c*.25);}\n" +
    "vec3 srgb(vec3 c){return pow(tone(c),vec3(1./2.2));}\n" +
    "vec3 tolin(vec3 c){return pow(c,vec3(2.2));}\n" +
    "float shadowMarch(vec2 uv,float h0,vec3 L){if(L.z<.02)return 0.;float s=1.;vec2 st=L.xy/L.z*uDepth/uCover.zw;" +
    "for(int i=1;i<=6;i++){float t=float(i)/6.*(1.-h0);float hh=relH(uv+st*t);float d=(hh-(h0+t))*uDepth;s=min(s,1.-clamp(d*.7,0.,1.));}return s;}\n" +
    "void main(){vec2 p=vPx;\n" +
    // ---- above the slab: its top face, seen from above when the slab is below the middle of the screen
    " if(p.y<uEdge){float e=uEdge-uEye.y,yy=p.y-uEye.y;if(e<=0.||yy<=0.){O=vec4(0.);return;}\n" +
    "  float z=uEye.z*(e/yy-1.);if(z<0.||z>uSlab){O=vec4(0.);return;}\n" +
    "  float x=uEye.x+(p.x-uEye.x)*(uEye.z+z)/uEye.z;vec3 P=vec3(x,uEdge,z);vec3 N=vec3(0.,-1.,0.);\n" +
    "  vec2 uv=uvOf(vec2(x,uEdge+uSlab-z));vec3 alb=tolin(texture(uAlb,uv).rgb);\n" +
    "  vec3 lit=vec3(.012,.008,.018);\n" +
    "  if(sw(4))lit+=uRoomC*uRoomK*1.25;\n" +
    "  if(sw(8))for(int i=0;i<4;i++){float k;vec3 L=lampL(i,P,k);lit+=uLampC[i].rgb*k*max(dot(N,L),0.);}\n" +
    "  if(sw(16)&&uCur.w>0.){vec3 d=vec3(uCur.xy,-uCur.z)-P;float r=length(d);lit+=uCurC*uCur.w*max(dot(N,d/r),0.)/(1.+pow(r/260.,2.)*3.);}\n" +
    "  float back=smoothstep(uSlab,uSlab*.6,z);vec3 col=alb*lit*mix(.5,1.,back);\n" +
    "  if(sw(32))col+=uLasC*laserAt(vec2(x,uEdge),0.)*.6;\n" +
    "  O=vec4(srgb(col),1.);return;}\n" +
    // ---- the front face
    " vec3 P0=vec3(p,0.);vec3 V=normalize(vec3(uEye.xy-p,uEye.z));\n" +
    " vec2 uv=uvOf(p);\n" +
    // parallax: walk the view ray down into the relief until it meets the surface
    (T.relh ? " float h0=0.;if(uPar<=0.)h0=relH(uv);else{" : " float h0=relH(uv);if(uPar>0.){") +
    "vec2 st=-V.xy/V.z*uDepth*uPar/uCover.zw;float n=" + POM_N + ".,ld=0.,lh=1.;vec2 cuv=uv;float pd=0.;\n" +
    "  for(int i=1;i<=" + POM_N + ";i++){float d=float(i)/n;float hh=relH(uv+st*d);if(1.-hh<=d){float a=(1.-lh)-pd,b=(1.-hh)-d;float f=a/(a-b);cuv=uv+st*mix(pd,d,f);break;}pd=d;lh=hh;cuv=uv+st*d;}\n" +
    "  uv=cuv;h0=relH(uv);}\n" +
    // the surface's tilt, from the relief and the grain (footer-bake: read from the bake, where there is one)
    (T.bake
      ? " vec2 hg;if(uBakeOn>0.)hg=texture(uBake,(uCover.xy+uv*uCover.zw-uBakeR.xy)/uBakeR.zw).rg;else{\n" + NORMAL_FD + " hg=vec2(hx,hy);}\n" +
        " float hx=hg.x,hy=hg.y;\n"
      : NORMAL_FD) +
    " vec3 N=normalize(vec3(-hx*uDepth,-hy*uDepth,1.));\n" +
    // the bevel along the top edge (a little chipped): its face looks up and out
    (T.noise
      ? " float ey=p.y-uEdge;if(ey<uBevel+1.)ey-=(vnoise(vec2(p.x*.09,3.))-.5)*1.4;float bev=1.-smoothstep(0.,uBevel,ey);\n" +
        " if(bev>0.)N=normalize(mix(N,normalize(vec3(N.xy*.4+vec2(0.,-1.),.75)),bev));\n"
      : " float ey=p.y-uEdge-(vnoise(vec2(p.x*.09,3.))-.5)*1.4;float bev=1.-smoothstep(0.,uBevel,ey);\n" +
        " N=normalize(mix(N,normalize(vec3(N.xy*.4+vec2(0.,-1.),.75)),bev));\n") +
    " vec3 alb=tolin(texture(uAlb,uv).rgb);float polish=smoothstep(.06,.16,dot(textureLod(uAlb,uv,4.).rgb,vec3(.33)));\n" +
    " float ao=mix(.42,1.,smoothstep(.0,.55,h0));\n" +
    " float sf=texture(uSnowF,vec2(p.x/uSize.x,.5)).r;float lip=min(4.,sf*.2);\n" +
    " float under=sf>.4?(1.-smoothstep(lip,lip+5.+sf*.7,p.y-uEdge))*clamp(sf/5.,0.,1.):0.;\n" +
    " bev*=1.-clamp(sf/2.,0.,1.);\n" +
    " vec3 dif=vec3(0.),spc=vec3(0.);float sh=0.;\n" +
    // a faint fill from the room everywhere (the slab is never pitch black), darker toward the foot of the page
    " float foot=clamp((p.y-uEdge)/max(uFoot,1.),0.,1.);\n" +
    " vec3 amb=mix(vec3(.075,.056,.085),vec3(.04,.032,.05),foot)*(.55+.45*N.z)*ao;\n" +
    " if(sw(1))dif+=amb*(1.-under*.6);\n" +
    // the room's light over the top edge, falling off down the face
    " if(sw(4)){vec3 L=normalize(vec3(0.,-1.,.42));float k=uRoomK*(exp(-(p.y-uEdge)/70.)*.9+.05)*(1.-under*.92);float d=max(dot(N,L),0.);dif+=uRoomC*k*d*ao;\n" +
    "  dif+=uRoomC*uRoomK*bev*1.6;}\n" +
    // the lamps off the screen's edges
    " if(sw(8))for(int i=0;i<4;i++){float k;vec4 lp=uLampP[i];vec3 d=vec3(lp.xy-p,lp.z);float r=length(d);vec3 L=d/r;k=uLampC[i].a/(1.+pow(r/lp.w,2.2)*2.5);\n" +
    "  float nd=max(dot(N,L),0.);dif+=uLampC[i].rgb*k*nd*ao;vec3 Hh=normalize(L+V);spc+=uLampC[i].rgb*k*pow(max(dot(N,Hh),0.),18.)*.05*polish;}\n" +
    // the neon: light skimming out of the channel, from the letters, low across the face
    (T.glow
      ? " if(sw(2)&&uNeonK>0.){float g;vec2 gr;if(uGlowOn>0.){vec3 gg=glowG(p);g=gg.x;gr=gg.yz;}else{g=glowAt(p);float s=3.;" +
        "gr=vec2(glowAt(p+vec2(s,0.))-glowAt(p-vec2(s,0.)),glowAt(p+vec2(0.,s))-glowAt(p-vec2(0.,s)));}if(g>.001){\n"
      : " if(sw(2)&&uNeonK>0.){float g=glowAt(p);if(g>.001){float s=3.;vec2 gr=vec2(glowAt(p+vec2(s,0.))-glowAt(p-vec2(s,0.)),glowAt(p+vec2(0.,s))-glowAt(p-vec2(0.,s)));\n") +
    "  vec3 L=normalize(vec3(gr/(length(gr)+1e-4)*(1.-smoothstep(.0,.6,g)*.5),.42));float nd=max(dot(N,L),0.);float shd=sw(1024)?shadowMarch(uv,h0,L):1.;\n" +
    "  dif+=uNeonC*uNeonK*g*nd*shd*ao*1.35;vec3 Hh=normalize(L+V);spc+=uNeonC*uNeonK*g*pow(max(dot(N,Hh),0.),20.)*.12*polish*shd;}}\n" +
    // the cursor, a low torch
    " if(sw(16)&&uCur.w>0.){vec3 d=vec3(uCur.xy-p,uCur.z);float r=length(d);vec3 L=d/r;float k=uCur.w/(1.+pow(r/240.,2.)*3.);\n" +
    (T.shadow
      ? "  if(k>.004){float nd=max(dot(N,L),0.);float shd=1.;if(sw(1024)&&k>.02)shd=mix(1.,shadowMarch(uv,h0,L),smoothstep(.02,.04,k));dif+="
      : "  if(k>.004){float nd=max(dot(N,L),0.);float shd=sw(1024)?shadowMarch(uv,h0,L):1.;dif+=") +
    "uCurC*k*nd*shd*ao;vec3 Hh=normalize(L+V);spc+=uCurC*k*pow(max(dot(N,Hh),0.),24.)*.22*polish*shd;sh=shd;}}\n" +
    " vec3 col=alb*dif+spc;\n" +
    // a laser landing on it: a line that wobbles over the relief, glancing brighter off the faces that meet it
    " if(sw(32)&&uLas.w>0.){float l=laserAt(p,(h0-.55)*uDepth);vec2 ln=vec2(-sin(uLas.y),cos(uLas.y));vec3 Lb=normalize(vec3(ln*.9,.32));\n" +
    // the faces turned to the beam catch it, the pits lose it, and the coherent light shimmers (speckle)
    "  float sp=.55+.9*hash(floor(p*.7)+floor(uT*24.));col+=uLasC*l*(.18+1.9*max(dot(N,Lb),0.))*mix(1.,sp,.6)*(.5+h0);}\n" +
    // snow lying in the upward-facing pits near the top
    (T.noise ? " if(sw(64)&&uFrost>0.&&p.y-uEdge<200.){" : " if(sw(64)&&uFrost>0.){") +
    "float near=exp(-max(p.y-uEdge-lip,0.)/7.)*.8+exp(-(p.y-uEdge)/40.)*.12;float pit=smoothstep(.5,.2,h0);float up=clamp(-N.y*3.+.35,0.,1.);\n" +
    "  float sp=smoothstep(.55,.8,vnoise(p*.6)+vnoise(p*.17)*.4);float f=uFrost*near*clamp(pit*up*1.6+bev*.6,0.,1.)*mix(.4,1.,sp);\n" +
    "  vec3 snowLit=dif*1.8+vec3(.035,.035,.05);col=mix(col,vec3(.82,.86,.95)*snowLit,clamp(f,0.,.7));}\n" +
    " if(uDebug==1.)col=vec3(h0*h0);\n" +
    " if(uDebug==2.)col=tolin(N*.5+.5);\n" +
    " if(uDebug==3.)col=dif;\n" +
    " O=vec4(srgb(col),1.);}\n";

  // The snow bank on top: a mesh whose points the simulation moves; lit by the same lights.
  var VS_SNOW =
    "#version 300 es\nlayout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aA;\n" +
    "uniform vec2 uSize;uniform vec3 uEye;out vec3 vP;out vec3 vN;out float vA;out float vAo;\n" +
    "void main(){vP=aP;vN=aN;vA=aA.x;vAo=aA.y;float s=uEye.z/(uEye.z+aP.z);vec2 q=uEye.xy+(aP.xy-uEye.xy)*s;\n" +
    "gl_Position=vec4(q.x/uSize.x*2.-1.,1.-q.y/uSize.y*2.,clamp(aP.z/400.,-1.,1.)*.5+.4,1.);}";
  var FS_SNOW =
    COMMON +
    "in vec3 vP;in vec3 vN;in float vA;in float vAo;out vec4 O;\n" +
    "vec3 tone(vec3 c){c=max(c,0.);return 1.-exp(-c*1.15-c*c*.25);}\n" +
    "vec3 srgb(vec3 c){return pow(tone(c),vec3(1./2.2));}\n" +
    "uniform vec3 uFogC;uniform float uDebug;\n" +
    "void main(){vec3 N=normalize(vN);vec3 P=vP;vec3 V=normalize(vec3(uEye.xy,-uEye.z)-P);\n" +
    // a little powder texture on the surface
    // powder: the surface is lumpy at every scale, never smooth like icing
    " vec2 q=vec2(P.x,P.y*.8+P.z*.9);float n1=vnoise(q*.55)-.5,n2=vnoise(q*1.4+7.)-.5,n3=vnoise(q*3.1+3.)-.5;\n" +
    " N=normalize(N+vec3(n1*.5+n2*.3+n3*.2,(n2*.3-n1*.2)*.6,(n3*.25+n1*.2)));\n" +
    " float up=clamp(-N.y*.5+.5,0.,1.);vec3 lit=mix(vec3(.01,.013,.03),uFogC*.5+vec3(.02,.024,.045),up*up)*(1.-vAo*.8);vec3 back=vec3(0.);float glint=0.;\n" +
    " vec2 cell=floor(P.xz*vec2(.9,1.)+vec2(0.,P.y*.7));float rnd=hash(cell);\n" +
    " vec3 key=mix(uRoomC,vec3(dot(uRoomC,vec3(.3,.55,.15))),.5)*uRoomK;\n" +
    " if(sw(4)){vec3 L=normalize(vec3(0.,-1.,-.3));float d=dot(N,L);lit+=key*pow(max((d+.08)/1.08,0.),1.6)*3.;back+=key*max(-d,0.)*.12;\n" +
    "  glint+=step(.985,rnd)*pow(max(dot(normalize(L+V),N),0.),6.)*uRoomK;}\n" +
    " if(sw(8))for(int i=0;i<4;i++){float k;vec3 L=lampL(i,P,k);float d=dot(N,L);lit+=uLampC[i].rgb*k*max((d+.1)/1.1,0.)*.45;back+=uLampC[i].rgb*k*max(-d,0.)*.15;}\n" +
    (T.glow
      ? " if(sw(2)&&uNeonK>0.){vec2 gq=vec2(P.x,max(P.y,uEdge+2.));float g;if(uGlowOn>0.)g=glowG(gq).x;else g=glowAt(gq);"
      : " if(sw(2)&&uNeonK>0.){float g=glowAt(vec2(P.x,max(P.y,uEdge+2.)));") +
    "vec3 L=normalize(vec3(0.,1.,-.5));float d=dot(N,L);lit+=uNeonC*uNeonK*g*max((d+.4)/1.4,0.)*1.1;}\n" +
    " if(sw(16)&&uCur.w>0.){vec3 d=vec3(uCur.xy,-uCur.z)-P;float r=length(d);vec3 L=d/r;float k=uCur.w/(1.+pow(r/240.,2.)*3.);float dd=dot(N,L);\n" +
    "  lit+=uCurC*k*max((dd+.35)/1.35,0.);back+=uCurC*k*max(-dd,0.)*.35;glint+=step(.975,rnd)*pow(max(dot(normalize(L+V),N),0.),8.)*k*3.;}\n" +
    " vec3 alb=vec3(.86,.9,1.);\n" +
    // light let through where the bank is thin (its overhanging front), tinted as light in snow is
    " vec3 col=alb*lit+back*vec3(.7,.85,1.)*vA;\n" +
    " if(sw(4)){vec3 Hh=normalize(normalize(vec3(0.,-1.,-.3))+V);col+=key*pow(max(dot(N,Hh),0.),18.)*.35;}\n" +
    " vec2 gc=floor(q*.75);float gr=hash(gc);if(gr>.9){vec3 fn=normalize(N+(vec3(hash(gc+1.3),hash(gc+2.7),hash(gc+5.1))-.5)*1.3);\n" +
    "  vec2 gf=fract(q*.75)-.5;float dot_=exp(-dot(gf,gf)*40.);vec3 Lk=normalize(vec3(0.,-1.,-.3));\n" +
    "  float gk=pow(max(dot(fn,normalize(Lk+V)),0.),40.)*length(key)*2.5;\n" +
    "  if(uCur.w>0.){vec3 dc=vec3(uCur.xy,-uCur.z)-P;float r=length(dc);gk+=pow(max(dot(fn,normalize(dc/r+V)),0.),40.)*uCur.w*4./(1.+pow(r/200.,2.)*3.);}\n" +
    "  col+=vec3(1.,.97,1.)*gk*dot_*(.75+.25*sin(uT*2.+gr*60.));}\n" +
    " col*=.88+.24*vnoise(q*1.7+11.);\n" +
    " if(sw(32)&&uLas.w>0.)col+=uLasC*laserAt(P.xy,0.)*.7;\n" +
    // where the bank meets the stone it is shaded
    " col*=(1.-vAo*.55)*mix(.45,1.,smoothstep(-2.,3.,uEdge-P.y));\n" +
    " if(uDebug==2.)col=pow(N*.5+.5,vec3(2.2));\n" +
    " if(uDebug==3.)col=lit;\n" +
    " O=vec4(srgb(col),1.);}\n";

  // Falling snow and powder: soft points, nearer ones larger and out of focus.
  var VS_FLAKE =
    "#version 300 es\nlayout(location=0) in vec4 aP;layout(location=1) in vec2 aS;\n" +
    "uniform vec2 uSize;uniform vec3 uEye;uniform float uDpr;uniform sampler2D uNeon;uniform vec4 uNeonR;uniform float uNeonK;uniform vec3 uNeonC;\n" +
    "uniform vec3 uRoomC;uniform float uRoomK;uniform float uEdge;uniform vec4 uCur;uniform vec3 uCurC;uniform vec4 uLampP[4];uniform vec4 uLampC[4];\n" +
    "out float vA;out float vSoft;out vec3 vC;\n" +
    "void main(){float s=uEye.z/(uEye.z+aP.z);vec2 q=uEye.xy+(aP.xy-uEye.xy)*s;\n" +
    " float coc=abs(aP.z)/(uEye.z+aP.z)*42.;float size=aS.x*s;float ps=size+coc;gl_PointSize=max(ps*uDpr,1.);\n" +
    " vA=aP.w*min(1.,(size*size+.5)/(ps*ps+.5))*1.15;vSoft=clamp(coc/(ps+1e-3),0.,1.);\n" +
    " vec2 u=(q-uNeonR.xy)/uNeonR.zw;float g=(u.x>-.1&&u.x<1.1&&u.y>-.4&&u.y<1.4)?textureLod(uNeon,u,4.5).a*.6+textureLod(uNeon,u,6.).a*.7:0.;\n" +
    " vec3 c=vec3(.16,.16,.2)+uRoomC*uRoomK*(.5+.5*exp(-max(q.y-uEdge,0.)/90.))+uNeonC*uNeonK*g*1.6;\n" +
    " for(int i=0;i<4;i++){float r=length(uLampP[i].xy-q);c+=uLampC[i].rgb*uLampC[i].a/(1.+pow(r/uLampP[i].w,2.2)*2.5)*.8;}\n" +
    " if(uCur.w>0.){float r=length(uCur.xy-q);c+=uCurC*uCur.w*1.4/(1.+pow(r/150.,2.)*3.);}\n" +
    " vC=c*aS.y;gl_Position=vec4(q.x/uSize.x*2.-1.,1.-q.y/uSize.y*2.,0.,1.);}";
  var FS_FLAKE =
    "#version 300 es\nprecision highp float;in float vA;in float vSoft;in vec3 vC;out vec4 O;\n" +
    "void main(){vec2 d=gl_PointCoord*2.-1.;float r=length(d);float a=1.-smoothstep(mix(.35,.0,vSoft),1.,r);\n" +
    "a*=vA;vec3 c=pow(max(vC,0.),vec3(1./2.2));O=vec4(c*a,a);}";

  // The haze drifting over the top edge.
  var FS_FOG =
    COMMON +
    "in vec2 vPx;out vec4 O;uniform vec3 uFogC;\n" +
    "void main(){vec2 p=vPx;float dy=p.y-uEdge;float band=exp(-abs(dy+6.)/(dy<0.?38.:22.));\n" +
    " float n=fbm(vec2(p.x*.0045+uT*.018,dy*.016-uT*.01))*1.25-.32;float a=clamp(n,0.,1.)*band*.42;\n" +
    " O=vec4(pow(uFogC,vec3(1./2.2))*a,a);}";

  // (footer-glow) the neon's glow and its slope across the slab, over glowAt's box, as the slab works them out
  var FS_BAKE_GLOW =
    COMMON +
    "in vec2 vT;out vec4 O;\n" +
    "void main(){vec2 u=vec2(-.05,-.3)+vT*vec2(1.1,1.6);vec2 p=uNeonR.xy+u*uNeonR.zw;float g=glowAt(p);float s=3.;\n" +
    " vec2 gr=vec2(glowAt(p+vec2(s,0.))-glowAt(p-vec2(s,0.)),glowAt(p+vec2(0.,s))-glowAt(p-vec2(0.,s)));O=vec4(g,gr,1.);}";
  // (footer-bake) the concrete's tilt over the slab's face, as the slab works it out, one texel to a pixel
  var FS_BAKE_SLAB =
    "#version 300 es\nprecision highp float;in vec2 vT;out vec4 O;\n" +
    "uniform sampler2D uAlb,uRel;uniform vec4 uCover,uBakeR;\n" +
    SLAB_FN +
    "void main(){vec2 p=uBakeR.xy+vT*uBakeR.zw;vec2 uv=uvOf(p);\n" +
    NORMAL_FD +
    " O=vec4(hx,hy,0.,1.);}";

  function compile(vs, fs) {
    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + "\n" + src.slice(0, 200));
      return s;
    }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {};
    var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var info = gl.getActiveUniform(p, i);
      u[info.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, info.name);
    }
    return { p: p, u: u };
  }

  function texture(img, mips) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  function load(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.decoding = "async";
      im.onload = function () {
        res(im);
      };
      im.onerror = rej;
      im.src = src;
    });
  }

  // ------------------------------------------------------------------ the neon's shape, as light
  var neonImg = null, neonRect = [0, 0, 1, 1], neonPad = 0, neonCanvas = null;
  var lockup = footer.querySelector(".neon-lockup--footer");
  var groove = footer.querySelector(".neon-wordmark__groove");
  function drawNeon() {
    if (!neonImg || !groove) return;
    var r = groove.getBoundingClientRect();
    if (!r.width) return;
    // the groove's picture has 20 units of margin round the letters on a 1495.54 x 142.77 box; the light's texture
    // reaches well past the letters so its glow can spread across the slab
    neonPad = Math.round(r.height * 2.2);
    var w = Math.round(r.width + neonPad * 2), h = Math.round(r.height + neonPad * 2);
    var k = Math.min(1, 1400 / w);
    neonCanvas = neonCanvas || document.createElement("canvas");
    neonCanvas.width = Math.max(2, Math.round(w * k));
    neonCanvas.height = Math.max(2, Math.round(h * k));
    var c = neonCanvas.getContext("2d");
    c.clearRect(0, 0, neonCanvas.width, neonCanvas.height);
    c.drawImage(neonImg, neonPad * k, neonPad * k, r.width * k, r.height * k);
    gl.bindTexture(gl.TEXTURE_2D, tex.neon);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, neonCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    var fr = canvas.getBoundingClientRect();
    neonRect = [r.left - fr.left - neonPad, r.top - fr.top - neonPad, w, h];
    if (T.glow) bakeGlow();
  }

  // how lit the neon is: it strikes on with a flicker when the footer arrives (the "?ignite" timeline inside its
  // picture, 1.92 s), and holds
  var igniteAt = -1;
  var neonLevel = 0;
  function watchIgnite() {
    if (!lockup) return;
    var img = lockup.querySelector("img[data-neon-src], .neon-wordmark__asset");
    function check() {
      var any = lockup.querySelector('img[src*="?ignite"]');
      if (any && igniteAt < 0) igniteAt = performance.now();
    }
    check();
    new MutationObserver(check).observe(lockup, { subtree: true, attributes: true, attributeFilter: ["src"] });
    // without the strike (the sign already lit), it is simply on
    setTimeout(function () {
      if (igniteAt < 0 && img && img.getAttribute("src") && !img.hasAttribute("data-neon-src")) igniteAt = performance.now() - 5000;
    }, 4000);
  }
  var STRIKE = [[0, 0], [0.1, 0], [0.12, 0.85], [0.17, 0.1], [0.3, 0], [0.34, 0.7], [0.38, 0.3], [0.46, 0.9], [0.5, 0.45], [0.58, 1], [1, 1]];
  function neonNow(now) {
    if (igniteAt < 0) return 0;
    var u = (now - igniteAt) / 1920;
    if (u >= 1) return 1;
    for (var i = 1; i < STRIKE.length; i++) {
      if (u <= STRIKE[i][0]) {
        var a = STRIKE[i - 1], b = STRIKE[i];
        return a[1] + (b[1] - a[1]) * ((u - a[0]) / (b[0] - a[0]));
      }
    }
    return 1;
  }

  // ------------------------------------------------------------------ the snow
  var NX = 0, NZ = phone ? 6 : 8, DX = 1, DZ = 1;
  var SH = null, STICK = null; // height of snow per cell; how sticky each place is
  // the angles (from straight out, up) of the rows round the bank's rounded front
  var FRONT_ROWS = [-1.45, -1.0, -0.55, -0.15, 0.3, 0.75, 1.2];
  var EQ = null, OVER = null, FRONT = null; // per column: where the wind lets the snow settle, how far it overhangs
  var ROWS = 0, snowVerts = null, snowIdx = null, snowCount = 0;
  // (footer-cpu: the lumps' noise and the front rows' angles, worked out once per bank; footer-snow-hz: whether the
  // bank has to be rebuilt, and the time not yet stepped)
  var LUMP = null, FR_S = null, FR_C = null, snowDirty = true, snowAcc = 0, snowBusyUntil = 0;
  var flakes = [], bits = [], flakesFilled = false;
  var wind = 0, windT = 0;
  function cellsFor(width) {
    return Math.max(80, Math.min(phone ? 200 : 560, Math.round(width / (phone ? 3 : 2.6))));
  }
  function seedSnow(width) {
    var old = SH, oldNX = NX;
    NX = cellsFor(width);
    DX = width / (NX - 1);
    DZ = SLAB / (NZ - 1);
    SH = new Float32Array(NX * NZ);
    STICK = new Float32Array(NX * NZ);
    EQ = new Float32Array(NX);
    OVER = new Float32Array(NX);
    FRONT = new Float32Array(NX);
    for (var c0 = 0; c0 < NX; c0++) {
      var xx = c0 * DX;
      // drifts: deep where the wind drops the snow, thin where it scours, with smaller lumps in them
      EQ[c0] = SNOW_EQ * (0.3 + 1.25 * Math.pow(fbm1(xx * 0.0042 + 3.1), 1.4) * 1.6 + 0.3 * (fbm1(xx * 0.045) - 0.5));
      OVER[c0] = 0.55 + 0.9 * fbm1(xx * 0.012 + 9.7);
    }
    for (var i = 0; i < NX; i++)
      for (var j = 0; j < NZ; j++) {
        var x = i * DX;
        STICK[i * NZ + j] = 0.85 + 0.6 * fbm1(x * 0.02 + j * 0.3) + 0.25 * (Math.random() - 0.5);
        if (old) {
          var oi = Math.min(oldNX - 1, Math.round((i / (NX - 1)) * (oldNX - 1)));
          SH[i * NZ + j] = old[oi * NZ + Math.min(j, NZ - 1)];
        } else {
          // as if it had been snowing all evening: deeper where the wind has drifted it, a little lower toward the front
          SH[i * NZ + j] = Math.max(0, EQ[i] * (0.82 + 0.18 * (j / (NZ - 1))) + (Math.random() - 0.5) * 1.2);
        }
      }
    if (!old) for (var k = 0; k < 80; k++) relax(1);
    ROWS = NZ + FRONT_ROWS.length + 1;
    snowVerts = new Float32Array(NX * ROWS * 8);
    var idx = [];
    for (var r = 0; r < ROWS - 1; r++)
      for (var c = 0; c < NX - 1; c++) {
        var a = r * NX + c, b = a + 1, d = a + NX, e = d + 1;
        idx.push(a, d, b, b, d, e);
      }
    snowIdx = new Uint32Array(idx);
    snowCount = idx.length;
    if (T.cpu) {
      LUMP = new Float64Array(ROWS * NX);
      for (var lr = 0; lr < ROWS; lr++)
        for (var li = 0; li < NX; li++) {
          var lx = li * DX;
          LUMP[lr * NX + li] = (n1(lx * 0.21 + lr * 1.7) - 0.5) * 1.4 + (n1(lx * 0.06 + 40) - 0.5) * 1.6;
        }
      FR_S = FRONT_ROWS.map(Math.sin);
      FR_C = FRONT_ROWS.map(Math.cos);
      // (the bank's points fit in 16-bit numbers: half the index memory)
      if (NX * ROWS <= 65535) snowIdx = new Uint16Array(idx);
    }
    snowDirty = true;
  }
  var SEED = Math.random() * 1000;
  function h1(n) {
    var x = Math.sin(n * 127.1 + SEED) * 43758.5453;
    return x - Math.floor(x);
  }
  function n1(x) {
    var i = Math.floor(x), f = x - i;
    f = f * f * (3 - 2 * f);
    return h1(i) + (h1(i + 1) - h1(i)) * f;
  }
  // 0..1, a soft, uneven noise along the slab
  function fbm1(x) {
    var s = 0, a = 0.5, n = 0;
    for (var i = 0; i < 4; i++) {
      s += a * n1(x + i * 31.7);
      n += a;
      x *= 2.07;
      a *= 0.5;
    }
    return s / n;
  }
  function at(i, j) {
    return SH[i * NZ + j];
  }
  // Snow slumps where it is piled steeper than it can hold: each place gives its excess to a lower neighbour. How
  // steep it can stand depends on its stickiness (fresh, cold snow holds steep faces).
  function relax(passes) {
    for (var p = 0; p < passes; p++) {
      for (var i = 0; i < NX; i++)
        for (var j = 0; j < NZ; j++) {
          var a = i * NZ + j, h = SH[a], hold = STICK[a];
          if (i + 1 < NX) give(a, a + NZ, h, DX * 1.15 * hold);
          if (j + 1 < NZ) give(a, a + 1, SH[a], DZ * 1.1 * hold);
        }
    }
  }
  function give(a, b, ha, lim) {
    var d = ha - SH[b];
    if (d > lim) {
      var m = (d - lim) * 0.45;
      SH[a] -= m;
      SH[b] += m;
    } else if (-d > lim) {
      var n = (-d - lim) * 0.45;
      SH[b] -= n;
      SH[a] += n;
    }
  }
  function deposit(x, z, amount, spread) {
    var ci = x / DX, cj = z / DZ;
    var r = Math.max(1, Math.round(spread / DX));
    var tot = 0, i, w;
    for (i = -r; i <= r; i++) tot += Math.exp((-i * i) / (r * r * 0.5));
    for (i = -r; i <= r; i++) {
      var ii = Math.round(ci) + i;
      if (ii < 0 || ii >= NX) continue;
      w = Math.exp((-i * i) / (r * r * 0.5)) / tot;
      var j0 = Math.max(0, Math.min(NZ - 1, Math.floor(cj))), j1 = Math.min(NZ - 1, j0 + 1), f = Math.max(0, Math.min(1, cj - j0));
      SH[ii * NZ + j0] += amount * w * (1 - f);
      SH[ii * NZ + j1] += amount * w * f;
    }
  }

  function stepSnow(dt) {
    // the wind: a slow drift with gusts in it
    windT += dt;
    wind = 14 * Math.sin(windT * 0.11) + 9 * Math.sin(windT * 0.37 + 1) + 6 * Math.sin(windT * 1.3 + 2) * Math.max(0, Math.sin(windT * 0.21));
    var i, j, a;
    // the snow too fine to see settles evenly; the bank packs down and the air takes a little back, so it holds at
    // about SNOW_EQ
    for (i = 0; i < NX; i++)
      for (j = 0; j < NZ; j++) {
        a = i * NZ + j;
        SH[a] += dt * ((EQ[i] * (0.85 + 0.15 * (j / (NZ - 1))) - SH[a]) / 80);
      }
    // the wind carries loose snow off the tops of the bank downwind, so drifts lean and ripple
    var gust = Math.max(0, Math.abs(wind) - 9) * 0.004;
    if (gust > 0) {
      var dir = wind > 0 ? 1 : -1;
      for (i = dir > 0 ? NX - 2 : 1; dir > 0 ? i >= 0 : i < NX; i -= dir)
        for (j = 0; j < NZ; j++) {
          a = i * NZ + j;
          var exposed = Math.max(0, SH[a] - SH[(i + dir) * NZ + j] + 2);
          var m = Math.min(SH[a] * 0.5, exposed * gust * dt * 30);
          SH[a] -= m;
          SH[(i + dir) * NZ + j] += m;
        }
    }
    relax(2);
    // too high at the front: the overhang can't hold, and a lump breaks away and falls
    for (i = 2; i < NX - 2; i++) {
      var h0 = at(i, 0);
      var limit = Math.max(SNOW_EQ * 1.4, EQ[i] * 1.3) * STICK[i * NZ];
      if (h0 > limit && Math.random() < dt * 3) breakLump(i, h0 - limit * 0.7);
    }
  }

  function breakLump(i, excess) {
    if (T.snowHz || T.fps30) snowBusyUntil = performance.now() + 1500;
    var w = 2 + Math.floor(Math.random() * 4);
    var vol = 0;
    for (var k = -w; k <= w; k++) {
      var ii = i + k;
      if (ii < 0 || ii >= NX) continue;
      var f = 1 - Math.abs(k) / (w + 1);
      for (var j = 0; j < Math.min(3, NZ); j++) {
        var take = Math.min(SH[ii * NZ + j], excess * f * (1 - j / 3));
        SH[ii * NZ + j] -= take;
        vol += take;
      }
    }
    var x = i * DX, h = at(i, 0);
    // the lump, then the powder it sheds as it goes
    var n = Math.min(7, 2 + Math.round(vol / 6));
    for (var c = 0; c < n; c++)
      bits.push({
        x: x + (Math.random() - 0.5) * w * DX,
        y: edge - h * 0.6 - Math.random() * 4,
        z: -2 - Math.random() * 6,
        vx: wind * 0.3 + (Math.random() - 0.5) * 20,
        vy: -10 - Math.random() * 20,
        vz: -Math.random() * 30,
        s: 2.6 + Math.random() * 2.4,
        a: 0.95,
        lump: true,
        life: 0,
      });
  }

  // the cursor dragged through the bank ploughs it: the snow it meets is pushed ahead and some of it thrown up
  function plough(px, py, vx, vy, dt) {
    var speed = Math.hypot(vx, vy);
    if (speed < 60) return;
    var i0 = Math.max(0, Math.floor((px - 22) / DX)), i1 = Math.min(NX - 1, Math.ceil((px + 22) / DX));
    for (var i = i0; i <= i1; i++) {
      var top = edge - at(i, 0) - 4;
      if (py < top - 10 || py > edge + 8) continue;
      if (T.snowHz || T.fps30) snowBusyUntil = performance.now() + 600;
      var d = Math.abs(i * DX - px) / 22;
      var f = Math.max(0, 1 - d) * Math.min(1, speed / 900) * dt * 14;
      var ahead = Math.max(0, Math.min(NX - 1, i + Math.round(((vx > 0 ? 1 : -1) * 16) / DX)));
      for (var j = 0; j < NZ; j++) {
        var a = i * NZ + j;
        var m = SH[a] * Math.min(0.9, f * (1 - (j / NZ) * 0.5));
        SH[a] -= m;
        SH[ahead * NZ + j] += m * 0.55;
        if (m > 0.4 && bits.length < 260 && Math.random() < 0.5)
          bits.push({
            x: i * DX,
            y: edge - SH[a] - 2,
            z: -j * DZ * 0.3 - Math.random() * 6,
            vx: vx * 0.35 + (Math.random() - 0.5) * 60,
            vy: -60 - Math.random() * 140 + vy * 0.2,
            vz: (Math.random() - 0.5) * 60,
            s: 1 + Math.random() * 1.6,
            a: 0.85,
            lump: false,
            life: 0,
          });
      }
    }
  }

  function buildSnowMesh() {
    var v = snowVerts, k = 0;
    function put(x, y, z, A, ao) {
      v[k] = x;
      v[k + 1] = y;
      v[k + 2] = z;
      v[k + 6] = A;
      v[k + 7] = ao;
      k += 8;
    }
    // Rows from under the lip, round the bank's rounded front (a bullnose that bulges out over the edge, more where
    // the snow is stickier) and back over its top. Its lip hangs a little down the face. Small lumps everywhere.
    var FR = FRONT_ROWS.length;
    for (var r = 0; r < ROWS; r++)
      for (var i = 0; i < NX; i++) {
        var x = i * DX, s0 = Math.max(0, at(i, 0));
        var R = Math.min(s0 * 0.5, 12) * (0.75 + 0.25 * OVER[i]);
        var ov = Math.min(R * (0.5 + 0.7 * OVER[i]), s0 * 0.6, 13);
        var cy = s0 - R, cz = -ov + R;
        var lump = (n1(x * 0.21 + r * 1.7) - 0.5) * 1.4 + (n1(x * 0.06 + 40) - 0.5) * 1.6;
        var y, z, A = 0, ao = 0;
        if (r === 0) {
          // the lip, just over the edge
          y = edge + Math.min(4, s0 * 0.2 * OVER[i]);
          z = -Math.min(ov, 3) * 0.3;
          A = 1;
          ao = 0.9;
        } else if (r < FR + 1) {
          var th = FRONT_ROWS[r - 1];
          y = edge - (cy + R * Math.sin(th)) - lump * 0.5 * Math.cos(th);
          z = cz - R * Math.cos(th) - lump * 0.6 * Math.cos(th);
          A = Math.max(0, 1 - Math.abs(th) / 1.6) * 0.8 + (th < 0 ? 0.3 : 0);
          ao = th < 0 ? 0.55 * -Math.sin(th) + 0.1 : 0;
        } else {
          var j = r - FR - 1, h = Math.max(0, at(i, j));
          y = edge - h - (j ? lump * 0.25 : 0);
          z = j === 0 ? Math.min(0, cz) : j * DZ;
          // hollows between drifts are shaded: lower than the snow round them
          var nb = (at(Math.max(0, i - 3), j) + at(Math.min(NX - 1, i + 3), j)) * 0.5;
          ao = Math.max(0, Math.min(0.5, (nb - h) / 6));
        }
        if (s0 < 0.4 && r <= FR) {
          y = edge;
          z = 0;
        }
        put(x, y, z, A, ao);
      }
    // normals from neighbours (across, then up the rows): outward, up from the top and toward the visitor at the front
    for (r = 0; r < ROWS; r++)
      for (i = 0; i < NX; i++) {
        var o = (r * NX + i) * 8;
        var l = (r * NX + Math.max(0, i - 1)) * 8, rr = (r * NX + Math.min(NX - 1, i + 1)) * 8;
        var dn = (Math.max(0, r - 1) * NX + i) * 8, upi = (Math.min(ROWS - 1, r + 1) * NX + i) * 8;
        var ax = v[rr] - v[l], ay = v[rr + 1] - v[l + 1], az = v[rr + 2] - v[l + 2];
        var bx = v[upi] - v[dn], by = v[upi + 1] - v[dn + 1], bz = v[upi + 2] - v[dn + 2];
        var nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        var len = Math.hypot(nx, ny, nz) || 1;
        v[o + 3] = nx / len;
        v[o + 4] = ny / len;
        v[o + 5] = nz / len;
      }
    // where the bank stands, for the stone under it
    for (i = 0; i < NX; i++) FRONT[i] = Math.max(0, at(i, 0)) * OVER[i];
  }

  // (footer-cpu) the same bank as buildSnowMesh, with its noise and angles looked up, written straight in
  function buildSnowMeshLut() {
    var v = snowVerts, k = 0;
    var FR = FRONT_ROWS.length;
    for (var r = 0; r < ROWS; r++)
      for (var i = 0; i < NX; i++) {
        var x = i * DX, s0 = Math.max(0, at(i, 0));
        var R = Math.min(s0 * 0.5, 12) * (0.75 + 0.25 * OVER[i]);
        var ov = Math.min(R * (0.5 + 0.7 * OVER[i]), s0 * 0.6, 13);
        var cy = s0 - R, cz = -ov + R;
        var lump = LUMP[r * NX + i];
        var y, z, A = 0, ao = 0;
        if (r === 0) {
          y = edge + Math.min(4, s0 * 0.2 * OVER[i]);
          z = -Math.min(ov, 3) * 0.3;
          A = 1;
          ao = 0.9;
        } else if (r < FR + 1) {
          var th = FRONT_ROWS[r - 1], sn = FR_S[r - 1], cs = FR_C[r - 1];
          y = edge - (cy + R * sn) - lump * 0.5 * cs;
          z = cz - R * cs - lump * 0.6 * cs;
          A = Math.max(0, 1 - Math.abs(th) / 1.6) * 0.8 + (th < 0 ? 0.3 : 0);
          ao = th < 0 ? 0.55 * -sn + 0.1 : 0;
        } else {
          var j = r - FR - 1, h = Math.max(0, at(i, j));
          y = edge - h - (j ? lump * 0.25 : 0);
          z = j === 0 ? Math.min(0, cz) : j * DZ;
          var nb = (at(Math.max(0, i - 3), j) + at(Math.min(NX - 1, i + 3), j)) * 0.5;
          ao = Math.max(0, Math.min(0.5, (nb - h) / 6));
        }
        if (s0 < 0.4 && r <= FR) {
          y = edge;
          z = 0;
        }
        v[k] = x;
        v[k + 1] = y;
        v[k + 2] = z;
        v[k + 6] = A;
        v[k + 7] = ao;
        k += 8;
      }
    for (r = 0; r < ROWS; r++)
      for (i = 0; i < NX; i++) {
        var o = (r * NX + i) * 8;
        var l = (r * NX + Math.max(0, i - 1)) * 8, rr = (r * NX + Math.min(NX - 1, i + 1)) * 8;
        var dn = (Math.max(0, r - 1) * NX + i) * 8, upi = (Math.min(ROWS - 1, r + 1) * NX + i) * 8;
        var ax = v[rr] - v[l], ay = v[rr + 1] - v[l + 1], az = v[rr + 2] - v[l + 2];
        var bx = v[upi] - v[dn], by = v[upi + 1] - v[dn + 1], bz = v[upi + 2] - v[dn + 2];
        var nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        v[o + 3] = nx / len;
        v[o + 4] = ny / len;
        v[o + 5] = nz / len;
      }
    for (i = 0; i < NX; i++) FRONT[i] = Math.max(0, at(i, 0)) * OVER[i];
  }

  // falling snow: some at the slab's depth (it lands on the bank), some nearer, out of focus, falling past
  function newFlake(top) {
    var near = Math.random() < 0.38;
    var z = near ? -60 - Math.random() * 520 : -24 + Math.random() * (SLAB + 24);
    return {
      x: Math.random() * W,
      y: top ? -10 - Math.random() * 30 : Math.random() * H,
      z: z,
      vy: 22 + Math.random() * 26,
      ph: Math.random() * 6.28,
      s: near ? 1.6 + Math.random() * 1.8 : 1.3 + Math.random() * 1.4,
      a: near ? 0.6 : 0.9,
    };
  }
  function stepFlakes(dt, t) {
    var n = phone ? 50 : 110;
    while (flakes.length < n) flakes.push(newFlake(flakesFilled));
    flakesFilled = true;
    for (var f = flakes.length - 1; f >= 0; f--) {
      var p = flakes[f];
      p.y += p.vy * dt;
      p.x += (wind * 0.9 + Math.sin(t * 0.8 + p.ph) * 10) * dt;
      if (p.x < -20) p.x += W + 40;
      if (p.x > W + 20) p.x -= W + 40;
      // landing on the bank
      if (on("snow") && p.z >= 0 && p.z <= SLAB && p.x >= 0 && p.x <= W) {
        var i = Math.round(p.x / DX), j = Math.min(NZ - 1, Math.round(p.z / DZ));
        if (p.y >= edge - at(i, j)) {
          deposit(p.x, p.z, 0.35, 5);
          flakes[f] = newFlake(true);
          continue;
        }
      }
      if (p.y > H + 10) flakes[f] = newFlake(true);
    }
    for (var b = bits.length - 1; b >= 0; b--) {
      var q = bits[b];
      q.life += dt;
      // the lump falls freely; the powder is caught by the air and drifts
      var drag = q.lump ? 0.4 : 3.2;
      q.vy += (q.lump ? 2200 : 520) * dt;
      q.vx += (wind - q.vx) * (1 - Math.exp(-drag * dt));
      q.vy *= Math.exp(-drag * dt * (q.lump ? 0.2 : 1));
      if (!q.lump) q.vy = Math.min(q.vy, 70);
      q.vz *= Math.exp(-drag * dt);
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      // a lump sheds powder as it falls, and is gone into it before long
      if (q.lump && bits.length < 300 && Math.random() < dt * 30)
        bits.push({ x: q.x, y: q.y, z: q.z, vx: q.vx * 0.3 + (Math.random() - 0.5) * 40, vy: q.vy * 0.15 - 20, vz: (Math.random() - 0.5) * 30, s: 0.8 + Math.random(), a: 0.6, lump: false, life: 0 });
      if (q.lump) q.s *= Math.exp(-dt * 0.9);
      q.a = q.lump ? 0.95 : Math.max(0, 0.75 - q.life * 0.45);
      if (q.y > H + 20 || q.a <= 0.01 || q.s < 0.6) bits.splice(b, 1);
    }
  }

  // (footer-cpu) the falling snow and the powder written straight into the buffer, in the same order
  function packFlakes(list, n) {
    for (var f = 0; f < list.length && n < 400; f++, n++) {
      var p = list[f], o = n * 6;
      flakeBuf[o] = p.x;
      flakeBuf[o + 1] = p.y;
      flakeBuf[o + 2] = p.z;
      flakeBuf[o + 3] = p.a * Math.max(0, Math.min(1, (p.y + 10) / (BAND * 0.7)));
      flakeBuf[o + 4] = p.s * (p.lump ? 1.4 : 1);
      flakeBuf[o + 5] = p.lump ? 1.1 : 1;
    }
    return n;
  }

  // ------------------------------------------------------------------ the trials' bakes (footer-bake, footer-glow)
  var bake = null;
  var GLOW_RES = 0.5; // the glow's bake, against the neon picture's own resolution
  function bakeInto(t, internal, format, w, h, pr, set) {
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bake.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    if (ok) {
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.SCISSOR_TEST);
      gl.useProgram(pr.p);
      set(pr.u);
      gl.bindVertexArray(vaos.quad);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return ok;
  }
  function bakeGlow() {
    if (!bake || !bake.glowP || !neonCanvas) return;
    var w = Math.max(2, Math.round(neonCanvas.width * 1.1 * GLOW_RES));
    var h = Math.max(2, Math.round(neonCanvas.height * 1.6 * GLOW_RES));
    bake.glowOn = bakeInto(bake.glow, gl.RGBA16F, gl.RGBA, w, h, bake.glowP, function (u) {
      gl.uniform4f(u.uNeonR, 0, 0, neonRect[2], neonRect[3]);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, tex.neon);
      gl.uniform1i(u.uNeon, 2);
    });
  }
  function bakeSlab() {
    if (!bake || !bake.slabP || !W || !footerH) return;
    var tw = albImg.naturalWidth, th = albImg.naturalHeight;
    var k = Math.max(W / tw, footerH / th);
    var cw = tw * k, ch = th * k;
    // (the slab's face and a little round it, for where the parallax looks past its edges)
    var M = 8, R = [-M, edge - M, W + 2 * M, footerH + 2 * M];
    var max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    var w = Math.min(max, Math.round(R[2] * dpr)), h = Math.min(max, Math.round(R[3] * dpr));
    bake.slabR = R;
    bake.slabOn = bakeInto(bake.slab, gl.RG16F, gl.RG, w, h, bake.slabP, function (u) {
      gl.uniform4f(u.uCover, (W - cw) / 2, edge, cw, ch);
      gl.uniform4f(u.uBakeR, R[0], R[1], R[2], R[3]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex.alb);
      gl.uniform1i(u.uAlb, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tex.rel);
      gl.uniform1i(u.uRel, 1);
    });
  }

  // ------------------------------------------------------------------ setup
  var albImg, relImg;
  var flakeBuf = null;
  function init() {
    if (started) return;
    started = true;
    phone = matchMedia("(pointer: coarse)").matches || innerWidth < 760;
    var suffix = phone ? "1200" : "1800";
    var neonSrc = base + "/media/brand/frequency-shift-wordmark-groove.svg";
    Promise.all([
      load(base + "/media/stone/stone-concrete-" + suffix + ".webp"),
      load(base + "/media/stone/stone-concrete-relief-1200.webp"),
      load(neonSrc).catch(function () {
        return null;
      }),
    ])
      .then(function (ims) {
        albImg = ims[0];
        relImg = ims[1];
        neonImg = ims[2];
        setup();
      })
      .catch(function () {});
  }

  function setup() {
    canvas = document.createElement("canvas");
    canvas.className = "stone-gl";
    canvas.setAttribute("aria-hidden", "true");
    gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: !T.aa,
      depth: true,
      powerPreference: T.power ? "low-power" : "high-performance",
    });
    if (!gl) return;
    // (footer-nowinter: out of winter the snow's programs are never used, so not built)
    var snowless = T.nowinter && !winter;
    try {
      progs = {
        slab: compile(VS_QUAD, FS_SLAB),
        snow: snowless ? null : compile(VS_SNOW, FS_SNOW),
        flake: snowless ? null : compile(VS_FLAKE, FS_FLAKE),
        fog: compile(VS_QUAD, FS_FOG),
      };
    } catch (e) {
      if (window.console) console.warn("stone footer:", e.message);
      return;
    }
    tex = { alb: texture(albImg, true), rel: texture(relImg, false), neon: texture(new ImageData(1, 1), true), front: gl.createTexture() };
    gl.bindTexture(gl.TEXTURE_2D, tex.front);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 1, 1, 0, gl.RED, gl.FLOAT, new Float32Array([0]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, tex.rel);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    bufs = { quad: gl.createBuffer(), snow: gl.createBuffer(), snowIdx: gl.createBuffer(), flake: gl.createBuffer() };
    vaos = { quad: gl.createVertexArray(), snow: gl.createVertexArray(), flake: gl.createVertexArray() };
    gl.bindVertexArray(vaos.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufs.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(vaos.snow);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufs.snow);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs.snowIdx);
    gl.bindVertexArray(vaos.flake);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufs.flake);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    gl.bindVertexArray(null);
    flakeBuf = new Float32Array(400 * 6);
    if ((T.bake || T.glow) && gl.getExtension("EXT_color_buffer_float")) {
      try {
        bake = { fbo: gl.createFramebuffer() };
        if (T.glow) {
          bake.glowP = compile(VS_BAKE, FS_BAKE_GLOW);
          bake.glow = gl.createTexture();
        }
        if (T.bake) {
          bake.slabP = compile(VS_BAKE, FS_BAKE_SLAB);
          bake.slab = gl.createTexture();
        }
      } catch (e) {
        bake = null;
        if (window.console) console.warn("stone footer bake:", e.message);
      }
    } else if ((T.bake || T.glow) && window.console) console.warn("stone footer: no float targets here, so footer-bake and footer-glow draw as before");

    footer.insertBefore(canvas, footer.firstChild);
    canvas.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      alive = false;
      footer.classList.remove("is-stone-lit");
    });
    alive = true;
    readRoom();
    watchIgnite();
    resize();
    new ResizeObserver(function () {
      resize();
      kick();
    }).observe(footer);
    var io = new IntersectionObserver(
      function (es) {
        visible = es[0].isIntersecting;
        if (visible) kick();
      },
      { rootMargin: "40px 0px" },
    );
    io.observe(canvas);
    if (fine || fixedLight)
      addEventListener(
        "pointermove",
        function (e) {
          if (e.pointerType === "touch") return;
          pointer = { x: e.clientX, y: e.clientY, at: performance.now() };
          kick();
        },
        { passive: true },
      );
    addEventListener("pointerleave", function () {
      pointer = null;
    });
    document.addEventListener("mouseleave", function () {
      pointer = null;
    });
    if (T.fps30)
      addEventListener(
        "scroll",
        function () {
          scrolledAt = performance.now();
        },
        { passive: true },
      );
    kick();
  }

  function resize() {
    if (!alive) return;
    var fr = footer.getBoundingClientRect();
    footerH = fr.height;
    BAND = Math.round(Math.min(phone ? 150 : 260, innerHeight * 0.32));
    footer.style.setProperty("--stone-band", BAND + "px");
    W = fr.width;
    H = footerH + BAND;
    edge = BAND;
    dpr = Math.min(window.devicePixelRatio || 1, phone ? (T.dpr1 ? 1 : T.dpr ? 1.25 : 1.5) : 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    if (winter) seedSnow(W);
    drawNeon();
    if (T.bake) bakeSlab();
  }

  // ------------------------------------------------------------------ the frame
  var pointer = null;
  var light = null; // the torch, eased toward the pointer
  var lightK = 0;
  var laser = { t: -1, next: 0, x: 0, a: 0, dur: 1.8, c: PINK };
  var last = 0;
  var drawnOnce = false;
  var roomReadAt = 0;
  // (the trials' state: footer-fps60/30's last frame and what counts as touched; footer-cpu's arrays kept from frame
  // to frame; the timing hook's frame count)
  var drawnAt = 0, scrolledAt = 0, measuring = false, draws = 0, frontW = 0;
  var ZERO1 = new Float32Array([0]), LAMP_P = new Float32Array(16), LAMP_C = new Float32Array(16), ROOM_C = [0, 0, 0], FC = [0, 0, 0];
  var MASKS = [["base", 1], ["neon", 2], ["room", 4], ["lamps", 8], ["cursor", 16], ["laser", 32], ["frost", 64]];
  function kick() {
    if (!raf && alive) raf = requestAnimationFrame(frame);
  }
  // (footer-fps30) nothing being touched: no laser crossing, no lump or powder in the air, the neon not striking, the
  // page not scrolling, the bank not ploughed, and the cursor's light not moving, coming or going near the slab (a
  // cursor resting still over it lights a still picture)
  function calm(now) {
    if (laser.t >= 0 || bits.length || (igniteAt >= 0 && neonLevel < 1) || snowBusyUntil > now || now - scrolledAt < 400) return false;
    var near = light && lightK > 0.01 && light[0] > -240 && light[0] < W + 240 && light[1] > -240 && light[1] < H + 240;
    if (near && ((pointer && now - pointer.at < 600) || lightK < 0.99)) return false;
    return true;
  }

  function frame(now) {
    raf = 0;
    if (!alive || !visible) return;
    if (!root.classList.contains("has-room")) {
      footer.classList.remove("is-stone-lit");
      setTimeout(kick, 500);
      return;
    }
    if ((T.fps60 || T.fps30) && !measuring) {
      // (footer-fps60 / footer-fps30: a frame only once its turn has come; a little early is near enough)
      var gap = T.fps30 && calm(now) ? 1000 / 30 : T.fps60 ? 1000 / 60 : 0;
      if (gap && drawnAt && now - drawnAt < gap - 4) {
        kick();
        return;
      }
      drawnAt = now;
    }
    var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    var t = stillT !== null ? stillT : now / 1000;
    if (stillT !== null) dt = 0;
    var cr = canvas.getBoundingClientRect();
    var vw = innerWidth, vh = innerHeight;
    // the visitor's eye: before the middle of the screen, at about the distance a screen is seen from
    var D = Math.max(vw, vh) * 1.1;
    var eye = [vw / 2 - cr.left, vh / 2 - cr.top, D];

    // the torch: the pointer's light eased toward it, rising when it is over the slab
    var target = null;
    if (fixedLight) target = [fixedLight[0], fixedLight[1] + BAND];
    else if (pointer && fine && now - pointer.at < 6000) target = [pointer.x - cr.left, pointer.y - cr.top];
    if (target) {
      if (!light) light = target.slice();
      var ease = 1 - Math.exp(-dt * 18);
      if (stillT !== null) ease = 1;
      var pvx = (target[0] - light[0]) / Math.max(dt, 1e-3), pvy = (target[1] - light[1]) / Math.max(dt, 1e-3);
      light[0] += (target[0] - light[0]) * ease;
      light[1] += (target[1] - light[1]) * ease;
      lightK += (1 - lightK) * (1 - Math.exp(-dt * 6));
      if (winter && on("snow") && dt > 0 && !fixedLight) plough(light[0], light[1], pvx * ease, pvy * ease, dt);
    } else lightK += (0 - lightK) * (1 - Math.exp(-dt * 2.6));
    if (stillT !== null) lightK = target ? 1 : 0;

    // the room's colours change from page to page
    if (now - roomReadAt > 500) {
      roomReadAt = now;
      readRoom();
    }
    neonLevel = neonNow(now);

    // the laser: every so often, a sweep across the slab
    if (on("laser")) {
      if (laser.next === 0) laser.next = t + (laserParam ? 0.4 : 6 + Math.random() * 10);
      if (laser.t < 0 && t >= laser.next) {
        laser.t = t;
        laser.dir = Math.random() < 0.5 ? 1 : -1;
        laser.x0 = laser.dir > 0 ? -0.1 * W : 1.1 * W;
        laser.a0 = (Math.random() - 0.5) * 0.5 + (laser.dir > 0 ? 0.35 : -0.35) + Math.PI / 2;
        laser.c = Math.random() < 0.6 ? PINK : CYAN;
        laser.dur = 1.6 + Math.random() * 0.8;
      }
    }
    var lasOn = 0, lasX = 0, lasA = 0;
    if (laser.t >= 0) {
      var u = (t - laser.t) / laser.dur;
      if (laserParam === "hold") u = 0.5;
      if (u >= 1) {
        laser.t = -1;
        laser.next = t + 9 + Math.random() * 13;
      } else {
        var e2 = u * u * (3 - 2 * u);
        lasX = laser.x0 + laser.dir * 1.2 * W * e2;
        lasA = laser.a0 - laser.dir * 0.4 * e2;
        lasOn = Math.sin(Math.PI * Math.min(1, u * 1.15)) * (u < 0.08 ? u / 0.08 : 1);
        lasOn = Math.max(0, Math.min(1, lasOn * 1.4));
      }
    }

    var snowStepped = false;
    if (winter) {
      if (dt > 0) {
        if (on("snow")) {
          if (T.snowHz) {
            // (footer-snow-hz: the bank settles 20 times a second, every frame while it is ploughed or a lump breaks)
            snowAcc += dt;
            if (snowBusyUntil > now || snowAcc >= 0.05) {
              stepSnow(Math.min(snowAcc, 0.1));
              snowAcc = 0;
              snowStepped = true;
            }
          } else stepSnow(dt);
        }
        stepFlakes(dt, t);
      }
    }
    // (footer-cpu: the sign's place against the canvas is kept from the last resize)
    if (neonCanvas && !T.cpu) {
      // the sign moves with the footer; keep its light where it is
      var g = groove && groove.getBoundingClientRect();
      if (g) neonRect = [g.left - cr.left - neonPad, g.top - cr.top - neonPad, neonRect[2], neonRect[3]];
    }

    // ---------------------------------------- draw
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var mask = 0;
    var lampP, lampC, roomC;
    if (T.cpu) {
      for (var mi = 0; mi < MASKS.length; mi++) if (on(MASKS[mi][0])) mask |= MASKS[mi][1];
    } else
      [["base", 1], ["neon", 2], ["room", 4], ["lamps", 8], ["cursor", 16], ["laser", 32], ["frost", 64]].forEach(function (s) {
        if (on(s[0])) mask |= s[1];
      });
    if (!only || on("base")) mask |= 1;
    mask |= 1024; // self-shadowing in the relief
    if (T.cpu) {
      lampP = LAMP_P;
      lampC = LAMP_C;
      for (var li = 0; li < 4; li++) {
        var lm = LAMPS[li];
        var lbx = 0.025 * Math.sin(t * 0.07 + li * 2.1), lby = 0.02 * Math.sin(t * 0.05 + li * 1.3);
        lampP[li * 4] = (lm.x + lbx) * vw - cr.left;
        lampP[li * 4 + 1] = (lm.y + lby) * vh - cr.top;
        lampP[li * 4 + 2] = 160;
        lampP[li * 4 + 3] = lm.reach * vh;
        lampC[li * 4] = lm.c[0];
        lampC[li * 4 + 1] = lm.c[1];
        lampC[li * 4 + 2] = lm.c[2];
        lampC[li * 4 + 3] = LAMP_LEVEL * lm.i * (0.92 + 0.08 * Math.sin(t * 0.11 + li)) * 0.62;
      }
      roomC = ROOM_C;
      for (var rj = 0; rj < 3; rj++) roomC[rj] = roomPink[rj] * 0.8 + (roomCyan[rj] - roomPink[rj]) * 0.12 * (1 - roomShare) + 0.06;
    } else {
      lampP = new Float32Array(16);
      lampC = new Float32Array(16);
      LAMPS.forEach(function (l, i) {
        var bx = 0.025 * Math.sin(t * 0.07 + i * 2.1), by = 0.02 * Math.sin(t * 0.05 + i * 1.3);
        var x = (l.x + bx) * vw - cr.left, y = (l.y + by) * vh - cr.top;
        lampP.set([x, y, 160, l.reach * vh], i * 4);
        var k = LAMP_LEVEL * l.i * (0.92 + 0.08 * Math.sin(t * 0.11 + i)) * 0.62;
        lampC.set([l.c[0], l.c[1], l.c[2], k], i * 4);
      });
      roomC = [0, 1, 2].map(function (j) {
        return roomPink[j] * 0.8 + (roomCyan[j] - roomPink[j]) * 0.12 * (1 - roomShare) + 0.06;
      });
    }
    var roomK = 0.55;
    // how far the slab's top edge is from the light of the room above: on screen near the top, the room's own light
    var cursorZ = 70;

    function common(pr) {
      var u = pr.u;
      gl.useProgram(pr.p);
      if (u.uSize) gl.uniform2f(u.uSize, W, H);
      if (u.uEdge) gl.uniform1f(u.uEdge, edge);
      if (u.uEye) gl.uniform3f(u.uEye, eye[0], eye[1], eye[2]);
      if (u.uT) gl.uniform1f(u.uT, t);
      if (u.uOn) gl.uniform1i(u.uOn, mask);
      if (u.uLampP) gl.uniform4fv(u.uLampP, lampP);
      if (u.uLampC) gl.uniform4fv(u.uLampC, lampC);
      if (u.uRoomC) gl.uniform3fv(u.uRoomC, roomC);
      if (u.uRoomK) gl.uniform1f(u.uRoomK, roomK);
      if (u.uCur) gl.uniform4f(u.uCur, light ? light[0] : -999, light ? light[1] : -999, cursorZ, lightK * 1.25);
      if (u.uCurC) gl.uniform3fv(u.uCurC, CURSOR);
      if (u.uLas) gl.uniform4f(u.uLas, lasX, lasA, 1.3, lasOn * 2.2);
      if (u.uLas2) gl.uniform4f(u.uLas2, 2.6, 0, 0, 0);
      if (u.uLasC) gl.uniform3fv(u.uLasC, laser.c);
      if (u.uNeonR) gl.uniform4f(u.uNeonR, neonRect[0], neonRect[1], neonRect[2], neonRect[3]);
      if (u.uNeonK) gl.uniform1f(u.uNeonK, neonLevel * (neonImg ? 1 : 0));
      if (u.uNeonC) gl.uniform3fv(u.uNeonC, NEON);
      if (u.uNeon) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, tex.neon);
        gl.uniform1i(u.uNeon, 2);
      }
      if (u.uDpr) gl.uniform1f(u.uDpr, dpr);
      if (T.glow) {
        if (u.uGlowB) {
          gl.activeTexture(gl.TEXTURE4);
          gl.bindTexture(gl.TEXTURE_2D, bake && bake.glow);
          gl.uniform1i(u.uGlowB, 4);
        }
        if (u.uGlowOn) gl.uniform1f(u.uGlowOn, bake && bake.glowOn ? 1 : 0);
      }
    }

    var fc;
    if (T.cpu) {
      fc = FC;
      for (var fj = 0; fj < 3; fj++) fc[fj] = roomC[fj] * 0.55 + 0.02;
    } else
      fc = roomC.map(function (c) {
        return c * 0.55 + 0.02;
      });
    // the bank first, so the stone under it knows where it stands
    var hasBank = winter && on("snow") && SH;
    // (footer-snow-hz: rebuilt and sent only when the bank has moved on)
    var rebuild = hasBank && (!T.snowHz || snowStepped || snowDirty);
    if (rebuild) {
      if (T.cpu) buildSnowMeshLut();
      else buildSnowMesh();
      snowDirty = false;
    }
    gl.bindTexture(gl.TEXTURE_2D, tex.front);
    if (T.cpu) {
      // (footer-cpu: the texture is made once for its width, then refilled)
      var fw = hasBank ? NX : 1;
      if (frontW !== fw) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, fw, 1, 0, gl.RED, gl.FLOAT, hasBank ? FRONT : ZERO1);
        frontW = fw;
      } else if (rebuild) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, 1, gl.RED, gl.FLOAT, FRONT);
    } else if (hasBank) {
      if (rebuild) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, NX, 1, 0, gl.RED, gl.FLOAT, FRONT);
    } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 1, 1, 0, gl.RED, gl.FLOAT, new Float32Array([0]));

    // the slab
    var s = progs.slab, su = s.u;
    common(s);
    var tw = albImg.naturalWidth, th = albImg.naturalHeight;
    var k = Math.max(W / tw, footerH / th);
    var cw = tw * k, ch = th * k;
    // laid as the photograph was: across the width, from the top
    gl.uniform4f(su.uCover, (W - cw) / 2, edge, cw, ch);
    gl.uniform1f(su.uDepth, DEPTH);
    gl.uniform1f(su.uPar, parOn ? 2.2 : 0);
    gl.uniform1f(su.uSlab, SLAB);
    gl.uniform1f(su.uBevel, BEVEL);
    gl.uniform1f(su.uFrost, winter && on("frost") ? 1 : 0);
    gl.uniform1f(su.uDebug, DEBUG);
    gl.uniform1f(su.uFoot, footerH);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex.alb);
    gl.uniform1i(su.uAlb, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tex.rel);
    gl.uniform1i(su.uRel, 1);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, tex.front);
    gl.uniform1i(su.uSnowF, 3);
    if (T.bake) {
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, bake && bake.slab);
      gl.uniform1i(su.uBake, 5);
      gl.uniform1f(su.uBakeOn, bake && bake.slabOn ? 1 : 0);
      if (bake && bake.slabR) gl.uniform4f(su.uBakeR, bake.slabR[0], bake.slabR[1], bake.slabR[2], bake.slabR[3]);
    }
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(vaos.quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // the snow bank
    if (hasBank) {
      common(progs.snow);
      gl.uniform3fv(progs.snow.u.uFogC, fc);
      gl.uniform1f(progs.snow.u.uDebug, DEBUG);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.bindVertexArray(vaos.snow);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufs.snow);
      if (T.cpu) {
        // (footer-cpu: the buffer made once for its size, then refilled)
        if (bufs.snowLen !== snowVerts.length) {
          gl.bufferData(gl.ARRAY_BUFFER, snowVerts, gl.DYNAMIC_DRAW);
          bufs.snowLen = snowVerts.length;
        } else if (rebuild) gl.bufferSubData(gl.ARRAY_BUFFER, 0, snowVerts);
      } else if (rebuild) gl.bufferData(gl.ARRAY_BUFFER, snowVerts, gl.DYNAMIC_DRAW);
      if (!bufs.snowIdxSet || bufs.snowIdxSet !== snowIdx) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs.snowIdx);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, snowIdx, gl.STATIC_DRAW);
        bufs.snowIdxSet = snowIdx;
      }
      gl.drawElements(gl.TRIANGLES, snowCount, T.cpu && snowIdx instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, 0);
      gl.disable(gl.DEPTH_TEST);
    }

    // the falling snow and the powder
    if (winter && on("flakes")) {
      var n = 0;
      if (T.cpu) n = packFlakes(bits, packFlakes(flakes, 0));
      else {
        var all = flakes.concat(bits);
        for (var f = 0; f < all.length && n < 400; f++, n++) {
          var p = all[f];
          flakeBuf.set([p.x, p.y, p.z, p.a * Math.max(0, Math.min(1, (p.y + 10) / (BAND * 0.7))), p.s * (p.lump ? 1.4 : 1), p.lump ? 1.1 : 1], n * 6);
        }
      }
      common(progs.flake);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(vaos.flake);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufs.flake);
      if (T.cpu) {
        if (!bufs.flakeMade) {
          gl.bufferData(gl.ARRAY_BUFFER, flakeBuf.byteLength, gl.DYNAMIC_DRAW);
          bufs.flakeMade = true;
        }
        if (n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, flakeBuf, 0, n * 6);
      } else gl.bufferData(gl.ARRAY_BUFFER, flakeBuf.subarray(0, n * 6), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.POINTS, 0, n);
    }

    // the haze over the edge
    if (on("fog")) {
      common(progs.fog);
      gl.uniform3fv(progs.fog.u.uFogC, fc);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(vaos.quad);
      if (T.fog) {
        // (footer-fog: only the rows the haze reaches; 165 px under the edge it is under a two-thousandth)
        var fogBottom = Math.min(H, edge + 165);
        var gy = Math.max(0, Math.floor(((H - fogBottom) * canvas.height) / H));
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, gy, canvas.width, canvas.height - gy);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (T.fog) gl.disable(gl.SCISSOR_TEST);
    }
    gl.bindVertexArray(null);
    if (TIMING) draws++;

    if (!drawnOnce) {
      drawnOnce = true;
      footer.classList.add("is-stone-lit");
    }
    // keep going while something is moving: falling snow, the torch easing, a laser, the neon striking
    if (stillT === null) kick();
  }

  // start once the footer is near
  // (footer-late: not while the home page is opening, but once it has; and nearer the footer)
  function start() {
    if (root.classList.contains("is-launching")) {
      var mo = new MutationObserver(function () {
        if (root.classList.contains("is-launching")) return;
        mo.disconnect();
        init();
      });
      mo.observe(root, { attributes: true, attributeFilter: ["class"] });
      return;
    }
    init();
  }
  var near = new IntersectionObserver(
    function (es) {
      if (!es[0].isIntersecting) return;
      near.disconnect();
      if (T.late) start();
      else init();
    },
    { rootMargin: T.late ? "350px 0px" : "100% 0px" },
  );
  near.observe(footer);
  window.__stone = {
    snow: function () {
      return SH;
    },
    lump: function (i) {
      breakLump(i || Math.round(NX / 2), SNOW_EQ);
    },
  };

  // ?stone-debug=time: for measuring (see the top of this part)
  if (TIMING) {
    var quiet = function () {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    window.__stoneFooter = {
      // one frame drawn now, whether or not its turn has come
      draw: function () {
        if (!alive) return false;
        var v = visible;
        visible = measuring = true;
        frame(performance.now());
        quiet();
        visible = v;
        measuring = false;
        kick();
        return true;
      },
      // n frames back to back, each waited for (a 1-pixel read), in ms per frame; part "slab": the slab alone
      measure: function (n, part) {
        if (!alive) return "not started: scroll to the footer first";
        n = n || 60;
        var keepOnly = only, v = visible, px = new Uint8Array(4);
        if (part === "slab") only = ["base", "neon", "room", "lamps", "cursor", "laser", "frost"];
        visible = measuring = true;
        var t1 = performance.now(), t0 = performance.now();
        for (var i = 0; i < n; i++) {
          frame(t1 + i * (1000 / 60));
          quiet();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        }
        var ms = (performance.now() - t0) / n;
        only = keepOnly;
        visible = v;
        measuring = false;
        last = 0;
        kick();
        return Math.round(ms * 1000) / 1000;
      },
      // n steps of the snow at 60 a second, each with its bank rebuilt, in ms per step
      snowCpu: function (n) {
        if (!SH) return "no snow here (not winter, or not started)";
        n = n || 60;
        var t0 = performance.now();
        for (var i = 0; i < n; i++) {
          stepSnow(1 / 60);
          if (T.cpu) buildSnowMeshLut();
          else buildSnowMesh();
        }
        snowDirty = true;
        return Math.round(((performance.now() - t0) / n) * 1000) / 1000;
      },
      // (for stills) the snow and its fall run on for a while, in fixed steps
      warm: function (sec) {
        if (!alive || !winter) return false;
        for (var i = 0; i < Math.round((sec || 3) * 60); i++) {
          if (on("snow")) stepSnow(1 / 60);
          stepFlakes(1 / 60, 5 + i / 60);
        }
        snowDirty = true;
        return true;
      },
      // the canvas as drawn, raw (rgba, bottom row first), for comparing two versions exactly
      snapshot: function () {
        if (!alive) return null;
        var v = visible;
        visible = measuring = true;
        frame(performance.now());
        quiet();
        visible = v;
        measuring = false;
        var w = canvas.width, h = canvas.height, buf = new Uint8Array(w * h * 4), s = "";
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        for (var i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        kick();
        return { w: w, h: h, data: btoa(s) };
      },
      // what footer-fps30 is waiting on
      state: function () {
        var now = performance.now();
        return { bits: bits.length, laser: laser.t >= 0, neon: neonLevel, busy: snowBusyUntil > now, scrolled: now - scrolledAt < 400, light: light && [Math.round(light[0]), Math.round(light[1])], lightK: lightK, calm: calm(now) };
      },
      // frames actually drawn per second over the next ms milliseconds
      rate: function (ms) {
        var d0 = draws;
        ms = ms || 2000;
        return new Promise(function (res) {
          setTimeout(function () {
            res(Math.round(((draws - d0) * 1000) / ms));
          }, ms);
        });
      },
    };
  }
})();
