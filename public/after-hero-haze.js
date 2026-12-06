// The background below the hero: pink smoke (the BALLA site's smoke, in Frequency pink) with a few laser beams
// that strike on as each section of the page comes into view, then settle low.
//
// The laser room keeps the top of every page. As the visitor scrolls past the first screen, this layer fades up over
// the room (it sits just above it, under the page), so below the hero the room's full show gives way to haze and
// the odd beam. At the top of the page it is fully clear and draws nothing.
//
// - One rig at a time: the section filling most of the screen. A rig that takes over stutters on like a neon tube,
//   sweeps once through the smoke, then idles low. Beams glow only where they pass through smoke.
// - Light on resources: the smoke is drawn at a fraction of the screen's resolution, 30 times a second; the beams
//   and snow at the screen's own sharpness, up to 60; nothing while it is clear or the tab is hidden.
// - Winter: snow in the smoke, ice-blue beams (see `winter` below).
// - Reduced motion: still smoke, still snow and still, low beams. No WebGL2: nothing (the room alone, as before).
//
// Plain script, so the static site (which ships no React) and the development server share it.
(function () {
  "use strict";
  if (window.frequencyShiftHaze) return;
  window.frequencyShiftHaze = true;

  var canvas = document.createElement("canvas");
  canvas.className = "after-hero-haze";
  canvas.setAttribute("aria-hidden", "true");
  var gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return;
  document.body.appendChild(canvas);

  // Two passes. The smoke is soft, so it is drawn small (a fraction of the screen) into a texture of its own, and
  // only 30 times a second. The beams and the snow are hairlines and points, so they are drawn at the screen's own
  // sharpness, every frame, over that texture (stretched smoothly to the full size); the smoke's density rides in
  // the texture's alpha, so a beam still only glows where it passes through smoke.
  var MAX = 4;
  var NOISE =
    "float rnd(vec2 p){p=fract(p*vec2(12.9898,78.233));p+=dot(p,p+34.56);return fract(p.x*p.y);}" +
    "float noise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1,0)),u.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),u.x),u.y);}";
  var SMOKE =
    "#version 300 es\nprecision highp float;out vec4 O;uniform float time;uniform vec2 R;" +
    NOISE +
    "float fbm(vec2 p){float t=.0,a=1.;for(int i=0;i<5;i++){t+=a*noise(p);p*=mat2(1,-1.2,.2,1.2)*2.;a*=.5;}return t;}" +
    "void main(){vec2 FC=gl_FragCoord.xy;float T=time+660.;" +
    "vec2 uv=(FC-.5*R)/R.y;uv.x+=.25;uv*=vec2(2,1);" +
    "float n=fbm(uv*.28-vec2(T*.01,0));n=noise(uv*3.+n*2.);" +
    "vec3 c=vec3(1);c.r-=fbm(uv+vec2(0,T*.015)+n);c.g-=fbm(uv*1.003+vec2(0,T*.015)+n+.003);c.b-=fbm(uv*1.006+vec2(0,T*.015)+n+.006);" +
    "c=clamp(c,0.,1.);float d=dot(c,vec3(.21,.71,.07));" +
    "vec3 pink=vec3(1.,.12,.56),violet=vec3(.55,.18,.75),paper=vec3(.008,.008,.02);" +
    "vec3 col=paper+mix(violet*.5,pink,smoothstep(.15,.75,d))*pow(d,1.5)*.75*min(time*.25+.4,1.);" +
    "O=vec4(col,d);}";
  var SHARP =
    "#version 300 es\nprecision highp float;out vec4 O;" +
    "uniform sampler2D S;uniform float time;uniform vec2 R;uniform float uSnow;uniform vec4 uA[" + MAX + "];uniform vec4 uB[" + MAX + "];" +
    NOISE +
    // snow: real six-armed flakes (an arm with two pairs of side branches and a small hexagon at the heart, the
    // branches different on every flake), drawn as rounded ice: lit from the top left, a hard white highlight, and a
    // pink-to-cyan sheen at the edges. Each one spins slowly and tumbles (squashing as it turns edge-on), so the light
    // catches and slides across it. A sparse grid of them falls and sways, one layer per depth; edges a pixel wide.
    "float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));}" +
    "float flake(vec2 q,float r){float l=length(q),a=atan(q.y,q.x);a=abs(mod(a+.5236,1.0472)-.5236);q=l*vec2(cos(a),sin(a));" +
    "float b1=.32+.16*r,b2=.6+.14*fract(r*7.3);vec2 dr=vec2(.5,.866);" +
    "float d=seg(q,vec2(0),vec2(1,0));" +
    "d=min(d,seg(q,vec2(b1,0),vec2(b1,0)+dr*(.4-.12*r)));" +
    "d=min(d,seg(q,vec2(b2,0),vec2(b2,0)+dr*(.2+.08*fract(r*3.1))));" +
    "d=min(d,abs(dot(q,vec2(.866,.5))-.17));return d;}" +
    "vec4 snow(vec2 p,float t,float k,float v,float s,float n){p*=k;p.y+=t*v;p.x+=sin(p.y*.35+t*.4)*.35;" +
    "vec2 id=floor(p),f=fract(p)-.5;float r=rnd(id);if(r>n)return vec4(0);r/=n;" +
    "vec2 q=f-(vec2(rnd(id+7.1),rnd(id+3.7))-.5)*.35;" +
    "float tl=t*(.3+.45*rnd(id+1.3))+r*6.28,ct=cos(tl),st=sin(tl),sq=max(abs(ct),.2);" +
    "float sp=t*(.15+.25*r)*(fract(r*5.)>.5?1.:-1.)+r*9.;" +
    "q.y/=sq;q=mat2(cos(sp),-sin(sp),sin(sp),cos(sp))*q;" +
    "float sz=s*(.75+.25*r);q/=sz;if(length(q)>1.15)return vec4(0);" +
    "float e=k/(R.y*sz*sq);" +
    "float th=.075*(1.-.45*clamp(length(q),0.,1.));float d=flake(q,r);" +
    "float cov=1.-smoothstep(th-e,th+e,d);if(cov<.002)return vec4(0);" +
    "float h=sqrt(clamp(1.-d*d/(th*th),0.,1.));float x=.01;" +
    "vec2 g=vec2(flake(q+vec2(x,0),r)-flake(q-vec2(x,0),r),flake(q+vec2(0,x),r)-flake(q-vec2(0,x),r));g/=max(length(g),1e-5);" +
    "vec3 N=normalize(vec3(g*min(d/th,1.),h+.08));N=vec3(N.x,N.y*ct+N.z*st,-N.y*st+N.z*ct);" +
    "vec3 L=normalize(vec3(-.35,.55,.75));float dif=max(dot(N,L),0.);" +
    "float spec=pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),36.);float fr=pow(1.-abs(N.z),2.);" +
    "vec3 c=vec3(.7,.86,1.)*(.26+.8*dif)+spec*2.6+mix(vec3(1.,.35,.78),vec3(.35,.9,1.),.5+.5*N.x)*fr*.55;" +
    "return vec4(c,cov);}" +
    "void main(){vec2 FC=gl_FragCoord.xy;vec4 sm=texture(S,FC/R);vec3 col=sm.rgb;float d=sm.a;" +
    "vec2 p=FC/R.y;" +
    // far to near; the far ones paler, as if through more air
    "if(uSnow>0.){vec4 f=snow(p+7.3,time,22.,.26,.15,.28);col=mix(col,f.rgb*.6,f.a*.45);" +
    "f=snow(p+3.1,time,12.,.38,.24,.18);col=mix(col,f.rgb*.72,f.a*.7);" +
    "f=snow(p,time,6.5,.55,.3,.1);col=mix(col,f.rgb*.85,f.a*.85);}" +
    "for(int i=0;i<" + MAX + ";i++){float I=uB[i].w;if(I<.002)continue;" +
    "vec2 o=uA[i].xy*vec2(R.x/R.y,1.);vec2 dir=vec2(cos(uA[i].z),sin(uA[i].z));" +
    "vec2 q=p-o;float t=dot(q,dir);if(t<0.)continue;float perp=abs(q.x*dir.y-q.y*dir.x);" +
    "float w=uA[i].w*(1.+t*1.4);float glow=exp(-pow(perp/w,2.));" +
    // the core: a hairline about two screen pixels wide wherever it is, never thinner than a pixel can show
    "float cw=max(uA[i].w*.08,1.2/R.y);float core=exp(-pow(perp/cw,2.));" +
    "col+=uB[i].rgb*I*exp(-t*.45)*(glow*(.12+1.9*pow(d,1.3))*.55+core*.9);}" +
    "col=1.-exp(-col*1.6);O=vec4(col,1);}";
  var VERT = "#version 300 es\nin vec4 position;void main(){gl_Position=position;}";

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  function program(frag) {
    var pr = gl.createProgram();
    gl.attachShader(pr, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, shader(gl.FRAGMENT_SHADER, frag));
    gl.bindAttribLocation(pr, 0, "position");
    gl.linkProgram(pr);
    return gl.getProgramParameter(pr, gl.LINK_STATUS) ? pr : null;
  }
  var smokeProg = program(SMOKE);
  var sharpProg = program(SHARP);
  if (!smokeProg || !sharpProg) {
    canvas.remove();
    return;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 1, -1, -1, 1, 1, 1, -1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  var U = {
    smokeTime: gl.getUniformLocation(smokeProg, "time"),
    smokeR: gl.getUniformLocation(smokeProg, "R"),
    S: gl.getUniformLocation(sharpProg, "S"),
    time: gl.getUniformLocation(sharpProg, "time"),
    R: gl.getUniformLocation(sharpProg, "R"),
    snow: gl.getUniformLocation(sharpProg, "uSnow"),
    A: gl.getUniformLocation(sharpProg, "uA"),
    B: gl.getUniformLocation(sharpProg, "uB"),
  };

  // the smoke's own small texture, stretched with smoothing
  var tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  var fbo = gl.createFramebuffer();

  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var phone = matchMedia("(pointer: coarse)").matches || innerWidth < 760;
  var smokeScale = phone ? 0.4 : 0.5;
  // the sharp pass at the screen's own pixels, up to twice the page's (three times costs much and shows little)
  var sharpScale = Math.min(window.devicePixelRatio || 1, 2);
  var smokeW = 1;
  var smokeH = 1;
  var start = performance.now();
  function now() {
    return (performance.now() - start) / 1000;
  }
  function resize() {
    canvas.width = Math.max(1, Math.round(innerWidth * sharpScale));
    canvas.height = Math.max(1, Math.round(innerHeight * sharpScale));
    smokeW = Math.max(1, Math.round(innerWidth * smokeScale));
    smokeH = Math.max(1, Math.round(innerHeight * smokeScale));
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, smokeW, smokeH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    drawn = -1;
    smokeAt = -1;
  }
  addEventListener("resize", resize);

  // ---------- rigs: where each section's beams come from (screen edges; y from the top) ----------
  // In winter (<html data-winter>, from content/site.ts) snow falls through the smoke and the beams run ice blue and
  // white instead of pink and cyan; the smoke stays the site's pink.
  var winter = document.documentElement.hasAttribute("data-winter");
  var PINK = winter ? [0.5, 0.82, 1] : [1, 0.12, 0.56];
  var CYAN = winter ? [0.86, 0.95, 1] : [0.12, 0.78, 1];
  var SOFT = winter ? [0.7, 0.9, 1] : [1, 0.45, 0.8];
  var RIGS = [
    [{ x: -0.02, y: 0.08, a: -18, c: PINK }, { x: 1.02, y: 0.92, a: 168, c: PINK }],
    [{ x: 1.02, y: 0.05, a: -150, c: PINK }, { x: 1.02, y: 0.05, a: -165, c: CYAN }],
    [{ x: -0.02, y: 0.95, a: 25, c: CYAN }],
    [{ x: 0.5, y: 1.05, a: 70, c: PINK }, { x: 0.5, y: 1.05, a: 110, c: PINK }],
    [{ x: -0.02, y: 0.5, a: 8, c: SOFT }, { x: 1.02, y: 0.5, a: 172, c: SOFT }],
  ];
  var cues = [];
  var io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (e) {
        var cue = cues.find(function (c) { return c.el === e.target; });
        if (cue) cue.ratio = e.isIntersecting ? e.intersectionRect.height / innerHeight : 0;
      });
      pick();
    },
    { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] },
  );
  function pick() {
    var best = null;
    cues.forEach(function (c) {
      if (c.ratio > 0.2 && (!best || c.ratio > best.ratio)) best = c;
    });
    cues.forEach(function (c) {
      var on = c === best;
      if (on && !c.on) c.struck = now();
      c.on = on;
    });
    drawn = -1;
  }
  // The page's own sections (not the hero, not sections inside sections) and the footer. Looked for again when the
  // page changes, since moving between pages swaps the page in place.
  function scan() {
    var els = Array.prototype.filter.call(document.querySelectorAll("main section, .site-footer"), function (el) {
      return !el.classList.contains("home-hero") && !(el.parentElement && el.parentElement.closest("section"));
    });
    var same = els.length === cues.length && els.every(function (el, i) { return cues[i].el === el; });
    if (same) return;
    io.disconnect();
    cues = els.map(function (el, i) {
      var old = cues.find(function (c) { return c.el === el; });
      return old || { el: el, beams: RIGS[i % RIGS.length], ratio: 0, on: false, level: 0, struck: -99, phase: i * 1.7 };
    });
    cues.forEach(function (c) { io.observe(c.el); });
  }
  var scanTimer = 0;
  new MutationObserver(function () {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 120);
  }).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });

  // a neon stutter: on/off blips for the first ~0.7s after a strike
  var STUTTER = [[0, 1], [0.06, 0], [0.12, 0.8], [0.16, 0], [0.26, 1], [0.3, 0.2], [0.38, 1]];
  function strike(dt) {
    if (dt >= 0.7) return 1;
    var v = 0;
    STUTTER.forEach(function (s) { if (dt >= s[0]) v = s[1]; });
    return v;
  }

  var A = new Float32Array(MAX * 4);
  var B = new Float32Array(MAX * 4);
  var vel = 0;
  var spring = 0;
  var lastY = scrollY;
  var fade = 0.93;
  function beams(t) {
    A.fill(0);
    B.fill(0);
    var k = 0;
    cues.forEach(function (c) {
      var since = t - c.struck;
      var target = c.on ? (reduce ? 0.22 : strike(since) * (since < 3.2 ? 1 : 0.22 + 0.78 * Math.exp(-(since - 3.2) * 0.9))) : 0;
      // switching on jumps (the stutter is the strike); switching off fades
      c.level = c.on ? target : c.level * fade;
      var I = c.level * 0.95;
      if (I < 0.002) return;
      c.beams.forEach(function (b, j) {
        if (k >= MAX) return;
        var sweep = reduce ? 0 : since < 3.2 && c.on ? Math.sin(Math.min(since / 3.2, 1) * Math.PI) * 14 : Math.sin(t * 0.25 + c.phase + j) * 4;
        var ang = b.a + (j % 2 ? -sweep : sweep) + spring * 6;
        A.set([b.x, 1 - b.y, (ang * Math.PI) / 180, 0.018], k * 4);
        B.set([b.c[0], b.c[1], b.c[2], I], k * 4);
        k++;
      });
    });
  }

  // How much of the haze is up: clear for the first part of the first screen, all there a screen down
  function cover() {
    var v = (scrollY - innerHeight * 0.35) / (innerHeight * 0.6);
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  var raf = 0;
  var last = 0;
  var smokeAt = -1;
  var drawn = -1;
  var shown = -1;
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    var o = cover();
    if (o !== shown) {
      shown = o;
      canvas.style.opacity = o.toFixed(3);
      document.documentElement.classList.toggle("haze-full", o === 1);
    }
    if (o === 0) return;
    // up to 60 frames a second for the beams and snow; the smoke 30
    if (ts - last < 1000 / 62) return;
    var steps = last ? Math.min((ts - last) / (1000 / 30), 3) : 1;
    last = ts;
    var t = now();
    var dy = scrollY - lastY;
    lastY = scrollY;
    vel += (Math.max(-60, Math.min(60, dy)) / 60 - vel) * (1 - Math.pow(0.8, steps));
    spring += (vel - spring) * (1 - Math.pow(0.92, steps));
    fade = Math.pow(0.93, steps);
    if (reduce && drawn === 1) return;
    var time = reduce ? 14 : t;
    if (smokeAt < 0 || t - smokeAt >= 1 / 30) {
      smokeAt = t;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, smokeW, smokeH);
      gl.useProgram(smokeProg);
      gl.uniform1f(U.smokeTime, time);
      gl.uniform2f(U.smokeR, smokeW, smokeH);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    beams(t);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(sharpProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(U.S, 0);
    gl.uniform1f(U.time, time);
    gl.uniform2f(U.R, canvas.width, canvas.height);
    gl.uniform1f(U.snow, winter ? 1 : 0);
    gl.uniform4fv(U.A, A);
    gl.uniform4fv(U.B, B);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    drawn = 1;
  }
  function run() {
    cancelAnimationFrame(raf);
    if (!document.hidden) raf = requestAnimationFrame(frame);
  }
  document.addEventListener("visibilitychange", run);
  resize();
  scan();
  run();
})();
