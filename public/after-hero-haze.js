// The world below the hero: a room full of pink haze, lit by a few lamps off the edges of the screen and by the
// laser rigs that strike on as each section of the page comes into view, with snow falling through it in winter.
//
// The laser room keeps the top of every page. As the visitor scrolls past the first screen, the room does not fade
// away: its haze thickens and rises. A bank of smoke climbs up the screen from below, front first, its billowing top
// lit by the room's own lasers from above, the room's beams turning into shafts in it, until the room is swallowed
// and only the haze is left. Scrolling back up, it sinks again. (When it covers everything, `html.haze-full`: the
// room is hidden and stops drawing.)
//
// - The haze is moved by air, not slid across the screen: it is carried along by a field of moving air (large slow
//   heaves, smaller eddies riding on them, patches where it churns and stretches where it streams, the odd swirl, and
//   gusts and lulls of uneven strength crossing the screen front first), which stretches it into filaments and rolls
//   it into curls. It drifts with the scroll a little (it is deep behind the page) and the cursor stirs it.
// - It is lit as a place: lamps off the edges throw pink, violet and cyan light into it, soaked up by the haze in
//   between, so thin wisps glow and thick banks shade themselves; each laser lights the haze it crosses and the air
//   round its fixture. And it glows a little of its own.
// - Snow (winter only) is that same air carrying ice: thousands of small crystals at many depths, soft discs out of
//   focus near and far, each drawn along its path for a fortieth of a second so it reads as falling, white and ice
//   blue but for where a lamp or a beam really lights it; and a few big crystals, solid plates of frosted ice (see
//   ICE_F), tumbling as they fall.
// - Light on resources: the haze and its light are worked out small (a third of the screen's size), 30 times a
//   second; the beams, the snow and the ice at the screen's own sharpness, up to 60. Nothing is drawn while the room
//   is still clear of haze, or while the tab is hidden; and once the haze covers the screen the room stops drawing.
// - It is part of the room: without the room (reduced motion, no WebGL there) the page keeps its flat layout and
//   nothing is drawn. Reduced motion still has its own still frame here (haze and snow held, the bank following the
//   scroll alone), for a room that runs without motion. No WebGL2: nothing (the room alone, as before).
//
// Switches for judging one layer at a time (?haze=a,b,...): nosnow (no small snow), noice (no big crystals), nobeams,
// nolamps, noglow (no glow of its own), noair (no thin air between the banks), nosmoke (light and snow without the
// haze), nofront (no rising bank: all haze), front=0.5 (hold the bank half way up), still or t=20 (stop the clock),
// winter=0 or winter=1, density (the haze's banks as raw colour: near red, far green, bank blue), icelook (the big
// crystals held in a row across the middle), trails (a long exposure of the snow: nothing is cleared), 8bit (the
// fallback for devices that cannot draw 16-bit), force (draw without the room), debug (a readout, and
// window.__haze.measure(n) / parts() / warmup() / peek() to time it and see what it draws), noclock (no light from the
// countdown's numbers), clock=2 (twice their light), nopocket (the haze as lit round the countdown as anywhere), clockmask (the picture of their light laid over the page, to check
// it sits on them).
//
// Trials of lighter ways to draw it, being judged side by side before any is kept (?try=name,name or ?try=all; off,
// everything here is exactly as it was):
//  - haze-calm: at the top of a page other than home in winter only the snow shows, so there the haze, its light on
//    the screen and the big crystals (none on those pages) are not worked out, only the flakes drawn are moved, and
//    the lamps' light on the snow (which hardly changes there) is worked out five times a second instead of thirty.
//  - haze-seed: the start no longer works out three seconds of haze and five of snow in a single frame, the frame the
//    room may be timing itself in (and taking the haze's work for its own): the snow's start is a tenth of the work,
//    and the haze's is done when it is first needed, once the room is past its start.
//  - haze-idle: no frames asked for while nothing can change (the home page's top, with no haze up; a still frame
//    once it is drawn); the scroll, the window's size and the room's classes wake it.
//  - haze-snap: the room is hidden (and stops drawing) once the haze is 98.5% up, not only at 100%: the bank covers
//    the whole screen well before the end of its rise.
//  - haze-travel: while the camera travels between pages, the haze is drawn 30 times a second instead of 60.
//  - haze-ice: the big crystals' facets take their slope from the neighbouring pixels on the screen instead of two
//    more looks at the crystal, and nothing is worked out in the empty corners round each one.
//  - haze-sim: once the haze covers the screen its billowing top (out of sight above it) is not worked out, and its
//    slow pull back to its resting shape is made every third step, three steps' worth at once.
//  - haze-air: the near bank is carried along the air in one step instead of two (a third less air to work out).
//  - haze-footer: nothing of the haze is drawn behind the footer's concrete, which hides it.
//  - haze-exact: the same picture for less arithmetic: the beams' directions worked out once a frame instead of at
//    every pixel, their loops ended at the first unlit one, no beam lines looked for where there is no haze, each
//    crystal's turn and each flake's shape worked out once instead of at every pixel, no light kept for snow out of
//    winter, and no pass drawn for big crystals where there are none.
//
// Plain script, so the static site (which ships no React) and the development server share it.
(function () {
  "use strict";
  if (window.frequencyShiftHaze) return;
  window.frequencyShiftHaze = true;

  // ---------- switches: ?haze=nosnow,noice,front=0.5,... ----------
  var SW = {};
  (new URLSearchParams(location.search).get("haze") || "").split(",").forEach(function (s) {
    var kv = s.split("=");
    if (kv[0]) SW[kv[0]] = kv.length > 1 ? +kv[1] : true;
  });
  // (the trials listed at the top)
  var TRY = (new URLSearchParams(location.search).get("try") || "").split(",");
  // trials on by default (see components/laser-room/try.ts: ?try=none for the way it was, ?try=-name drops one)
  var ON = "haze-calm,haze-seed,haze-idle,haze-snap,haze-footer,haze-exact".split(",");
  function tried(n) {
    if (TRY.indexOf(n) >= 0 || TRY.indexOf("all") >= 0) return true;
    return ON.indexOf(n) >= 0 && TRY.indexOf("none") < 0 && TRY.indexOf("-" + n) < 0;
  }
  var T_CALM = tried("haze-calm"), T_SEED = tried("haze-seed"), T_IDLE = tried("haze-idle"), T_SNAP = tried("haze-snap");
  var T_TRAVEL = tried("haze-travel"), T_ICE = tried("haze-ice"), T_SIM = tried("haze-sim"), T_AIR = tried("haze-air");
  var T_FOOTER = tried("haze-footer"), T_EXACT = tried("haze-exact");
  var root = document.documentElement;

  // With reduced motion the room never runs (public/laser-hero.js leaves html.has-room off), and the haze is drawn only
  // with the room: so it is not set up at all, rather than kept running with nothing to draw (?haze=force still draws)
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce && !SW.force) return;

  var canvas = document.createElement("canvas");
  canvas.className = "after-hero-haze";
  canvas.setAttribute("aria-hidden", "true");
  // (?haze=trails: a long exposure of the snow, for judging the air it moves in: nothing is cleared)
  var gl = canvas.getContext("webgl2", { antialias: false, alpha: true, premultipliedAlpha: true, depth: false, stencil: false, preserveDrawingBuffer: !!SW.trails, powerPreference: "low-power" });
  if (!gl) return;
  document.body.appendChild(canvas);

  var phone = matchMedia("(pointer: coarse)").matches || innerWidth < 760;
  var winter = SW.winter !== undefined ? !!SW.winter : document.documentElement.hasAttribute("data-winter");
  // the haze is kept at 16 bits where the device can draw into that, else at 8 with a little noise against banding
  var half = !SW["8bit"] && !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));

  // ================================================================== shaders
  // Units: one unit is the screen's height ("su"); x runs 0 to the screen's width/height, y 0 at the bottom to 1.
  var HEAD = "#version 300 es\nprecision highp float;\n";
  // Simplex noise whose gradients turn with `al` (Gustavson and McEwan's psrdnoise, without periods), with its
  // gradient: the gradient turned a quarter is the flow of a field that neither piles air up nor thins it out.
  var NOISE =
    "float rnd(vec2 p){p=fract(p*vec2(12.9898,78.233));p+=dot(p,p+34.56);return fract(p.x*p.y);}\n" +
    "float psrd(vec2 x,float al,out vec2 g){vec2 uv=vec2(x.x+x.y*.5,x.y),i0=floor(uv),f0=fract(uv);float c=step(f0.y,f0.x);" +
    "vec2 o1=vec2(c,1.-c),i1=i0+o1,i2=i0+1.;" +
    "vec2 v0=vec2(i0.x-i0.y*.5,i0.y),v1=vec2(v0.x+o1.x-o1.y*.5,v0.y+o1.y),v2=vec2(v0.x+.5,v0.y+1.);" +
    "vec2 x0=x-v0,x1=x-v1,x2=x-v2;" +
    "vec3 h=mod(vec3(i0.x,i1.x,i2.x),289.);h=mod((h*51.+2.)*h+vec3(i0.y,i1.y,i2.y),289.);h=mod((h*34.+10.)*h,289.);" +
    "vec3 ps=h*.07482+al,gx=cos(ps),gy=sin(ps);vec2 g0=vec2(gx.x,gy.x),g1=vec2(gx.y,gy.y),g2=vec2(gx.z,gy.z);" +
    "vec3 w=max(.8-vec3(dot(x0,x0),dot(x1,x1),dot(x2,x2)),0.),w2=w*w,w4=w2*w2,gd=vec3(dot(g0,x0),dot(g1,x1),dot(g2,x2)),dw=-8.*w2*w*gd;" +
    "g=10.9*(w4.x*g0+dw.x*x0+w4.y*g1+dw.y*x1+w4.z*g2+dw.z*x2);return 10.9*dot(w4,gd);}\n" +
    "float psrd(vec2 x,float al){vec2 g;return psrd(x,al,g);}\n";
  // The air (shared by the haze and the snow; what the wind is made of is in the notes at `weather` below).
  var AIR =
    "uniform float uT,uWs,uChurn,uStK,uTurb,uWind;uniform vec2 uWd;uniform vec4 uGu[3],uVo[4],uSt[3];\n" +
    "float env(float s,float r,float l){if(s<=0.)return 0.;float a=min(1.,s/r);return a*a*(3.-2.*a)*exp(-max(0.,s-r)/l);}\n" +
    "vec2 qt(vec2 g){return vec2(g.y,-g.x);}\n" +
    // how hard the air blows here, as a multiple of the steady wind (m), and its velocity
    "vec2 air(vec2 x,out float m){vec2 wn=vec2(-uWd.y,uWd.x);float al=dot(x,uWd),ac=dot(x,wn);m=1.;" +
    // gusts and lulls: bodies of faster or slacker air crossing front first, their fronts ragged
    "for(int i=0;i<3;i++){vec4 G=uGu[i];if(G.y==0.)continue;float s=G.x-al+G.z*.7*psrd(vec2(ac*2.3,float(i)*5.1+G.x*.2),0.);m+=G.y*env(s,G.z,G.w);}" +
    "m=max(m,.15);vec2 g,u;" +
    // the heave of the whole body of air: large and slow
    "psrd(x*1.1+vec2(uT*.011,uT*.006),uT*.06,g);u=qt(g)*.009;" +
    // smaller eddies ride on it, in patches: stretches where it churns, stretches where it streams
    "vec2 xa=x+u*11.;float ch=(.3+1.4*smoothstep(-.3,.6,psrd(x*.65+vec2(7.,uT*.017),uT*.03)))*uChurn;" +
    "psrd(xa*3.2+vec2(11.,uT*.02),uT*.22,g);u+=qt(g)*(.005*ch);" +
    "psrd(xa*8.3+vec2(23.,-uT*.03),uT*.55,g);u+=qt(g)*(.0014*ch);" +
    "u=u*(.5+.5*m)*uTurb+uWd*(uWs*m*uWind);" +
    // the odd swirl: an eddy turning as one body in its core and falling away outside it
    "for(int j=0;j<4;j++){vec4 V=uVo[j];if(V.w==0.)continue;vec2 r=x-V.xy;float r2=dot(r,r),c2=V.z*V.z;" +
    "u+=vec2(-r.y,r.x)*(V.w*V.z*1.6*(1.-exp(-r2/c2))/max(r2,1e-6))*exp(-sqrt(r2)/(4.*V.z))*uTurb;}" +
    // the cursor: air pushed along where it passed, and turning back round either side
    "for(int k=0;k<3;k++){vec4 S=uSt[k];if(S.z==0.&&S.w==0.)continue;vec2 r=x-S.xy;float G=exp(-dot(r,r)/.0081),c=S.z*r.y-S.w*r.x;" +
    "u+=G*(S.zw+(2.*c/.0081)*vec2(-r.y,r.x))*uStK;}" +
    "return u;}\n";
  var DEC = "vec3 dec(vec4 c){return c.rgb/max(1.-c.rgb,.004);}\n";
  var MAXB = 4;
  // the beams: uBA origin (su), angle, width; uBB colour, strength
  var BEAMS = "uniform vec4 uBA[" + MAXB + "],uBB[" + MAXB + "];\n";
  var QUAD_V = HEAD + "layout(location=0) in vec2 aQ;void main(){gl_Position=vec4(aQ,0.,1.);}";

  // ---- the haze itself: two banks (near and far), carried by the air ----
  // r: the near bank, g: the far one, b: how much of the screen the rising haze has (the morph's front), worked out
  // here so the light below sees the same front.
  var SIM_F =
    HEAD + NOISE + AIR +
    "uniform sampler2D D;uniform vec2 uSR;uniform vec4 uDom;uniform float uDt,uRelax,uInit,uQ,uNear,uFar,uVeil;uniform vec2 uShift;uniform vec4 uFr;out vec4 O;\n" +
    "vec2 toU(vec2 x){return (x-uDom.xy)/uDom.zw;}\n" +
    // The haze as it hangs when nothing stirs it: rounded puffs gathered in soft banks, with a thin haze everywhere
    // between them (a club's air is never clear), slowly changing. The air keeps pulling it from this into curls.
    "float tgt(vec2 x,float s){vec2 y=x+.1*vec2(psrd(x*1.2+s,uT*.03),psrd(x*1.2+s+7.3,uT*.03));" +
    "float n=abs(psrd(y*1.9+vec2(s,uT*.008),uT*.04))*.58+abs(psrd(y*4.3+vec2(s*2.,-uT*.012),uT*.09))*.29+abs(psrd(y*9.5+s*3.,uT*.2))*.13;" +
    "float bank=smoothstep(-.55,.65,psrd(y*.8+vec2(s*.5+3.,uT*.006),uT*.02));" +
    "return .16+.84*smoothstep(.08,.78,n)*(.3+.7*bank);}\n" +
    // the top of the rising bank: rounded billows with creases between them (cauliflower, never flames), rolling
    "float billow(float x,float t){return abs(psrd(vec2(x*2.1,t*.05),t*.17))*1.25+abs(psrd(vec2(x*5.3+9.,t*.08),t*.4))*.5+abs(psrd(vec2(x*12.7+3.,t*.13),t*.85))*.18-.95;}\n" +
    "void main(){vec2 uv=gl_FragCoord.xy/uSR,x=uDom.xy+uv*uDom.zw;float m,rn,rf;" +
    "if(uInit>.5){rn=tgt(x,0.);rf=tgt(x*1.4,17.);}else{" +
    // carried back along the air (two steps, so a curl stays a curl), and up with the scroll: it is deep behind the page
    "vec2 u1=air(x,m)*uNear;vec2 u2=air(x-.5*uDt*u1,m)*uNear;rn=texture(D,toU(x-uDt*u2-vec2(0.,uShift.x))).r;" +
    // the far bank: the same air seen further off, so smaller and slower
    "vec2 uf=air(x*1.45+vec2(5.3,2.1),m)*uFar;rf=texture(D,toU(x-uDt*uf-vec2(0.,uShift.y))).g;" +
    "rn=mix(rn,tgt(x,0.),uRelax);rf=mix(rf,tgt(x*1.4,17.),uRelax*.7);}" +
    // the front: lobes swelling up through it, thick parts of the haze running ahead and thin parts hanging back
    "float f=uFr.x+uFr.z*billow(x.x,uFr.w),lobe=abs(psrd(vec2(x.x*3.6,x.y*3.6-uFr.w*.05),uFr.w*.2))*2.-.9;" +
    "float cov=smoothstep(0.,1.,(f-x.y)/uFr.y+.32*lobe+(rn+.5*rf-.6)*.5);" +
    "if(uQ>.5){float h=(rnd(gl_FragCoord.xy+fract(uT*7.13)*91.)-.5)/255.;rn+=h;rf+=h;}" +
        // ahead of the bank, the room's own air already turning to haze: a thin pink veil reaching up from its top
    "float veil=uVeil*smoothstep(f+.75,f-.05,x.y)*(.75+.25*rn);" +
    "O=vec4(clamp(rn,0.,1.),clamp(rf,0.,1.),cov,veil);}";

  // ---- its light: what reaches each place (E, for the snow and the ice) and what the haze there sends to the eye (L) ----
  var LIGHT_F =
    HEAD + BEAMS +
    "uniform sampler2D D;uniform vec2 uSR;uniform vec4 uDom;uniform vec4 uLP[4],uLC[4],uRoom;uniform vec3 uGlow,uFarTint;uniform float uSig,uSmoke,uAir;\n" +
    "uniform sampler2D K0,K1;uniform vec4 uKB,uKC,uKP;uniform vec3 uKW;uniform float uKM,uKD,uKS;\n" +
    "layout(location=0) out vec4 O;layout(location=1) out vec4 E;\n" +
    "vec2 toU(vec2 x){return (x-uDom.xy)/uDom.zw;}\n" +
    "float dens(vec2 x){vec4 d=texture(D,toU(x));return (d.r+.55*d.g)*d.b*uSmoke;}\n" +
    "vec3 enc(vec3 c){return c/(1.+c);}\n" +
    "void main(){vec2 uv=gl_FragCoord.xy/uSR,x=uDom.xy+uv*uDom.zw;vec4 d=texture(D,uv);float cov=d.b;" +
    // (seen a touch softer than the air carries it, so stretched wisps read as smoke and not as torn paper)
    "vec2 px=.9/uSR;vec2 dd=(d.rg*2.+texture(D,uv+px).rg+texture(D,uv-px).rg+texture(D,uv+vec2(px.x,-px.y)).rg+texture(D,uv+vec2(-px.x,px.y)).rg)/6.;" +
    "float rn=smoothstep(0.,1.,dd.r)*cov*uSmoke,rf=smoothstep(0.,1.,dd.g)*cov*uSmoke;" +
    "vec3 inc=vec3(0.);" +
    // the lamps: falling off with distance, and soaked up by the haze between (four looks along the way)
    "for(int i=0;i<4;i++){vec4 P=uLP[i],C=uLC[i];if(C.a<=0.)continue;vec2 to=P.xy-x;float dl=length(to);vec2 dr=to/max(dl,1e-4);float rc=min(dl,.4),tau=0.;" +
    "for(int k=0;k<5;k++)tau+=dens(x+dr*rc*(float(k)+.5)*.2);" +
    "inc+=C.rgb*C.a/(1.+dl*dl/(P.z*P.z))*exp(-uSig*tau*rc*.2);}" +
    // while the room is still overhead, its light comes down into the top of the rising haze
    "if(uRoom.a>0.){float tau=0.;for(int k=0;k<4;k++)tau+=dens(x+vec2(0.,.1*(float(k)+.5)));inc+=uRoom.rgb*uRoom.a*exp(-uSig*.55*tau*.1);}" +
    // the beams: a hot line and a wide pool of scattered light round it, dimmed by the haze it has already crossed;
    // and the fixture's own glow in the haze just off the edge
    "for(int i=0;i<" + MAXB + ";i++){float I=uBB[i].w;if(I<.002)continue;vec2 o=uBA[i].xy,dr=vec2(cos(uBA[i].z),sin(uBA[i].z)),q=x-o;" +
    "inc+=uBB[i].rgb*I*.24/(1.+dot(q,q)/.02);float t=dot(q,dr);if(t<0.)continue;" +
    "float pp=abs(q.x*dr.y-q.y*dr.x),w=uBA[i].w*(1.+t*1.4),tau=0.;for(int k=0;k<3;k++)tau+=dens(o+dr*t*(float(k)+.5)/3.);" +
    "inc+=uBB[i].rgb*I*exp(-t*.45)*exp(-uSig*.7*tau*t/3.)*(exp(-pp*pp/(w*w))*1.5+.28/(1.+pp*pp/(w*w*30.)));}" +
    // what the haze sends to the eye: the near bank's share of that light, the far bank's (cooler, through the near
    // one), and the haze's own faint glow, strongest where it is thickest
    // The countdown's numbers, standing in the haze. Round the countdown (its line and its clock) the air takes less of
    // the lamps' and the room's light, a pocket with soft edges, so their own light is what lights it and white on the
    // haze stays readable however bright the haze is there; then their light near them (its shape, blurred three
    // ways), the old figures' fading into the new ones'.
    "float kp=0.;if(uKC.a>0.){vec2 q=abs(x-uKP.xy)-uKP.zw;float sd=length(max(q,0.))+min(max(q.x,q.y),0.);" +
    "kp=uKC.a*uKD*(1.-smoothstep(-.03,uKS,sd));inc*=1.-kp;" +
    "vec2 kv=(x-uKB.xy)/uKB.zw;if(kv.x>0.&&kv.x<1.&&kv.y>0.&&kv.y<1.)inc+=uKC.rgb*uKC.a*dot(mix(texture(K0,kv).rgb,texture(K1,kv).rgb,uKM),uKW);}" +
    "vec3 col=inc*(rn*.95+uAir*cov)+inc*uFarTint*rf*.5*exp(-2.*rn)+uGlow*(rn*rn*1.1+rf*.14)*(1.-.6*kp);" +
    // (scattered light is never as saturated as the lamp that throws it)
    "col+=inc*d.a*.3;col=mix(vec3(dot(col,vec3(.3,.5,.2))),col,.85);O=vec4(enc(col),cov);E=vec4(enc(inc),cov);}";

  // ---- the screen: the haze stretched smooth, its glow, the beams' hot lines at full sharpness ----
  var SHARP_F =
    HEAD + DEC + NOISE + BEAMS +
    "uniform sampler2D L,D;uniform vec2 R;uniform vec4 uDom;uniform float uT,uExp,uGlowK,uSmoke,uView;uniform vec3 uPaper;out vec4 O;\n" +
    "void main(){vec2 su=gl_FragCoord.xy/R.y,uv=(su-uDom.xy)/uDom.zw;vec4 s=texture(L,uv);float cov=s.a;vec3 col=dec(s);" +
    // the haze's glow: its light spread wider, softly, past its own edges
    "col+=(dec(textureLod(L,uv,2.))*.22+dec(textureLod(L,uv,3.6))*.2)*uGlowK;" +
    "vec4 d=texture(D,uv);float dn=(d.r+.5*d.g)*d.b*uSmoke;" +
    "for(int i=0;i<" + MAXB + ";i++){float I=uBB[i].w;if(I<.002)continue;vec2 o=uBA[i].xy,dr=vec2(cos(uBA[i].z),sin(uBA[i].z)),q=su-o;float t=dot(q,dr);if(t<0.)continue;" +
    // the core: a hairline about two screen pixels wide wherever it is, seen only by what the haze scatters of it
    "float pp=abs(q.x*dr.y-q.y*dr.x),cw=max(uBA[i].w*.08,1.2/R.y);col+=uBB[i].rgb*I*exp(-t*.45)*exp(-pp*pp/(cw*cw))*(.2+1.7*dn)*cov;}" +
    // The bank hides the room behind it sooner than it fills with light, so the room's floor and its reflections fade
    // out decisively inside it instead of streaking through a thin veil.
    "float al=max(1.-(1.-cov)*(1.-cov)*(1.-cov),d.a*.52);" +
    "col=1.-exp(-col*uExp);col+=uPaper*al+(rnd(gl_FragCoord.xy+fract(uT*3.1)*17.)-.5)/255.*al;" +
    "if(uView>.5){col=vec3(d.r,d.g*.6,d.b*.25);al=1.;}O=vec4(max(col,0.),al);}";

  // ---- the snow: moved by the same air (transform feedback; nothing is read back) ----
  // aP: position (su), depth (1 = in focus about here; less is nearer), seed. aV: velocity (su/s), phase, big (1/0).
  var STEP_V =
    HEAD + NOISE + AIR +
    "layout(location=0) in vec4 aP;layout(location=1) in vec4 aV;out vec4 oP;out vec4 oV;" +
    "uniform float uDt,uSv,uGain,uA,uHold;uniform vec4 uBox;\n" +
    "float hs(float s,float k){return fract(sin(s*k+uT*1.7)*43758.5453);}\n" +
    "void main(){vec2 x=aP.xy;float z=aP.z,sd=aP.w;vec2 v=aV.xy;float ph=aV.z,big=aV.w,m;" +
    // the air where it is: seen through a lens, a flake further off sits in a wider stretch of air, and moves less on screen
    "vec2 c=vec2(uA*.5,.5),X=c+(x-c)*z;vec2 a=air(X,m)*uGain;" +
    // its own fall in still air (big flakes fall slower and swing side to side, tilting into the swing)
    "float fall=big>.5?.055+.035*fract(sd*3.1):.08+.06*fract(sd*5.7);ph+=uDt*(big>.5?1.1+.9*fract(sd*1.9):1.5+3.*fract(sd*2.3));" +
    "vec2 tgt=(a-vec2(0.,fall)+(big>.5?vec2(cos(ph)*.05,-abs(sin(ph))*.012):vec2(0.)))/z;" +
    // dragged toward the air's pace: small flakes at once, big ones slowly
    "v=tgt+(v-tgt)*exp(-uDt/(big>.5?.8:.3));" +
    // and the page scrolling past: a flake further off goes by slower
    "x+=(big*uHold>.5?vec2(0.):v*uDt+vec2(0.,uSv*min(.85,.5/z)*uDt));" +
    // out one side, in again anywhere on the opposite one
    "vec2 sp=uBox.zw-uBox.xy;" +
    "if(x.y<uBox.y){x.y+=sp.y;x.x=uBox.x+hs(sd,3.1)*sp.x;}else if(x.y>uBox.w){x.y-=sp.y;x.x=uBox.x+hs(sd,5.3)*sp.x;}" +
    "if(x.x>uBox.z){x.x-=sp.x;x.y=uBox.y+hs(sd,7.7)*sp.y;}else if(x.x<uBox.x){x.x+=sp.x;x.y=uBox.y+hs(sd,9.9)*sp.y;}" +
    "oP=vec4(x,z,sd);oV=vec4(v,mod(ph,62.831853),big);}";
  var NULL_F = HEAD + "out vec4 O;void main(){O=vec4(0.);}";

  // ---- the small crystals: points of light through a lens ----
  var SNOW_V =
    HEAD + DEC + BEAMS +
    "layout(location=0) in vec4 aP;layout(location=1) in vec4 aV;uniform sampler2D E;uniform vec4 uDom;uniform vec2 R;" +
    "uniform float uA,uT,uFocus,uCoc,uAmt,uPxMax,uDpr,uCovMin;uniform vec3 uCold;" +
    "out vec3 vCol;out float vSoft,vHalf,vRad;out vec2 vDir;\n" +
    "float hs(float s,float k){return fract(sin(s*k)*43758.5453);}\n" +
    "void main(){vec2 x=aP.xy;float z=aP.z,sd=aP.w;" +
    // its size: a small soft dot in focus, an even disc further from the plane in focus (the same light spread wider)
    "float px=(1.6+2.4*pow(hs(sd,12.9),2.))*uDpr,core=px/z,coc=(.8+(z<uFocus?(uFocus-z)/z:.6*(z-uFocus)/z)*uCoc)*uDpr,size=core+coc;" +
    "vSoft=clamp(coc/(size+1e-4)*1.25,0.,1.);float k=pow(core/max(size,1.4),1.45);" +
    // and drawn out a little along the way it is going (the shutter is open for half a frame)
    "vec2 mv=aV.xy*R.y/40.;float len=clamp(length(mv),.3,60.);gl_PointSize=min(size+len,uPxMax);" +
    "vDir=length(mv)>1e-3?normalize(vec2(mv.x,-mv.y)):vec2(1.,0.);vHalf=len/(size+len);vRad=size/(size+len);" +
    // lit by what lights the air where it is
    "vec2 uv=(x-uDom.xy)/uDom.zw;vec4 e=textureLod(E,uv,1.);vec3 li=dec(e);li*=min(1.,.7/max(max(li.r,li.g),li.b));float cov=max(e.a,uCovMin);" +
    "float lum=dot(li,vec3(.3,.5,.2));li=mix(vec3(lum)*vec3(.9,.96,1.08),li,.25+.55*smoothstep(.25,.9,lum));" +
    // and crossing a beam it flares in the beam's colour: ice throws light forward
    "vec3 bm=vec3(0.);for(int i=0;i<" + MAXB + ";i++){float I=uBB[i].w;if(I<.002)continue;vec2 o=uBA[i].xy,dr=vec2(cos(uBA[i].z),sin(uBA[i].z)),q=x-o;float t=dot(q,dr);if(t<0.)continue;" +
    "float pp=abs(q.x*dr.y-q.y*dr.x),w=uBA[i].w*(1.+t*1.4)*2.2;bm+=uBB[i].rgb*I*exp(-t*.45)*exp(-pp*pp/(w*w));}" +
    // a crystal turning shows a face to the light for an instant
    "float tw=.55+.45*pow(max(0.,sin(uT*(1.3+3.5*hs(sd,3.7))+sd*40.)),6.);" +
    "float far=exp(-max(z-uFocus,0.)*.65);" +
    "vCol=(li*1.5+bm*3.*(1.-.75*vSoft)+uCold)*tw*far*k*(.55+.9*hs(sd,7.7))*cov*uAmt*(size/(size+len));" +
    "gl_Position=cov<.01?vec4(2.,2.,2.,1.):vec4(x.x/uA*2.-1.,x.y*2.-1.,0.,1.);}";
  var SNOW_F =
    HEAD +
    "in vec3 vCol;in float vSoft,vHalf,vRad;in vec2 vDir;out vec4 O;\n" +
    "void main(){vec2 q=(gl_PointCoord*2.-1.)*vec2(1.,-1.);float a=dot(q,vDir),ac=length(q-vDir*a)/vRad,cap=length(q-vDir*clamp(a,-vHalf,vHalf))/vRad;" +
    "if(cap>1.)discard;" +
    // in focus: the dot smeared along its stroke so that strokes add up to an even line; out of focus: an even disc
    "float u=a/vRad,h=vHalf/vRad,al=(tanh(1.6*(u+h))-tanh(1.6*(u-h)))/(2.*tanh(1.6*h)+1e-3);float sh=exp(-ac*ac*3.2)*al;" +
    "float w=vRad*sqrt(max(0.,1.-ac*ac)),disc=.8*max(0.,min(vHalf,a+w)-max(-vHalf,a-w))/(2.*min(vHalf,w)+1e-4)*smoothstep(1.,.7,ac);" +
    "float s=mix(sh,disc,vSoft);O=vec4(vCol*s,s*vSoft*.12);}";

  // ---- the big crystals: plates of ice ----
  // Each is a solid crystal body: six broad faceted arms ending in diamond-shaped plates, with side branches, round
  // a hexagonal plate. Ice is what it does to the light behind it and round it: the body is a brighter, milkier
  // copy of the haze behind (frosted), the haze shifts through it (most at the bevelled edges, split faintly into
  // colours there), its facets and ribs take the light of whatever lights it, its edges are a bright line on the
  // side facing that light and a thin dark one on the other (the thickness of the plate), and a few hard sparkles
  // run over its facets as it turns. Out of focus it is a soft bright shape.
  var ICE_V =
    HEAD + BEAMS +
    "layout(location=2) in vec2 aC;layout(location=0) in vec4 aP;layout(location=1) in vec4 aV;uniform vec2 R;uniform float uA,uT,uFocus,uCocB;uniform vec4 uLP[4],uLC[4];" +
    "out vec2 vQ,vSu;out float vSd,vPx,vBlur,vRad;out vec3 vTurn,vKey,vKeyC;\n" +
    "float hs(float s,float k){return fract(sin(s*k)*43758.5453);}\n" +
    "void main(){float z=aP.z,sd=aP.w;" +
    "float rad=(.03+.026*hs(sd,5.1))/z,blur=abs(z-uFocus)/z*uCocB,ext=rad*1.06+blur*1.6;" +
    "vec2 c=aP.xy+aC*ext;vQ=aC*ext/rad;vSu=c;vSd=sd;vPx=rad*R.y;vBlur=blur/rad;vRad=rad;" +
    // it spins slowly, and swings: tilting about an axis in the screen's plane as it swings side to side
    "float sp=uT*(.12+.25*hs(sd,2.7))*(hs(sd,8.1)>.5?1.:-1.)+sd*9.;" +
    "vTurn=vec3(sp,hs(sd,4.4)*3.14+uT*.07,.25+.95*sin(aV.z)*(.6+.4*hs(sd,6.6)));" +
    // what lights it most, and from where: the lamps by their reach, a beam passing close by
    "vec2 kd=vec2(0.);vec3 kc=vec3(0.);vec2 m=aP.xy;" +
    "for(int i=0;i<4;i++){vec4 P=uLP[i],C=uLC[i];if(C.a<=0.)continue;vec2 to=P.xy-m;float dl=length(to),w=C.a/(1.+dl*dl/(P.z*P.z));kd+=to/max(dl,1e-4)*w;kc+=C.rgb*w;}" +
    "for(int i=0;i<" + MAXB + ";i++){float I=uBB[i].w;if(I<.002)continue;vec2 o=uBA[i].xy,dr=vec2(cos(uBA[i].z),sin(uBA[i].z));float t=max(dot(m-o,dr),0.);" +
    "vec2 to=o+dr*t-m;float dl=length(to),bw=uBA[i].w*(1.+t*1.4)*6.,w=I*exp(-t*.45)*exp(-dl*dl/(bw*bw))*2.5;kd+=to/max(dl,1e-4)*w;kc+=uBB[i].rgb*w;}" +
    "vKey=vec3(kd/max(length(kd),1e-4),length(kd));vKeyC=kc;" +
    "gl_Position=vec4(c.x/uA*2.-1.,c.y*2.-1.,0.,1.);}";
  var ICE_F =
    HEAD + DEC + BEAMS +
    "uniform sampler2D L,E;uniform vec4 uDom;uniform vec2 R;uniform float uT,uAmt,uCovMin;" +
    "in vec2 vQ,vSu;in float vSd,vPx,vBlur,vRad;in vec3 vTurn,vKey,vKeyC;out vec4 O;\n" +
    // a diamond: signed distance (roughly), and its pyramid's height
    "float rhomb(vec2 p,vec2 h,out float ht){vec2 q=abs(p)/h;ht=1.-q.x-q.y;return -ht*min(h.x,h.y)*.75;}\n" +
    // The crystal in its own plane, folded into one twelfth (an arm's half): s, signed distance to its outline (in
    // radii, negative inside); h, the height of its faceted surface; rib, how near a rib (an arm's or branch's spine).
    "void crystal(vec2 q,float r,out float s,out float h,out float rib){float l=length(q),a=atan(q.y,q.x);a=abs(mod(a+.5236,1.0472)-.5236);vec2 p=l*vec2(cos(a),sin(a));" +
    // the plate at the heart: a hexagon, a low six-sided pyramid with a terrace in it
    "float hx=dot(p,vec2(.866,.5)),pa=.25+.04*fract(r*9.1);s=hx-pa;h=(pa-hx)*.32+.012*step(hx,pa*.6);rib=0.;" +
    // the arm: broad at the root, narrowing, a roof down its spine
    "float w=mix(.1,.062,clamp(p.x,0.,1.)),sa=max(p.y-w,p.x-.8);if(sa<s){s=sa;}h=max(h,(w-p.y)*.5*step(sa,0.));rib=max(rib,exp(-p.y*p.y/.00012)*step(sa,0.));" +
    // ending in a diamond-shaped plate
    "float ht;float st=rhomb(p-vec2(.85,0.),vec2(.16,.095),ht);s=min(s,st);h=max(h,ht*.05);" +
    // three pairs of side branches, at sixty degrees, each with a small diamond at its end (different on every crystal)
    "vec2 dr=vec2(.5,.866),dn=vec2(-.866,.5);float b0=.32+.05*r;" +
    "for(int i=0;i<3;i++){float fi=float(i),bx=b0+fi*(.17+.03*fract(r*3.3)),ln=(.3-.075*fi)*(.75+.5*fract(r*(4.1+fi*2.3)));" +
    "vec2 o=p-vec2(bx,0.);float u=dot(o,dr),v=abs(dot(o,dn)),wb=.05*(1.-.35*clamp(u/ln,0.,1.)),sb=max(v-wb,max(-u,u-ln));" +
    "s=min(s,sb);h=max(h,(wb-v)*.45*step(sb,0.));rib=max(rib,exp(-v*v/.00008)*step(sb,0.)*step(0.,u));" +
    "vec2 tq=vec2(dot(o-dr*ln,dr),dot(o-dr*ln,dn));float st2=rhomb(tq,vec2(.075,.05),ht);s=min(s,st2);h=max(h,ht*.03);}" +
    // a bevel round the whole outline: steeper there, which is where it bends light most
    "h-=max(s+.03,0.)*1.1;}\n" +
    "vec2 toU(vec2 x){return (x-uDom.xy)/uDom.zw;}\n" +
    "float hash(vec2 p){p=fract(p*vec2(12.9898,78.233));p+=dot(p,p+34.56);return fract(p.x*p.y);}\n" +
    "void main(){float r=fract(vSd*7.31);float sp=vTurn.x,ax=vTurn.y,tl=vTurn.z;" +
    // from the screen into the crystal's own plane: undo the squash of its tilt, then its spin
    "vec2 A=vec2(cos(ax),sin(ax)),B=vec2(-A.y,A.x);float ca=cos(tl),sa=sin(tl),sq=max(abs(ca),.22);" +
    "vec2 q=A*dot(vQ,A)+B*dot(vQ,B)/sq;float cs=cos(sp),sn=sin(sp);q=vec2(cs*q.x+sn*q.y,-sn*q.x+cs*q.y);" +
        // (a lens blurs it, but never so far that it stops being a crystal: a soft six-armed shape)
    "float bl=min(vBlur,.11),px=1.1/(vPx*sq),e=px+bl;float s0,h0,rib;crystal(q,r,s0,h0,rib);" +
    "float cov=(1.-smoothstep(-e,e,s0))*(1.-smoothstep(1.02,1.14,length(q)));if(cov<.004)discard;" +
    "float soft=clamp(bl*7.,0.,1.);" +
    // the surface's slope and the outline's direction, from two more looks a pixel away, turned back out to the screen
    "float ep=max(px,.004),s1,h1,s2,h2,rb;crystal(q+vec2(ep,0.),r,s1,h1,rb);crystal(q+vec2(0.,ep),r,s2,h2,rb);" +
    "vec3 Nf=normalize(vec3(-(h1-h0)/ep,-(h2-h0)/ep,1.));vec2 gs=vec2(s1-s0,s2-s0);gs/=max(length(gs),1e-5);" +
    "vec2 n2=vec2(cs*gs.x-sn*gs.y,sn*gs.x+cs*gs.y);n2=A*dot(n2,A)+B*dot(n2,B)*sq;n2/=max(length(n2),1e-5);" +
    "vec3 N1=vec3(cs*Nf.x-sn*Nf.y,sn*Nf.x+cs*Nf.y,Nf.z);vec3 a3=vec3(A,0.);vec3 N=N1*ca+cross(a3,N1)*sa+a3*dot(a3,N1)*(1.-ca);if(N.z<0.)N=-N;" +
    // the haze behind: as it is, softened, and seen through the ice (shifted most at the bevel, where the colours split)
    "vec2 bu=toU(vSu);vec3 bg=dec(textureLod(L,bu,1.))+dec(textureLod(L,bu,2.))*.22+dec(textureLod(L,bu,3.6))*.2;" +
    "float bev=smoothstep(-.045,-.005,s0)*(1.-soft);vec2 bend=N.xy*vRad*(.12+.5*bev);" +
    "vec3 tr=vec3(dec(textureLod(L,toU(vSu+bend*(1.-.22*bev)),1.)).r,dec(textureLod(L,toU(vSu+bend),1.)).g,dec(textureLod(L,toU(vSu+bend*(1.+.3*bev)),1.)).b)*1.3;" +
    // the beams behind it, seen where the ice bends them (a straight line kinks and shifts through a crystal)
    "vec2 sb=vSu+bend;for(int i=0;i<" + MAXB + ";i++){float I=uBB[i].w;if(I<.002)continue;vec2 o=uBA[i].xy,dr=vec2(cos(uBA[i].z),sin(uBA[i].z)),qq=sb-o;float t=dot(qq,dr);if(t<0.)continue;" +
    "float pp=abs(qq.x*dr.y-qq.y*dr.x),w=uBA[i].w*(1.+t*1.4),cw=max(uBA[i].w*.08,1.4/R.y);tr+=uBB[i].rgb*I*exp(-t*.45)*(exp(-pp*pp/(cw*cw))*1.1+exp(-pp*pp/(w*w))*.35);}" +
    "vec4 e4=textureLod(E,bu,2.);vec3 li=dec(e4);float hcov=max(e4.a,uCovMin);" +
    // frosted: a blurred, lifted copy of the haze behind, and a little light scattered inside the ice
    "vec3 milk=dec(textureLod(L,bu,3.2))*1.5+li*.2+vec3(.026,.03,.04);" +
    "vec3 col=mix(tr,milk,.42);" +
    "vec3 kc=vKeyC;vec3 L3=normalize(vec3(vKey.xy,.55));" +
    // facets turned to the light take it; the ribs catch it in thin lines
    "float fac=max(dot(N,L3),0.);col+=kc*(fac*fac*.3+rib*.5*(1.-soft))+li*rib*.25*(1.-soft);" +
    // the edges: a bright line toward the light, a thin dark one away from it
    "float band=smoothstep(-.03,-.006,s0)*(1.-smoothstep(-.006,e,s0))*(1.-soft);float lit=dot(n2,vKey.xy);" +
    "col+=(kc*2.+li*.5)*band*max(lit,0.)+li*band*.3;" +
    // a few hard sparkles: tiny facets catching the light for a moment as it turns
    "vec2 cell=floor(q*38.);vec2 jit=vec2(hash(cell+r*17.),hash(cell+r*31.+5.))-.5;vec3 Nj=normalize(N+vec3(jit*.5,0.));" +
    "float spk=pow(max(dot(Nj,normalize(L3+vec3(0.,0.,1.))),0.),220.)*step(.82,hash(cell+r*7.))*(1.-soft);col+=(kc+li*.5)*spk*5.;" +
    // never darker than the haze behind it, but for that thin shadow-side line
    "col=max(col,bg*1.04);col*=1.-.22*band*smoothstep(0.,.6,-lit);" +
    // out of focus: a soft bright shape
    "col=mix(col,max(milk*1.12+kc*.08,bg*1.08),soft);" +
    "col=1.-exp(-col*1.5);float a=cov*hcov*uAmt*(1.-.25*soft);O=vec4(col*a,a);}";

  // ---- the trials' versions of the shaders, made from the same text (see the list at the top) ----
  function swap(src, a, b) {
    if (src.indexOf(a) < 0) console.error("[haze] a trial's edit found nothing to change:", a);
    return src.split(a).join(b);
  }
  if (T_SIM) {
    // (out of sight above the screen once the bank stands at 1.44: lowest billow, lobe and thin haze still cover it)
    SIM_F = swap(SIM_F, "float f=uFr.x+uFr.z*billow(x.x,uFr.w),lobe=abs(psrd(vec2(x.x*3.6,x.y*3.6-uFr.w*.05),uFr.w*.2))*2.-.9;",
      "float f=uFr.x,lobe=0.;if(uFr.x<1.44){f+=uFr.z*billow(x.x,uFr.w);lobe=abs(psrd(vec2(x.x*3.6,x.y*3.6-uFr.w*.05),uFr.w*.2))*2.-.9;}");
    SIM_F = swap(SIM_F, "rn=mix(rn,tgt(x,0.),uRelax);rf=mix(rf,tgt(x*1.4,17.),uRelax*.7);}",
      "if(uRelax>0.){rn=mix(rn,tgt(x,0.),uRelax);rf=mix(rf,tgt(x*1.4,17.),uRelax*.7);}}");
  }
  if (T_AIR) SIM_F = swap(SIM_F, "vec2 u1=air(x,m)*uNear;vec2 u2=air(x-.5*uDt*u1,m)*uNear;", "vec2 u2=air(x,m)*uNear;");
  if (T_EXACT) {
    var exactly = function (src) {
      src = swap(src, "uniform vec4 uBA[" + MAXB + "],uBB[" + MAXB + "];\n", "uniform vec4 uBA[" + MAXB + "],uBB[" + MAXB + "];uniform vec2 uBD[" + MAXB + "];\n");
      src = swap(src, "vec2(cos(uBA[i].z),sin(uBA[i].z))", "uBD[i]");
      // (the lit beams come first: put() in beams() below packs them)
      return swap(src, "if(I<.002)continue;", "if(I<.002)break;");
    };
    LIGHT_F = exactly(LIGHT_F);
    SHARP_F = swap(exactly(SHARP_F), "uSmoke;for(int i=0;", "uSmoke;if(cov>0.)for(int i=0;");
    SNOW_V = swap(exactly(SNOW_V), "out vec2 vDir;\n", "out vec2 vDir;out vec3 vK;\n");
    SNOW_V = swap(SNOW_V, "vRad=size/(size+len);", "vRad=size/(size+len);vK=vec3(1./vRad,vHalf/vRad,1./(2.*tanh(1.6*vHalf/vRad)+1e-3));");
    SNOW_F = swap(SNOW_F, "in vec2 vDir;out vec4 O;\n", "in vec2 vDir;in vec3 vK;out vec4 O;\n");
    SNOW_F = swap(SNOW_F, "ac=length(q-vDir*a)/vRad,cap=length(q-vDir*clamp(a,-vHalf,vHalf))/vRad;", "ac=length(q-vDir*a)*vK.x,cap=length(q-vDir*clamp(a,-vHalf,vHalf))*vK.x;");
    SNOW_F = swap(SNOW_F, "float u=a/vRad,h=vHalf/vRad,al=(tanh(1.6*(u+h))-tanh(1.6*(u-h)))/(2.*tanh(1.6*h)+1e-3);",
      "float u=a*vK.x,h=vK.y,al=(tanh(1.6*(u+h))-tanh(1.6*(u-h)))*vK.z;");
    ICE_V = swap(exactly(ICE_V), "out vec3 vTurn,vKey,vKeyC;\n", "out vec3 vTurn,vKey,vKeyC;flat out vec4 vRot;flat out vec2 vTilt;\n");
    ICE_V = swap(ICE_V, "gl_Position=vec4(c.x/uA*2.-1.,c.y*2.-1.,0.,1.);}",
      "vRot=vec4(cos(vTurn.y),sin(vTurn.y),cos(vTurn.x),sin(vTurn.x));vTilt=vec2(cos(vTurn.z),sin(vTurn.z));gl_Position=vec4(c.x/uA*2.-1.,c.y*2.-1.,0.,1.);}");
    ICE_F = swap(exactly(ICE_F), "in vec3 vTurn,vKey,vKeyC;out vec4 O;\n", "in vec3 vTurn,vKey,vKeyC;flat in vec4 vRot;flat in vec2 vTilt;out vec4 O;\n");
    ICE_F = swap(ICE_F, "vec2 A=vec2(cos(ax),sin(ax)),B=vec2(-A.y,A.x);float ca=cos(tl),sa=sin(tl),", "vec2 A=vRot.xy,B=vec2(-A.y,A.x);float ca=vTilt.x,sa=vTilt.y,");
    ICE_F = swap(ICE_F, "float cs=cos(sp),sn=sin(sp);", "float cs=vRot.z,sn=vRot.w;");
  }
  if (T_ICE) {
    // the crystal looked at once, and only where it can be (it ends inside 1.14 of its radius); its slopes from the
    // pixels beside this one (a screen pixel's step in the crystal's plane is the same all over it)
    ICE_F = swap(ICE_F, "float s0,h0,rib;crystal(q,r,s0,h0,rib);",
      "float s0=1.,h0=0.,rib=0.;if(dot(q,q)<1.32)crystal(q,r,s0,h0,rib);" +
      "mat2 Jt=inverse(transpose(mat2(dFdx(q),dFdy(q))));vec2 gh=Jt*vec2(dFdx(h0),dFdy(h0)),gs=Jt*vec2(dFdx(s0),dFdy(s0));");
    ICE_F = swap(ICE_F, "float ep=max(px,.004),s1,h1,s2,h2,rb;crystal(q+vec2(ep,0.),r,s1,h1,rb);crystal(q+vec2(0.,ep),r,s2,h2,rb);", "");
    ICE_F = swap(ICE_F, "vec3 Nf=normalize(vec3(-(h1-h0)/ep,-(h2-h0)/ep,1.));vec2 gs=vec2(s1-s0,s2-s0);gs/=", "vec3 Nf=normalize(vec3(-gh,1.));gs/=");
  }

  // ================================================================== programs
  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && SW.debug) console.error("[haze]", gl.getShaderInfoLog(s));
    return s;
  }
  function program(v, f, feedback) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, v));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, f));
    if (feedback) gl.transformFeedbackVaryings(p, feedback, gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      if (SW.debug) console.error("[haze]", gl.getProgramInfoLog(p));
      return null;
    }
    var cache = {};
    p.u = function (name) {
      if (!(name in cache)) cache[name] = gl.getUniformLocation(p, name);
      return cache[name];
    };
    return p;
  }
  var simP = program(QUAD_V, SIM_F);
  var lightP = program(QUAD_V, LIGHT_F);
  var sharpP = program(QUAD_V, SHARP_F);
  if (!simP || !lightP || !sharpP) {
    canvas.remove();
    return;
  }
  // the snow is extra: if its programs don't build, the haze goes on without it
  var stepP = winter ? program(STEP_V, NULL_F, ["oP", "oV"]) : null;
  var snowP = stepP ? program(SNOW_V, SNOW_F) : null;
  var iceP = stepP ? program(ICE_V, ICE_F) : null;
  var hasSnow = !!(stepP && snowP && iceP);
  if (T_ICE) gl.hint(gl.FRAGMENT_SHADER_DERIVATIVE_HINT, gl.NICEST);

  var quadVao = gl.createVertexArray();
  gl.bindVertexArray(quadVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 1, -1, -1, 1, 1, 1, -1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  function texture(w, h, internal, format, type, mips) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  function target(tex, tex2) {
    var f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (tex2) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tex2, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }
    var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return ok ? f : null;
  }

  // ================================================================== sizes
  // One unit is the screen's height: the canvas is as tall as the largest the window gets (100lvh), so a phone's
  // toolbar sliding in and out does not make the haze start over.
  var MX = 0.06; // the haze is worked out a little past the screen's sides,
  var MY = 0.1; // and further past its top and bottom (the scroll carries it up and down)
  var simScale = phone ? 0.34 : 0.33; // texels per CSS pixel
  var sharpScale = Math.min(window.devicePixelRatio || 1, 2);
  var W = 1, H = 1, AR = 1, simW = 1, simH = 1;
  var D = [null, null], DF = [null, null], LT = null, ET = null, LF = null;
  var quantised = false;
  var dom = [0, 0, 1, 1];
  var made = false;
  function size() {
    var w = innerWidth;
    var h = Math.max(canvas.getBoundingClientRect().height || innerHeight, innerHeight);
    if (made && w === W && Math.abs(h - H) < 0.15 * H) return false;
    W = w;
    H = h;
    AR = W / H;
    canvas.width = Math.max(1, Math.round(W * sharpScale));
    canvas.height = Math.max(1, Math.round(H * sharpScale));
    dom = [-MX, -MY, AR + 2 * MX, 1 + 2 * MY];
    simW = Math.max(8, Math.round(dom[2] * H * simScale));
    simH = Math.max(8, Math.round(dom[3] * H * simScale));
    [D[0], D[1], LT, ET].forEach(function (t) { if (t) gl.deleteTexture(t); });
    [DF[0], DF[1], LF].forEach(function (f) { if (f) gl.deleteFramebuffer(f); });
    quantised = !half;
    for (var i = 0; i < 2; i++) {
      D[i] = quantised ? texture(simW, simH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE) : texture(simW, simH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
      DF[i] = target(D[i]);
    }
    if (!DF[0] || !DF[1]) {
      // (16-bit targets announced but not drawable: back to 8)
      quantised = true;
      for (i = 0; i < 2; i++) {
        gl.deleteTexture(D[i]);
        D[i] = texture(simW, simH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
        DF[i] = target(D[i]);
      }
    }
    LT = texture(simW, simH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true);
    ET = T_EXACT && !hasSnow ? null : texture(simW, simH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true);
    LF = target(LT, ET);
    made = true;
    seeded = false;
    return true;
  }

  // ================================================================== the weather
  // What the air is built on (the motion lab's notes on wind, brought down to a screen's worth of air):
  //  - A gust is not a beat: it is a body of faster air crossing the screen front first, with a ragged front and a
  //    long tail; most are slight and a few far heavier, and the times between them are just as uneven. A lull is a
  //    body of slack air, the same way. Turbulence is stronger while a gust passes.
  //  - On that rides turbulence at several sizes, the smaller carried along by the larger, and patchy: stretches
  //    where it streams and stretches where it churns.
  //  - Now and then an eddy big enough to see turns in it, drifts with the wind and dies away.
  //  - Snow lags the air it is in (heavy flakes more), falls at its own pace all the while, and slants with the wind.
  var WD = [0.958, -0.287]; // the wind comes from the left, a little downward
  var WS = 0.012; // the steady wind (screen heights a second, for the haze; the snow is nearer and sees it larger)
  var gusts = [];
  var vorts = [];
  var nextGust = 1.5;
  var nextVort = 2.5;
  function rand() { return Math.random(); }
  var GU = new Float32Array(12);
  var VO = new Float32Array(16);
  var ST = new Float32Array(12);
  var lastWeather = -1;
  function weather(t) {
    var dt = lastWeather < 0 ? 0 : Math.min(t - lastWeather, 0.25);
    lastWeather = t;
    // the stretch of the wind's axis the screen covers
    var lo = Math.min(0, AR * WD[0]) + Math.min(0, WD[1]) - 0.2;
    var hi = Math.max(0, AR * WD[0]) + Math.max(0, WD[1]) + 0.2;
    if (t >= nextGust) {
      var u = rand();
      var lull = rand() < 0.28;
      gusts.push({ t0: t, c: 0.3 + 0.14 * rand(), str: lull ? -(0.25 + 0.45 * rand()) : 0.2 + 2.6 * u * u * u, rise: 0.12 + 0.35 * rand(), tail: 0.45 + 1.4 * rand() });
      nextGust = t + 2 + -Math.log(1 - rand()) * 5.5;
    }
    gusts = gusts.filter(function (g) { return lo + (t - g.t0) * g.c - g.rise - 6 * g.tail < hi; });
    GU.fill(0);
    gusts.slice(-3).forEach(function (g, i) { GU.set([lo + (t - g.t0) * g.c, g.str, g.rise, g.tail], i * 4); });
    if (t >= nextVort) {
      vorts.push({ t0: t, life: 6 + 7 * rand(), x: (rand() * 1.1 - 0.05) * AR, y: 0.08 + 0.84 * rand(), core: 0.05 + 0.11 * rand(), spd: (rand() < 0.5 ? -1 : 1) * (0.015 + 0.035 * rand()) });
      nextVort = t + 3 + 8 * rand();
    }
    vorts = vorts.filter(function (v) { return t - v.t0 < v.life; });
    VO.fill(0);
    vorts.slice(-4).forEach(function (v, i) {
      var age = t - v.t0;
      v.x += WD[0] * WS * 2 * dt;
      v.y += WD[1] * WS * 2 * dt;
      var live = Math.min(1, age / 1.2) * Math.min(1, (v.life - age) / 2.5);
      VO.set([v.x, v.y, v.core * (1 + 0.04 * age), v.spd * live], i * 4);
    });
    ST.fill(0);
    stirs.forEach(function (s, i) {
      var age = (performance.now() - s.at) / 1000;
      var k = 0.3 * Math.exp(-age / 0.9) * Math.min(1, age / 0.06);
      if (k > 0.002) ST.set([s.x, s.y, s.vx * k, s.vy * k], i * 4);
    });
  }
  // the cursor stirs the air (mouse and trackpad only)
  var stirs = [];
  var lastPtr = null;
  addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse" || reduce) return;
    var at = performance.now();
    var x = e.clientX / H;
    var y = 1 - e.clientY / H;
    if (lastPtr && at - lastPtr.at > 4) {
      var dt = (at - lastPtr.at) / 1000;
      var vx = Math.max(-1.5, Math.min(1.5, (x - lastPtr.x) / dt));
      var vy = Math.max(-1.5, Math.min(1.5, (y - lastPtr.y) / dt));
      var s = stirs[stirs.length - 1];
      if (s && at - s.at < 90) {
        s.vx += (vx - s.vx) * 0.5;
        s.vy += (vy - s.vy) * 0.5;
      } else {
        stirs.push({ x: x, y: y, vx: vx, vy: vy, at: at });
        if (stirs.length > 3) stirs.shift();
      }
    }
    lastPtr = { x: x, y: y, at: at };
  }, { passive: true });

  // ================================================================== the lights
  // In winter the beams run ice blue and white instead of pink and cyan; the haze and the lamps stay the site's.
  function lin(c) { return Math.pow(c / 255, 2.2); }
  var PINK = winter ? [0.5, 0.82, 1] : [1, 0.12, 0.56];
  var CYAN = winter ? [0.86, 0.95, 1] : [0.12, 0.78, 1];
  var SOFT = winter ? [0.7, 0.9, 1] : [1, 0.45, 0.8];
  // Lamps off the edges of the screen: where the light in the haze comes from. Pink low on the right, the strongest;
  // cyan high on the left; violet above; a little magenta low on the left. LAMP_LEVEL keeps the whole haze a step
  // darker than it was first drawn, so the sections' panels and photographs stay the brightest things on screen.
  var LAMPS = [
    { x: 1.05, y: 0.1, reach: 0.66, c: [1, 0.24, 0.58], i: 1.15 },
    { x: -0.06, y: 0.94, reach: 0.5, c: [0.14, 0.62, 1], i: 0.5 },
    { x: 0.62, y: 1.14, reach: 0.55, c: [0.55, 0.26, 0.95], i: 0.55 },
    { x: -0.04, y: -0.06, reach: 0.4, c: [1, 0.2, 0.5], i: 0.32 },
  ];
  var LAMP_LEVEL = 0.74;
  var LP = new Float32Array(16);
  var LC = new Float32Array(16);
  function lamps(t) {
    LAMPS.forEach(function (l, i) {
      // they breathe a little: stage lamps on slow stands, never a flicker
      var bx = 0.025 * Math.sin(t * 0.07 + i * 2.1);
      var by = 0.02 * Math.sin(t * 0.05 + i * 1.3);
      LP.set([(l.x <= 0 || l.x >= 1 ? (l.x >= 1 ? AR + (l.x - 1) : l.x) : l.x * AR) + bx, l.y + by, l.reach, 0], i * 4);
      var k = SW.nolamps ? 0 : LAMP_LEVEL * l.i * (0.92 + 0.08 * Math.sin(t * 0.11 + i));
      LC.set([l.c[0], l.c[1], l.c[2], k], i * 4);
    });
  }
  // The room's own colours (written on <html> by the laser room), so the light coming down into the rising haze, and
  // the beams carried down into it, are the room's.
  var room = [0.6, 0.3, 0.8];
  var roomPink = [1, 0.12, 0.56];
  var roomCyan = [0.12, 0.78, 1];
  function rgb(v, fb) {
    var m = /rgb\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(v || "");
    return m ? [lin(+m[1]), lin(+m[2]), lin(+m[3])] : fb;
  }
  function readRoom() {
    var s = document.documentElement.style;
    roomPink = rgb(s.getPropertyValue("--laser-pink"), [1, 0.12, 0.56]);
    roomCyan = rgb(s.getPropertyValue("--laser-cyan"), [0.12, 0.78, 1]);
    var share = parseFloat(s.getPropertyValue("--room-pink"));
    var k = isNaN(share) ? 0.5 : 1 - share;
    // fog scatters every colour: its light is the show's, paled a little (as the room's own fog bank)
    // the bank is the room's own floor fog rising: lit mostly by its pink, a touch of its cyan, hardly paled
    room = [0, 1, 2].map(function (j) { return (roomPink[j] + (roomCyan[j] - roomPink[j]) * 0.18 * k) * 0.88 + 0.12 * [1, 0.7, 0.88][j]; });
  }

  // ---------- the countdown's light ----------
  // The announcement countdown (components/announcement-countdown.tsx) has no panel: its numbers stand in the haze and
  // light it. They stay the page's own text (so they move with the page exactly as it scrolls, and are read out); what
  // is added here is their light in the air. Their shapes are drawn small into a picture of their own, blurred three
  // ways (red a little, green more, blue wide), whenever a figure changes; the light pass adds that light to what
  // reaches each place, so the haze round the numbers glows where it is thick and hardly where it is thin, and the
  // flakes drifting past them catch it (E). A figure's change fades across here as it does on the page: the picture
  // before and the new one, mixed over the same quarter second. Their light comes up as the countdown arrives.
  var KS = 0.5; // the picture's texels per CSS pixel
  var KM = 200; // its margin round the clock, in CSS pixels: room for the widest blur
  var KBLUR = [6, 26, 150]; // the three blurs (a shadow's blur: about twice the spread), CSS pixels
  var KFADE = 0.26; // seconds: as the figures' own fade (globals.css, "The countdown")
  var KCOL = [0.8, 0.92, 1]; // ice white
  var KW = [0.2, 0.5, 2.6]; // how much of each blur reaches the haze
  var KGAIN = (SW.clock !== undefined && SW.clock !== true ? SW.clock : 1) * (SW.noclock ? 0 : 1);
  var kCan = document.createElement("canvas");
  var kCtx = kCan.getContext("2d");
  var KT = [null, null];
  var kNew = 0; // which of the two pictures is the newer
  var kAt = -9; // when the newer was drawn (seconds, now())
  var kDirty = true;
  var kClock = null;
  var kSeen = 0; // how far their light has come up (0 to 1)
  var kSeenAt = 0;
  var KB = [0, 0, 1, 1]; // where the picture lies, in screen heights from the screen's foot
  var KP = [0, 0, 0, 0]; // the pocket: the countdown's middle and half its size, the same units
  var KPAD = 0.035; // the pocket reaches this far past the countdown (screen heights), then fades over KSOFT
  var KSOFT = 0.16;
  var KDIM = SW.nopocket ? 0 : 0.62; // how much less of the lamps' and room's light the haze takes inside it
  var kShow = null; // (?haze=clockmask)
  var kObs = new MutationObserver(function () { kDirty = true; });
  if (document.fonts && document.fonts.load) {
    document.fonts.load("900 64px Fraunces", "0123456789").then(function () { kDirty = true; }, function () {});
  }
  function clockFind() {
    var c = KGAIN > 0 ? document.querySelector(".countdown__clock") : null;
    if (c === kClock) return;
    kObs.disconnect();
    kClock = c;
    kDirty = true;
    kSeen = 0;
    if (c) kObs.observe(c, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class"] });
  }
  function clockTexture() {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return t;
  }
  // The figures shown (not the ones fading out), each where the page has it: drawn three times as a shadow thrown
  // from far off the picture (so only the blurred shadow lands in it), red, green and blue added together.
  function clockDraw(r) {
    var w = Math.max(1, Math.ceil((r.width + 2 * KM) * KS));
    var h = Math.max(1, Math.ceil((r.height + 2 * KM) * KS));
    if (kCan.width !== w || kCan.height !== h) {
      kCan.width = w;
      kCan.height = h;
    }
    var c = kCtx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.shadowColor = "transparent";
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "lighter";
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    var off = w + 4096;
    var figs = [];
    kClock.querySelectorAll(".countdown__unit b").forEach(function (b) {
      var cs = getComputedStyle(b);
      var fs = parseFloat(cs.fontSize) || 16;
      var op = parseFloat(cs.opacity);
      b.querySelectorAll(".countdown__figure > .is-on").forEach(function (f) {
        var fr = f.getBoundingClientRect();
        if (fr.width) figs.push({ ch: f.textContent, fs: fs, op: isNaN(op) ? 1 : op, x: fr.left + fr.width / 2, top: fr.top, h: fr.height });
      });
    });
    KBLUR.forEach(function (blur, i) {
      c.shadowBlur = blur * KS;
      c.shadowOffsetX = off;
      c.shadowOffsetY = 0;
      figs.forEach(function (f) {
        c.font = "900 " + (f.fs * KS).toFixed(2) + "px Fraunces";
        var m = c.measureText(f.ch);
        var A = m.fontBoundingBoxAscent || f.fs * KS * 0.9, D = m.fontBoundingBoxDescent || f.fs * KS * 0.25;
        var hh = f.h * KS;
        var y = (f.top - r.top + KM) * KS + (hh - (A + D)) / 2 + A;
        var v = Math.round(255 * f.op);
        c.shadowColor = "rgb(" + (i === 0 ? v : 0) + "," + (i === 1 ? v : 0) + "," + (i === 2 ? v : 0) + ")";
        c.fillStyle = c.shadowColor;
        c.fillText(f.ch, (f.x - r.left + KM) * KS - off, y);
      });
    });
    c.shadowColor = "transparent";
    // (on the texture unit clockUniforms() keeps for it, so none of the haze's own textures is unbound)
    if (!KT[0]) KT = [clockTexture(), clockTexture()];
    kNew = 1 - kNew;
    // (the first picture, or the first after a pause: no fade from an old one)
    var fresh = now() - kAt > 2;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    for (var k = 0; k < (fresh ? 2 : 1); k++) {
      gl.bindTexture(gl.TEXTURE_2D, KT[k ? 1 - kNew : kNew]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, kCan);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    kAt = fresh ? now() - KFADE : now();
  }
  // Their light this frame (0 for none), with where their picture lies (KB) brought up to date.
  function clockLight() {
    if (!kClock || !kClock.isConnected) {
      if (kClock) clockFind();
      return 0;
    }
    var r = kClock.getBoundingClientRect();
    var t = now();
    var dt = Math.min(0.25, Math.max(0, t - kSeenAt));
    kSeenAt = t;
    var revealing = kClock.closest(".is-reveal-pending");
    var inView = r.width > 0 && r.bottom > -KM && r.top < H + KM;
    kSeen = inView && !revealing ? Math.min(1, kSeen + dt / (reduce ? 0.01 : 1.1)) : inView ? kSeen : 0;
    if (!inView || kSeen <= 0) return 0;
    if (kDirty || Math.abs(kCan.width - Math.ceil((r.width + 2 * KM) * KS)) > 1) {
      kDirty = false;
      clockDraw(r);
    }
    KB = [(r.left - KM) / H, 1 - (r.bottom + KM) / H, (r.width + 2 * KM) / H, (r.height + 2 * KM) / H];
    var box = kClock.closest(".countdown") || kClock;
    var pr = box.getBoundingClientRect();
    KP = [(pr.left + pr.width / 2) / H, 1 - (pr.top + pr.height / 2) / H, pr.width / 2 / H + KPAD, pr.height / 2 / H + KPAD];
    if (SW.clockmask) {
      if (!kShow) {
        kShow = kCan;
        kCan.style.cssText = "position:fixed;left:0;top:0;z-index:99998;pointer-events:none;opacity:.55;mix-blend-mode:screen;transform-origin:0 0";
        document.body.appendChild(kCan);
      }
      kCan.style.transform = "translate(" + (r.left - KM) + "px," + (r.top - KM) + "px) scale(" + 1 / KS + ")";
    }
    var e = kSeen * kSeen * (3 - 2 * kSeen);
    return KGAIN * e;
  }
  // (units 3 and 4 are the pictures' own: the light pass draws into L and E, so its samplers must never point at those,
  // even where the numbers are not drawn; and unit 0 is left active, as the light pass's mipmaps expect)
  function clockUniforms(p) {
    gl.activeTexture(gl.TEXTURE3);
    var k = clockLight();
    gl.uniform4f(p.u("uKC"), KCOL[0], KCOL[1], KCOL[2], k);
    gl.uniform1i(p.u("K0"), 3);
    gl.uniform1i(p.u("K1"), 4);
    if (k <= 0 || !KT[0]) {
      gl.activeTexture(gl.TEXTURE0);
      return;
    }
    gl.bindTexture(gl.TEXTURE_2D, KT[1 - kNew]);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, KT[kNew]);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform4f(p.u("uKB"), KB[0], KB[1], KB[2], KB[3]);
    gl.uniform3f(p.u("uKW"), KW[0], KW[1], KW[2]);
    gl.uniform4f(p.u("uKP"), KP[0], KP[1], KP[2], KP[3]);
    gl.uniform1f(p.u("uKD"), KDIM);
    gl.uniform1f(p.u("uKS"), KSOFT);
    var f = (now() - kAt) / KFADE;
    gl.uniform1f(p.u("uKM"), f < 0 ? 0 : f > 1 ? 1 : f);
  }

  // ---------- rigs: where each section's beams come from (screen edges; y from the top) ----------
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
  // One rig at a time: the section filling most of the screen, once the haze is mostly up (a strike in clear air
  // would be lost).
  function pick() {
    var best = null;
    if (prog > 0.45) {
      cues.forEach(function (c) {
        if (c.ratio > 0.2 && (!best || c.ratio > best.ratio)) best = c;
      });
    }
    cues.forEach(function (c) {
      var on = c === best;
      if (on && !c.on) c.struck = now();
      c.on = on;
    });
  }
  // The page's own sections (not the hero, not sections inside sections) and the footer. Looked for again when the
  // page changes, since moving between pages swaps the page in place.
  function scan() {
    calm = !document.querySelector(".home-hero");
    footerEl = document.querySelector(".site-footer");
    clockFind();
    wake();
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
    readRoom();
  }
  // every page but the home page: snow from the moment it opens (not only once the haze has risen), and calmer,
  // fewer and fainter flakes and no big crystals at all, so a page for reading never gets busy
  var calm = !document.querySelector(".home-hero");
  // (CALM_AIR: the snow falls in the clear air above the haze too, as if the haze were that thick there)
  var CALM_SNOW = 0.35, CALM_ICE = 0, CALM_AMT = 0.6, CALM_AIR = 0.6;
  // (watched from the body, not the page's <main>: moving between pages puts a new <main> in, and the first one,
  // watched, would be gone; changes that are only the lights' own pieces coming and going are passed over)
  var scanTimer = 0;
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
    if (!pageChange(records)) return;
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 120);
  }).observe(document.body, { childList: true, subtree: true });

  // a neon stutter: on/off blips for the first ~0.7s after a strike
  var STUTTER = [[0, 1], [0.06, 0], [0.12, 0.8], [0.16, 0], [0.26, 1], [0.3, 0.2], [0.38, 1]];
  function strike(dt) {
    if (dt >= 0.7) return 1;
    var v = 0;
    STUTTER.forEach(function (s) { if (dt >= s[0]) v = s[1]; });
    return v;
  }

  var BA = new Float32Array(MAXB * 4);
  var BB = new Float32Array(MAXB * 4);
  var BD = new Float32Array(MAXB * 2); // (haze-exact: each beam's direction, worked out here once)
  var lit = false; // whether any beam is lit this frame
  var spring = 0;
  var fade = 0.93;
  function beams(t) {
    BA.fill(0);
    BB.fill(0);
    BD.fill(0);
    lit = false;
    var k = 0;
    if (SW.nobeams) return;
    function put(x, y, deg, w, c, I) {
      if (k >= MAXB || I < 0.002) return;
      var a = (deg * Math.PI) / 180;
      BA.set([x, y, a, w], k * 4);
      BB.set([c[0], c[1], c[2], I], k * 4);
      BD.set([Math.cos(a), Math.sin(a)], k * 2);
      k++;
      lit = true;
    }
    // The room's beams carried down into the rising haze: two from overhead, in the room's colours, there only
    // while the room is being swallowed (they show only where there is haze for them to light).
    var tr = Math.min(1, prog / 0.15) * (1 - Math.max(0, (prog - 0.7) / 0.3));
    if (tr > 0.002) {
      var sw = reduce ? 0 : 5 * Math.sin(t * 0.21);
      put(0.16 * AR, 1.08, -62 + sw, 0.016, roomPink, 0.9 * tr);
      put(0.84 * AR, 1.08, -118 - sw, 0.016, roomCyan, 0.75 * tr);
    }
    cues.forEach(function (c) {
      var since = t - c.struck;
      var tgt = c.on ? (reduce ? 0.22 : strike(since) * (since < 3.2 ? 1 : 0.22 + 0.78 * Math.exp(-(since - 3.2) * 0.9))) : 0;
      // switching on jumps (the stutter is the strike); switching off fades
      c.level = c.on ? tgt : c.level * fade;
      var I = c.level * 0.95;
      if (I < 0.002) return;
      c.beams.forEach(function (b, j) {
        var sweep = reduce ? 0 : since < 3.2 && c.on ? Math.sin(Math.min(since / 3.2, 1) * Math.PI) * 14 : Math.sin(t * 0.25 + c.phase + j) * 4;
        put(b.x * AR, 1 - b.y, b.a + (j % 2 ? -sweep : sweep) + spring * 6, 0.018, b.c, I);
      });
    });
  }

  // ================================================================== the snow
  var NS = 0, NB = 0, NT = 0;
  var PB = [null, null], stepVao = [null, null], snowVao = [null, null], iceVao = [null, null], tf = null;
  var pcur = 0;
  if (hasSnow) {
    // (counts by the screen's width: as thick on a wide screen as a narrow one)
    var ar0 = innerWidth / innerHeight;
    NS = SW.nosnow ? 0 : Math.round(Math.max(300, Math.min(2600, (phone ? 1100 : 900) * ar0)));
    // the big crystals: a few, never a swarm (they drift across the words)
    NB = SW.noice ? 0 : Math.round(Math.max(2, Math.min(5, 2.5 * ar0)));
    NT = NB + NS;
    var data = new Float32Array(Math.max(1, NT) * 8);
    // the big ones mostly near the plane in focus, one nearer (soft) and one or two further off
    var BIGZ = [0.95, 0.5, 1.15, 0.85, 1.05, 1.45, 0.75, 1.25, 1.0, 0.62, 1.35, 0.9];
    for (var i = 0; i < NT; i++) {
      var big = i < NB;
      // (on a phone's narrow screen none come near: one would fill it)
      var z = big ? BIGZ[i % BIGZ.length] * (phone ? 1.35 : 1) : 0.36 + 1.55 * Math.pow(rand(), 1.05);
      data.set([(rand() * 1.24 - 0.12) * ar0, rand() * 1.24 - 0.12, z, rand() * 100, 0, -0.08, rand() * 6.28, big ? 1 : 0], i * 8);
      // (?haze=icelook: the big ones held in a row across the middle, to judge the ice up close)
      if (big && SW.icelook) data.set([((i + 0.5) / NB) * ar0, 0.5 + 0.12 * Math.sin(i * 2.4), z], i * 8);
    }
    var corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    for (i = 0; i < 2; i++) {
      PB[i] = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, PB[i]);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_COPY);
      // stepping, drawing points and drawing the big ones all read the same buffer, in their own ways
      stepVao[i] = gl.createVertexArray();
      gl.bindVertexArray(stepVao[i]);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
      snowVao[i] = stepVao[i];
      iceVao[i] = gl.createVertexArray();
      gl.bindVertexArray(iceVao[i]);
      gl.bindBuffer(gl.ARRAY_BUFFER, PB[i]);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
      gl.vertexAttribDivisor(0, 1);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
      gl.vertexAttribDivisor(1, 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
    }
    tf = gl.createTransformFeedback();
  }
  var pxMax = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) || [1, 64])[1];

  // ================================================================== drawing
  var start = performance.now();
  function now() { return (performance.now() - start) / 1000; }
  var FOCUS = 0.95;
  var seeded = false;
  var prog = 0; // how far the haze has risen: 0 the room alone, 1 the haze alone
  var BAND = 0.22, AMP = 0.09; // the front's depth, and how high its billows stand

  function setAir(p, t, turb, wind, stir) {
    gl.uniform1f(p.u("uT"), t);
    gl.uniform1f(p.u("uTurb"), turb);
    gl.uniform1f(p.u("uWind"), wind);
    gl.uniform1f(p.u("uWs"), WS);
    gl.uniform1f(p.u("uChurn"), churn);
    gl.uniform1f(p.u("uStK"), stir);
    gl.uniform2f(p.u("uWd"), WD[0], WD[1]);
    gl.uniform4fv(p.u("uGu"), GU);
    gl.uniform4fv(p.u("uVo"), VO);
    gl.uniform4fv(p.u("uSt"), ST);
  }
  function frontAt(p) {
    var lo = -AMP - 0.55 * BAND - 0.03;
    var hi = 1 + AMP + 1.65 * BAND + 0.03;
    var e = p * p * (3 - 2 * p);
    return lo + (hi - lo) * e;
  }
  var cur = 0;
  var relaxDt = 0, relaxN = 0;
  function simStep(t, dt, init) {
    gl.bindVertexArray(quadVao);
    gl.disable(gl.BLEND);
    gl.useProgram(simP);
    setAir(simP, t, 1, 1, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, D[cur]);
    gl.uniform1i(simP.u("D"), 0);
    gl.uniform2f(simP.u("uSR"), simW, simH);
    gl.uniform4f(simP.u("uDom"), dom[0], dom[1], dom[2], dom[3]);
    gl.uniform1f(simP.u("uDt"), dt);
    var relax = 1 - Math.exp(-dt / 6);
    if (T_SIM && !init) {
      // (haze-sim: every third step, the pull of three)
      relaxDt += dt;
      relax = ++relaxN % 3 === 0 ? 1 - Math.exp(-relaxDt / 6) : 0;
      if (relax) relaxDt = 0;
    }
    gl.uniform1f(simP.u("uRelax"), relax);
    gl.uniform1f(simP.u("uInit"), init ? 1 : 0);
    gl.uniform1f(simP.u("uQ"), quantised ? 1 : 0);
    gl.uniform1f(simP.u("uNear"), 1);
    gl.uniform1f(simP.u("uFar"), 0.55);
    gl.uniform2f(simP.u("uShift"), shiftN, shiftF);
    gl.uniform4f(simP.u("uFr"), SW.nofront ? 9 : frontAt(prog), BAND, AMP, t);
    gl.uniform1f(simP.u("uVeil"), SW.nofront ? 0 : Math.min(1, prog / 0.25));
    gl.bindFramebuffer(gl.FRAMEBUFFER, DF[1 - cur]);
    gl.viewport(0, 0, simW, simH);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    cur = 1 - cur;
  }
  function lightPass() {
    gl.bindVertexArray(quadVao);
    gl.disable(gl.BLEND);
    gl.useProgram(lightP);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, D[cur]);
    gl.uniform1i(lightP.u("D"), 0);
    gl.uniform2f(lightP.u("uSR"), simW, simH);
    gl.uniform4f(lightP.u("uDom"), dom[0], dom[1], dom[2], dom[3]);
    gl.uniform4fv(lightP.u("uLP"), LP);
    gl.uniform4fv(lightP.u("uLC"), LC);
    gl.uniform4fv(lightP.u("uBA"), BA);
    gl.uniform4fv(lightP.u("uBB"), BB);
    if (T_EXACT) gl.uniform2fv(lightP.u("uBD"), BD);
    var ri = SW.nofront ? 0 : 1.05 * (1 - Math.min(1, Math.max(0, (prog - 0.45) / 0.55)));
    gl.uniform4f(lightP.u("uRoom"), room[0], room[1], room[2], ri);
    var g = SW.noglow ? 0 : 1;
    gl.uniform3f(lightP.u("uGlow"), 0.36 * g, 0.06 * g, 0.2 * g);
    gl.uniform3f(lightP.u("uFarTint"), 0.75, 0.62, 1.1);
    gl.uniform1f(lightP.u("uSig"), 11);
    gl.uniform1f(lightP.u("uAir"), SW.noair ? 0 : 0.15);
    gl.uniform1f(lightP.u("uSmoke"), SW.nosmoke ? 0 : 1);
    clockUniforms(lightP);
    gl.bindFramebuffer(gl.FRAMEBUFFER, LF);
    gl.viewport(0, 0, simW, simH);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    mips();
  }
  function mips() {
    gl.bindTexture(gl.TEXTURE_2D, LT);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (!ET) return;
    gl.bindTexture(gl.TEXTURE_2D, ET);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  function stepSnow(t, dt) {
    if (!NT) return;
    gl.useProgram(stepP);
    setAir(stepP, t, 1.7, 6.5, 0.15);
    gl.uniform1f(stepP.u("uDt"), dt);
    gl.uniform1f(stepP.u("uSv"), sv);
    gl.uniform1f(stepP.u("uGain"), 1);
    gl.uniform1f(stepP.u("uHold"), SW.icelook ? 1 : 0);
    gl.uniform1f(stepP.u("uA"), AR);
    gl.uniform4f(stepP.u("uBox"), -0.12, -0.12, AR + 0.12, 1.12);
    gl.bindVertexArray(stepVao[pcur]);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
    // (haze-calm: on a calm page only the flakes it draws are moved, written back in their own places; the others wait
    // where they are, out of sight, until a page draws them all)
    var first = 0, count = NT;
    if (T_CALM && calm) {
      first = NB;
      count = Math.round(NS * CALM_SNOW);
    }
    if (count <= 0) {
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.bindVertexArray(null);
      return;
    }
    if (first) gl.bindBufferRange(gl.TRANSFORM_FEEDBACK_BUFFER, 0, PB[1 - pcur], first * 32, count * 32);
    else gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, PB[1 - pcur]);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, first, count);
    gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    gl.bindVertexArray(null);
    pcur = 1 - pcur;
  }
  // (haze-footer: the rows of the screen, from its foot, hidden behind the footer's concrete; nothing is drawn there)
  var cutRows = 0;
  function cut() {
    if (!cutRows) return true;
    if (cutRows >= canvas.height) return false;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, cutRows, canvas.width, canvas.height - cutRows);
    return true;
  }
  function uncut() {
    if (cutRows) gl.disable(gl.SCISSOR_TEST);
  }
  function sharpPass(t) {
    if (!cut()) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindVertexArray(quadVao);
    gl.disable(gl.BLEND);
    gl.useProgram(sharpP);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, D[cur]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, LT);
    gl.uniform1i(sharpP.u("D"), 0);
    gl.uniform1i(sharpP.u("L"), 1);
    gl.uniform2f(sharpP.u("R"), canvas.width, canvas.height);
    gl.uniform4f(sharpP.u("uDom"), dom[0], dom[1], dom[2], dom[3]);
    gl.uniform1f(sharpP.u("uT"), t);
    gl.uniform1f(sharpP.u("uExp"), 1.5);
    gl.uniform1f(sharpP.u("uGlowK"), SW.noglow ? 0 : 1);
    gl.uniform1f(sharpP.u("uSmoke"), SW.nosmoke ? 0 : 1);
    gl.uniform3f(sharpP.u("uPaper"), 0.008, 0.008, 0.02);
    gl.uniform1f(sharpP.u("uView"), SW.density ? 1 : 0);
    gl.uniform4fv(sharpP.u("uBA"), BA);
    gl.uniform4fv(sharpP.u("uBB"), BB);
    if (T_EXACT) gl.uniform2fv(sharpP.u("uBD"), BD);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    uncut();
  }
  function drawIce(t) {
    if (!NB) return;
    // (haze-exact, haze-calm: a calm page has no big crystals to draw)
    if ((T_EXACT || T_CALM) && calm && !Math.round(NB * CALM_ICE)) return;
    if (!cut()) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(iceP);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, LT);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, ET);
    gl.uniform1i(iceP.u("L"), 1);
    gl.uniform1i(iceP.u("E"), 2);
    gl.uniform4f(iceP.u("uDom"), dom[0], dom[1], dom[2], dom[3]);
    gl.uniform2f(iceP.u("R"), canvas.width, canvas.height);
    gl.uniform1f(iceP.u("uA"), AR);
    gl.uniform1f(iceP.u("uT"), t);
    gl.uniform1f(iceP.u("uFocus"), FOCUS);
    gl.uniform1f(iceP.u("uCocB"), 0.026);
    gl.uniform1f(iceP.u("uAmt"), calm ? CALM_AMT : 1);
    gl.uniform1f(iceP.u("uCovMin"), calm ? CALM_AIR : 0);
    gl.uniform4fv(iceP.u("uLP"), LP);
    gl.uniform4fv(iceP.u("uLC"), LC);
    gl.uniform4fv(iceP.u("uBA"), BA);
    gl.uniform4fv(iceP.u("uBB"), BB);
    if (T_EXACT) gl.uniform2fv(iceP.u("uBD"), BD);
    gl.bindVertexArray(iceVao[pcur]);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, calm ? Math.round(NB * CALM_ICE) : NB);
    gl.bindVertexArray(null);
    uncut();
  }
  function drawSnow(t) {
    if (!NS) return;
    if (!cut()) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(snowP);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, ET);
    gl.uniform1i(snowP.u("E"), 2);
    gl.uniform4f(snowP.u("uDom"), dom[0], dom[1], dom[2], dom[3]);
    gl.uniform2f(snowP.u("R"), canvas.width, canvas.height);
    gl.uniform1f(snowP.u("uA"), AR);
    gl.uniform1f(snowP.u("uT"), t);
    gl.uniform1f(snowP.u("uFocus"), FOCUS);
    gl.uniform1f(snowP.u("uCoc"), 6);
    gl.uniform1f(snowP.u("uAmt"), calm ? 3.2 * CALM_AMT : 3.2);
    gl.uniform1f(snowP.u("uCovMin"), calm ? CALM_AIR : 0);
    gl.uniform1f(snowP.u("uPxMax"), pxMax);
    gl.uniform1f(snowP.u("uDpr"), sharpScale);
    gl.uniform3f(snowP.u("uCold"), 0.1, 0.115, 0.145);
    gl.uniform4fv(snowP.u("uBA"), BA);
    gl.uniform4fv(snowP.u("uBB"), BB);
    if (T_EXACT) gl.uniform2fv(snowP.u("uBD"), BD);
    gl.bindVertexArray(snowVao[pcur]);
    gl.drawArrays(gl.POINTS, NB, calm ? Math.round(NS * CALM_SNOW) : NS);
    gl.bindVertexArray(null);
    uncut();
  }
  // (haze-calm: the screen emptied, where the haze would be drawn and there is none)
  function clearScreen() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  // ---------- the scroll ----------
  // How far the haze has risen: none until a fifth of the way down the first screen, all of it just past the first
  // screen. It follows the scroll a moment behind, so even a fling shows it rise (or sink).
  var START = 0.18, SPAN = 0.85;
  function wanted() {
    if (SW.front !== undefined && SW.front !== true) return Math.max(0, Math.min(1, SW.front));
    var v = (scrollY / innerHeight - START) / SPAN;
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }
  var sv = 0; // the page's scroll speed (screen heights a second, smoothed; down is +)
  var shiftN = 0, shiftF = 0; // how far the haze is carried up by it this step
  var lastY = scrollY;
  var churn = 1;

  var raf = 0;
  var lastTs = 0;
  var simAt = -1;
  var shown = -1;
  var drawnStill = false;
  function seed(t) {
    // the haze as it would be after a few seconds of air, and the snow spread through it
    shiftN = shiftF = 0;
    var steps = phone ? 60 : 90;
    for (var i = 0; i <= steps; i++) {
      var ti = t - (steps - i) / 30;
      weather(ti);
      simStep(ti, 1 / 30, i === 0);
    }
    for (i = 0; i < (phone ? 90 : 150); i++) stepSnow(t - 5 + i / 30, 1 / 30);
    seeded = true;
  }
  // (haze-seed: the start in two parts. The snow: a second and a half of air in fifteen steps (the flakes start spread
  // evenly through the air; this only brings them up to its pace). The haze: the same three seconds as seed(), done
  // when it is first drawn, and never in the room's first frames, in which the room times the GPU to choose its pace.)
  var snowWarm = false, simWarm = false;
  var roomSince = 0, roomFrames = 0;
  function warmSnow(t) {
    for (var i = 0; i < 15; i++) stepSnow(t - 1.5 + i / 10, 0.1);
    snowWarm = true;
  }
  function warmSim(t) {
    shiftN = shiftF = 0;
    var steps = phone ? 60 : 90;
    for (var i = 0; i <= steps; i++) {
      var ti = t - (steps - i) / 30;
      // (the weather only runs forward: once it has begun, the warm-up is in the air as it is now)
      if (ti > lastWeather) weather(ti);
      simStep(ti, 1 / 30, i === 0);
    }
    simWarm = true;
  }
  // the room's first dozen frames (its first frames time the GPU; a fixture loads after them), or two seconds
  function roomStarting() {
    return roomSince > 0 && roomFrames < 12 && performance.now() - roomSince < 2000;
  }
  // (haze-calm: where only the snow shows: a calm page at its top in winter, with no beam lit)
  function calmTop() {
    return T_CALM && calm && hasSnow && prog === 0 && !lit && !SW.nofront && !SW.density && !SW.trails;
  }
  // (haze-footer) The footer's concrete hides what is behind it once its picture is in (the photograph, or the lit
  // slab once it has faded in over it): not while it slides in with a page, nor while one picture fades into the other.
  var footerEl = null, footerLit = null, footerSince = 0;
  function footerCut() {
    if (!footerEl || !root.classList.contains("has-room") || root.classList.contains("is-travelling")) return 0;
    var on = footerEl.classList.contains("is-stone-lit");
    var at = performance.now();
    if (on !== footerLit) {
      footerLit = on;
      footerSince = at;
    }
    if (at - footerSince < 900) return 0;
    // (two pixels under its top edge)
    var top = footerEl.getBoundingClientRect().top + 2;
    var h = canvas.clientHeight || H;
    if (top >= h) return 0;
    return Math.min(canvas.height, Math.round((h - Math.max(0, top)) * (canvas.height / h)));
  }

  // One frame's drawing, for frame() below and __haze.measure(): 0 when a still frame has nothing new to draw, 1 for
  // the snow alone (?haze=trails), 2 for the whole frame.
  var lightAt = -1;
  function paint(t, dts, still, redo, top) {
    if (still ? redo : simAt < 0 || t - simAt >= 1 / 31) {
      var sdt = still ? 0 : simAt < 0 ? 1 / 30 : Math.min(t - simAt, 0.1);
      // (the scroll carries the haze up a little: it is deep behind the page)
      shiftN = still ? 0 : Math.max(-0.05, Math.min(0.05, sv * 0.16 * sdt));
      shiftF = still ? 0 : Math.max(-0.03, Math.min(0.03, sv * 0.07 * sdt));
      if (!still) weather(t);
      if (prog < 1 && t - roomAt > 0.5) {
        roomAt = t;
        readRoom();
      }
      if (!top) {
        simStep(t, sdt, false);
        lightPass();
        lightAt = t;
      } else if (still || lightAt < 0 || Math.abs(t - lightAt) >= 0.2) {
        // (haze-calm: no haze to carry along; the lamps' light in the clear air, five times a second)
        lightPass();
        lightAt = t;
      }
      simAt = t;
    }
    if (!still) stepSnow(t, dts);
    else if (!redo) return 0;
    if (SW.trails && trailed) {
      drawSnow(t);
      drawIce(t);
      return 1;
    }
    trailed = !!SW.trails;
    if (top) {
      clearScreen();
      drawSnow(t);
      return 2;
    }
    sharpPass(t);
    if (hasSnow) {
      drawIce(t);
      drawSnow(t);
    }
    return 2;
  }

  var dirty = true;
  var wasUp = false;
  var idle = false; // (haze-idle: no frame asked for until something wakes it)
  var lastRaf = 0;
  var calls = 0, draws = 0;
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    idle = false;
    calls++;
    var travelling = T_TRAVEL && root.classList.contains("is-travelling");
    if (T_SEED && root.classList.contains("has-room")) {
      if (!roomSince) roomSince = performance.now();
      roomFrames++;
    }
    var dts = lastTs ? Math.min((ts - lastTs) / 1000, 0.1) : 1 / 60;
    // (haze-travel: while frames are skipped the bank still follows the scroll at its own pace)
    var ets = travelling && lastRaf ? Math.min((ts - lastRaf) / 1000, 0.1) : dts;
    lastRaf = ts;
    var want = wanted();
    if (reduce || SW.front !== undefined) prog = want;
    else {
      prog += (want - prog) * (1 - Math.exp(-ets / 0.2));
      if (Math.abs(want - prog) < 0.002) prog = want;
    }
    if (prog > 0.45 !== wasUp) {
      wasUp = prog > 0.45;
      pick();
    }
    // (only with the room: without it the page keeps its flat layout, which the haze has no place in)
    var active = (prog > 0 || (calm && hasSnow)) && (document.documentElement.classList.contains("has-room") || !!SW.force);
    var full = active && prog >= (T_SNAP ? 0.985 : 1) && !SW.nofront;
    if (document.documentElement.classList.contains("haze-full") !== full) document.documentElement.classList.toggle("haze-full", full);
    if (!active) {
      if (shown !== false) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        canvas.style.opacity = "0";
        shown = false;
      }
      lastTs = ts;
      // (haze-idle: nothing to draw, and nothing will be until the scroll, the room or the page changes)
      if (T_IDLE && prog === want) sleep();
      return;
    }
    // up to 60 frames a second for the beams and snow; the haze 30 (haze-travel: all of it 30 while travelling)
    if (lastTs && ts - lastTs < (travelling ? 1000 / 31 : 1000 / 62)) return;
    lastTs = ts;
    var still = reduce || SW.still || SW.t !== undefined;
    var t = SW.t !== undefined ? SW.t : reduce || SW.still ? 14 : now();
    var dy = (scrollY - lastY) / innerHeight;
    lastY = scrollY;
    var v = dy / dts;
    sv += (Math.max(-3, Math.min(3, v)) - sv) * (1 - Math.exp(-dts / 0.12));
    spring += (Math.max(-1, Math.min(1, v * 0.5)) - spring) * (1 - Math.exp(-dts / 0.5));
    churn = 1 + Math.min(0.6, Math.abs(sv) * 0.4);
    fade = Math.pow(0.93, dts * 30);
    if (!made || dirty) {
      dirty = false;
      if (size()) drawnStill = false;
    }
    lamps(t);
    beams(t);
    cutRows = T_FOOTER ? footerCut() : 0;
    if (!seeded) {
      readRoom();
      if (T_SEED) {
        seeded = true;
        snowWarm = simWarm = false;
      } else seed(t);
    }
    var top = calmTop();
    if (T_SEED) {
      if (!snowWarm) warmSnow(t);
      if (!top && !simWarm) {
        if (roomStarting()) return;
        warmSim(t);
      }
    }
    var drawn = paint(t, dts, still, !drawnStill || prog !== lastProg, top);
    if (drawn < 2) {
      // (haze-idle: a still frame already drawn, which only the scroll changes)
      if (!drawn && T_IDLE && prog === want) sleep();
      return;
    }
    lastProg = prog;
    drawnStill = still;
    draws++;
    if (shown !== true) {
      canvas.style.opacity = "1";
      shown = true;
    }
    if (readout) readout.textContent = "haze " + prog.toFixed(2) + "  sv " + sv.toFixed(2) + "  gusts " + gusts.length + "  eddies " + vorts.length + "  " + simW + "x" + simH + (quantised ? " 8bit" : " 16bit") + "  snow " + NS + "+" + NB + (top ? "  calm top" : "") + (cutRows ? "  cut " + cutRows : "") + (TRY[0] ? "  try " + TRY.join(",") : "");
  }
  var lastProg = -1;
  var trailed = false;
  var roomAt = -1;
  function sleep() {
    cancelAnimationFrame(raf);
    raf = 0;
    idle = true;
  }
  function wake() {
    if (!idle) return;
    idle = false;
    lastTs = 0;
    if (!document.hidden) raf = requestAnimationFrame(frame);
  }
  function run() {
    cancelAnimationFrame(raf);
    lastTs = 0;
    idle = false;
    if (!document.hidden) raf = requestAnimationFrame(frame);
  }
  document.addEventListener("visibilitychange", run);
  addEventListener("resize", function () {
    dirty = true;
    drawnStill = false;
    wake();
  });
  if (T_IDLE) {
    addEventListener("scroll", wake, { passive: true });
    new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ["class"] });
  }
  canvas.addEventListener("webglcontextlost", function (e) {
    e.preventDefault();
    cancelAnimationFrame(raf);
    document.removeEventListener("visibilitychange", run);
    document.documentElement.classList.remove("haze-full");
    canvas.remove();
  });

  // ---------- checking (?haze=debug) ----------
  // Each timing draws back to back and waits for the GPU after every draw (a pixel of the screen read back), so what
  // the GPU spends shows, not only what is asked of it. Under the trials switched on (?try=...), as the page draws now.
  var readout = null;
  if (SW.debug) {
    readout = document.createElement("div");
    readout.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:99999;font:11px/1.3 monospace;color:#9ef;background:rgba(0,0,0,.6);padding:4px 6px;pointer-events:none";
    document.body.appendChild(readout);
    var px = new Uint8Array(4);
    var sync = function () {
      // (from the screen: a 16-bit target can't be read back as bytes, and reading one quietly fails to wait)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    };
    // (each: waited for after every draw, as frames are; else n drawn back to back and waited for once, for the parts)
    var time = function (n, fn, each) {
      sync();
      var t0 = performance.now();
      for (var i = 0; i < n; i++) {
        fn(i);
        if (each) sync();
      }
      if (!each) sync();
      return +((performance.now() - t0) / n).toFixed(3);
    };
    var keep = function () {
      var k = [simAt, lightAt, lastWeather, roomAt];
      return function () {
        simAt = k[0];
        lightAt = k[1];
        lastWeather = k[2];
        roomAt = k[3];
      };
    };
    window.__haze = {
      // ms per frame of the screen at 60 a second, n of them (60 if not given), each drawn as this page draws them now
      // (its own step and light at 30, or 5 at a calm page's top with haze-calm; every other frame not drawn at all
      // while travelling with haze-travel): a whole second's worth by default
      measure: function (n) {
        n = n || 60;
        var back = keep(), t0 = now() + 1, top = calmTop();
        var half = T_TRAVEL && root.classList.contains("is-travelling");
        var ms = time(n, function (i) {
          if (half && i % 2) return;
          paint(t0 + i / 60, 1 / 60, false, true, top);
        }, true);
        back();
        return ms;
      },
      // each part alone, 30 times back to back: ms each time; and `wait`, what measure()'s wait after a frame costs alone
      parts: function () {
        var back = keep(), t = now(), r = {};
        r.wait = time(30, function () {}, true);
        r.sim = time(30, function () { simStep(t, 1 / 30, false); });
        r.light = time(30, function () { lightPass(); });
        r.mips = time(30, mips);
        r.step = time(30, function () { stepSnow(t, 1 / 60); });
        r.sharp = time(30, function () { sharpPass(t); });
        r.ice = time(30, function () { drawIce(t); });
        r.snow = time(30, function () { drawSnow(t); });
        r.clear = time(30, clearScreen);
        back();
        r.calmTop = calmTop();
        r.cutRows = cutRows;
        r.trials = TRY.filter(Boolean);
        return r;
      },
      // the start's warm-up, once each (it starts the haze and snow again): all of it as now, and haze-seed's two parts
      warmup: function () {
        var t = now(), r = {};
        r.seed = time(1, function () { seed(t); }, true);
        r.warmSnow = time(1, function () { warmSnow(t); }, true);
        r.warmSim = time(1, function () { warmSim(t); }, true);
        return r;
      },
      // What the haze's own layer (no snow, no crystals) puts on the screen as the page draws it now: how many pixels
      // show anything at all, how many are solid, the brightest value and the lowest alpha, and the rows from the top
      // where anything shows. To check that a part left out was drawing nothing, or that the bank hides the room.
      peek: function () {
        var c = cutRows;
        cutRows = 0;
        sharpPass(now());
        cutRows = c;
        var w = canvas.width, h = canvas.height, b = new Uint8Array(w * h * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b);
        var r = { pixels: w * h, showing: 0, solid: 0, maxRGB: 0, minA: 255, rows: null };
        var top = -1, bottom = -1;
        for (var i = 0; i < b.length; i += 4) {
          var m = Math.max(b[i], b[i + 1], b[i + 2], b[i + 3]);
          if (b[i + 3] === 255) r.solid++;
          if (b[i + 3] < r.minA) r.minA = b[i + 3];
          if (m > 0) {
            r.showing++;
            r.maxRGB = Math.max(r.maxRGB, b[i], b[i + 1], b[i + 2]);
            var row = h - 1 - Math.floor(i / 4 / w);
            if (top < 0 || row < top) top = row;
            if (row > bottom) bottom = row;
          }
        }
        if (top >= 0) r.rows = [top, bottom];
        return r;
      },
      // this moment drawn again as a still (the haze not moved on, the room's colours read again), and the picture of
      // it: for comparing two ways of drawing the same frame, apart from the room and the page
      grab: function () {
        readRoom();
        paint(SW.t !== undefined ? SW.t : now(), 1 / 60, true, true, calmTop());
        return canvas.toDataURL("image/png");
      },
      size: function () { return [canvas.width, canvas.height, simW, simH, NS, NB, quantised ? 8 : 16]; },
      // (frames: how many times the haze has been called on since the page opened, 0 a second while it sleeps under
      // haze-idle; draws: how many of them drew; read twice, a second apart, to see their rates)
      state: function () { return { prog: prog, sv: sv, gusts: gusts.length, vorts: vorts.length, frames: calls, draws: draws, idle: idle, calmTop: calmTop(), cutRows: cutRows }; },
    };
  }

  scan();
  run();
})();
