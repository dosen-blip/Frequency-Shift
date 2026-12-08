import type * as THREE from "three";
import type { Fixture, FixturePlace, FixtureRoom, FixtureThree, FixtureWorld } from "./scene";
import type { Beam, Vec3 } from "./show";

// The Events page's sign: a real mirror ball, hung in the laser room in front of the wall where every other page has
// its neon (rooms.ts `events`), on a rod from the ceiling.
//
// It is in the room, not on the page: drawn by the room's own renderer over every frame the screen is shown, with
// the room's camera at that moment (see scene.ts Fixture), so it moves with the wall as the page scrolls and as the
// camera travels between pages, and turns smoothly however often the room itself is drawn. No second canvas.
//
//  - The model is Gabriel's first one (the practice site's): a dark ball covered in rings of real, chunky square
//    mirror tiles with thickness and gaps between them, each set a little askew and turned a little in its own plane,
//    so the rows are slightly irregular, the outline is rough and every tile catches the light at its own angle; a
//    metal cap on top and a thin rod up to the ceiling. It is drawn as geometry into a small target of its own, with
//    four samples to a pixel so its edges are clean (the room draws without them), and laid over the room's frame.
//  - Each tile reflects this room: the club air in the room's two laser colours, a silver haze, its small lights and
//    a few white-hot ones, strips of neon, the wet floor, the light on the wall behind the ball, the room's own laser
//    beams as they play, and two pin spots aimed at it, a pink and a cyan, each lighting a patch of it. A tile turned
//    to send a pin spot or a hot light into the eye flashes white for the moment it takes to pass, with a soft round
//    glare, and the whole ball glows softly round its outline. No stars, no streaks.
//  - What a mirror ball is for: every tile a pin spot lights throws a spot of that spot's colour. The spots are in
//    the room's own scene, laid on the wall and the floor where the reflected light lands, stretched where it lands
//    at a slant and fainter the further it spreads, so they sweep the room as the ball turns (and race when it is
//    flung), lit through the room's haze and bloom like the rest of it; they stay on this page's bay of the wall.
//  - Every few seconds (unevenly) one of the room's lasers swings onto the ball, lands on it for a second or two and
//    swings off or dies: the tiles it lands on flare in its colour, a soft bloom where it lands, and a spray of thin
//    rays off the tiles it lights, split a little into the room's colours, which sweep round as the ball turns. The
//    laser and its rays are beams of the room's own show (scene.ts Fixture beams), so they show in its haze and land
//    as spots. (See "a laser strikes it now and then"; testing: ?ball-hit, ?ball-hit=hold.)
//  - It is heavy: it turns slowly on its motor, and a fling spins it up, after which the air and the motor's drag
//    bring it back down to its own pace over several seconds (worked out in small steps, so it is the same at any
//    frame rate). Grabbing it stops it; dragging along it spins it under the hand. A hard push sets it swinging
//    gently on its rod, a swing that dies away slowly and turns a little with the spin. Its shaft is a hair off
//    true, as a real one is, so it wobbles as it turns. Spun fast, it is drawn several times over the moment the
//    shutter is open, so it smears instead of strobing.
//  - Mouse: grab it and fling. Touch: a sideways drag on it spins it; a drag up or down still scrolls the page. Only
//    where the page has nothing of its own under the pointer (no link, no button, no text box): it never takes a
//    click from the page. It is decoration: the band it hangs in is hidden from screen readers, and it takes no
//    focus. With reduced motion it holds still until it is turned by hand (the room itself isn't shown then).
//
// Trials, for judging what each costs in looks against what it saves (?try=name,name or ?try=all; off, the ball is
// exactly as above). The address is read here rather than through try.ts, so this stays a file with no imports.
//  - ball-exact: the same picture for less work. The ball's turn is worked out once a frame, as one matrix, for the
//    shaders and for finding its flashing tiles and the tiles a laser lands on (those measured in the ball's own
//    space, the back half of it passed over first); the rod's soft fringe isn't shaded where it is empty; the spots a
//    laser's rays throw are only drawn while one is on the ball; the glow's empty corners skip the glare.
//  - ball-core: the dark ball under the tiles is one flat colour, so it gets a shader of its own that only gives that,
//    and is drawn after the tiles, so that what the tiles cover of it is never shaded.
//  - ball-hot: what a tile sees of the hot lights is looked up among the few listed near where it looks (the same
//    lists that find its flashes), not in all 96 of them.
//  - ball-tiles: the tiles have no back (it faces into the ball and is never seen), and a tile turned well away from
//    the eye (some seventeen degrees past the ball's outline, so all of it is hidden behind the ball) skips the room.
//  - ball-edges: a tile's thin glass edge (a fifth as bright as its face, a sliver wide) sees the club's air, the
//    floor, the wall and the pin spots, but not the small and hot lights or the beams.
//  - ball-rays: a laser's strike splits fewer rays: the room's other colour off the four brightest (on a phone, off the
//    brightest), the white off one.
//  - ball-stop: a laser's rays end where they have left the screen and their glow with them, not 40 units on.
//  - ball-reach and ball-near are the room's (scene.ts, binBeams), for the strike's rays above all: a dim beam is
//    looked for less far round it, and a beam running on past the eye no longer marks the whole screen.
const TRY = new URLSearchParams(location.search).get("try")?.split(",") ?? [];
const tried = (n: string) => TRY.includes(n) || TRY.includes("all");
const EXACT = tried("ball-exact");
const CORE_ONLY = tried("ball-core");
const HOT_NEAR = tried("ball-hot");
const OPEN = tried("ball-tiles");
const EDGES = tried("ball-edges");
const RAYS = tried("ball-rays");
const STOP = tried("ball-stop");
// (around what a tile's glass edge doesn't see, with ball-edges)
const E0 = EDGES ? "\n#ifndef EDGE\n" : "";
const E1 = EDGES ? "\n#endif\n" : "";

/** the tile grid: rings of tiles from pole to pole */
const RINGS = 26;
const STEP = Math.PI / RINGS;
/** a tile's side, as a share of the grid's pitch (the rest is the gap), and its thickness (the ball's radius is 1) */
const TILE = 0.9;
const THICK = 0.02;
/** the dark ball under the tiles */
const CORE = 0.985;
/** the ball's diameter, as a share of its box on the page, and how far below the box's middle it hangs (box heights) */
const FILL = 1;
const DROP = 0.09;
/** how far its middle hangs in front of the wall, in its own radii */
const OFF_WALL = 2.2;
/** its own pace on its motor (radians a second: a turn in about 22 seconds) */
const IDLE = 0.28;
/** the fastest a hand can fling it (radians a second: about two turns a second) */
const MAX_SPIN = 13;
/** the swing on its chain: period (s) and damping ratio (a push dies away over about ten seconds) */
const SWING_T = 2.6;
const SWING_DAMP = 0.045;
/** the shaft's tilt off true (radians): the wobble as it turns */
const WOBBLE = 0.012;
/** the pin spots: where they hang (from the ball, in its radii), their colour, how hot; their size (radians) */
const LAMPS: { at: [number, number, number]; color: [number, number, number] }[] = [
  { at: [-6.5, 3.6, 4.4], color: [1, 0.36, 0.76] },
  { at: [6.8, 1.55, 3.9], color: [0.3, 0.82, 1] },
];
/** the pin spot as a mirror shows it (radians): its white-hot lamp, and the glare of its lens round that */
const LAMP_HOT = 0.05;
const LAMP_GLARE = 0.1;
/** and the haze its beam lights, round it (radians) */
const LAMP_HAZE = 0.22;
/** how wide each pin spot's beam is where it meets the ball (in its radii): it lights a patch, not the whole ball */
const LAMP_BEAM = 0.75;
/** how fast a spot opens up with distance (radians): the pin spot's lens seen from a tile */
const SPOT_SPREAD = 0.014;
const GLINTS = 12;
/** the brightest of the club's small lights (heads pointing this way, a strobe's lens): few, white-hot in a tile */
const HOT = 96;
/** the hot lights by direction: a grid of cells over the directions round the ball (see hotNear) */
const HOT_LAT = 10;
const HOT_LON = 20;
/** the room's beams the ball reflects, at most (the first of them: the show's own, before the page's rigs) */
const BEAMS = 16;
/** how bright the ball is drawn, and how much it glows round its outline */
const EXPOSURE = 2.5;
const GLOW = 0.32;
/**
 * A laser striking the ball now and then (see Hits): the gaps between strikes (seconds, uneven), how often one
 * follows close on another, how wide a patch of the ball it lights (radii), and how many tiles of it send a ray
 * off (fewer on a phone). Where its beam comes from: out in the room, off the screen, in front of the ball and
 * above or to the side of it (in the ball's radii from it), a different one each time.
 */
const HIT = { gap: [3, 8], double: 0.22, patch: 0.2, rays: 10, raysPhone: 7 };
const SOURCES: [number, number, number][] = [
  [-8.5, -4, 5.5],
  [9, -3.5, 5],
  [-6.5, 6.5, 6.5],
  [7, 7, 6],
  [-10, 1.5, 7.5],
  [10, 2.5, 7],
  [2, 8, 7.5],
];
/** the beams drawn again over the ball where they cross in front of it: the laser and its rays */
const SEGS = 24;

type Tiles = {
  count: number;
  /** per tile: where it sits (its middle, on the unit sphere), its face's normal, how well it reflects */
  centre: Float32Array;
  normal: Float32Array;
  refl: Float32Array;
  /** its placing (16 a tile, as an instance matrix) and its look: reflectance, brightness, warmth, coolness */
  matrix: Float32Array;
  look: Float32Array;
};

/** a small seeded random, so the ball is the same ball on every visit */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The tiles, as Gabriel laid them out: rings from pole to pole, each ring as many as fit round it, every other ring
 * half a tile along; each tile turned from facing +z to face out from its place (the shortest turn there, so tiles in
 * different places sit at different angles in their own plane), then set askew by up to about two and a half degrees
 * either way and turned up to about eight and a half in its own plane. (Seeded, so the ball is the same on every visit.)
 */
function makeTiles(T: FixtureThree): Tiles {
  const rand = seeded(1404);
  const counts = Array.from({ length: RINGS }, (_, i) => Math.max(4, Math.round((Math.PI * 2 * Math.cos(-Math.PI / 2 + STEP * (i + 0.5))) / STEP)));
  const count = counts.reduce((a, b) => a + b, 0);
  const centre = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const refl = new Float32Array(count);
  const matrix = new Float32Array(count * 16);
  const look = new Float32Array(count * 4);
  const n = new T.Vector3();
  const face = new T.Vector3();
  const q = new T.Quaternion();
  const tilt = new T.Quaternion();
  const e = new T.Euler();
  const m = new T.Matrix4();
  const one = new T.Vector3(1, 1, 1);
  const z = new T.Vector3(0, 0, 1);
  let k = 0;
  for (let i = 0; i < RINGS; i++) {
    const lat = -Math.PI / 2 + STEP * (i + 0.5);
    for (let j = 0; j < counts[i]; j++) {
      const lon = (j / counts[i]) * Math.PI * 2 + (i % 2) * (Math.PI / counts[i]);
      n.set(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
      q.setFromUnitVectors(z, n);
      e.set((rand() - 0.5) * 0.09, (rand() - 0.5) * 0.09, (rand() - 0.5) * 0.3);
      q.multiply(tilt.setFromEuler(e));
      m.compose(n, q, one);
      m.toArray(matrix, k * 16);
      centre.set([n.x, n.y, n.z], k * 3);
      face.copy(z).applyQuaternion(q);
      normal.set([face.x, face.y, face.z], k * 3);
      // silvering varies a little (Gabriel's tiles were 82 to 100% bright), and a few tiles have gone dull
      const dull = rand() < 0.035;
      refl[k] = dull ? 0.45 + rand() * 0.15 : 0.86 + rand() * 0.12;
      look.set([refl[k], 0.82 + rand() * 0.18, rand(), rand()], k * 4);
      k++;
    }
  }
  return { count, centre, normal, refl, matrix, look };
}

/** the hot lights: directions round the ball (in the room, in front of the wall and above the floor), sizes, colours */
function makeHot() {
  const rand = seeded(77);
  const dir = new Float32Array(HOT * 4);
  const col = new Float32Array(HOT * 3);
  for (let i = 0; i < HOT; i++) {
    let x = 0;
    let y = 0;
    let z = 0;
    do {
      const lat = -0.12 + rand() * 1.35;
      const lon = (rand() - 0.5) * Math.PI * 2.2;
      x = Math.cos(lat) * Math.sin(lon);
      y = Math.sin(lat);
      z = Math.cos(lat) * Math.cos(lon);
    } while (z < -0.15);
    dir.set([x, y, z, 0.017 + rand() * 0.013], i * 4);
    const pick = rand();
    const c = pick < 0.5 ? [1, 0.95, 0.9] : pick < 0.76 ? [1, 0.1, 0.55] : [0.1, 0.75, 1];
    const strength = 5 + rand() * 7;
    col.set(c.map((v) => v * strength), i * 3);
  }
  return { dir, col };
}

// ---------------------------------------------------------------------------------------------- shaders

const COMMON = /* glsl */ `
#define PI 3.14159265
#define TAU 6.2831853
uniform mat3 uSwing;   // the shaft's lean on its swinging chain (ball's own axes to the world, before the spin)
uniform mat3 uWob;     // the grid's tilt off the shaft
vec3 rotY(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
// the ball's own axes, turned by phi on its shaft, to the world and back
${EXACT ? "uniform mat3 uBall;\nvec3 toWorld(vec3 l, float phi){ return uBall * l; }" : "vec3 toWorld(vec3 l, float phi){ return uSwing * rotY(uWob * l, phi); }"}
vec3 toBall(vec3 w, float phi){ return transpose(uWob) * rotY(transpose(uSwing) * w, -phi); }
// the pin spots are narrower than the ball: each lights a patch of it (its beam, uLampR wide, aimed at uAim)
uniform vec3 uAim;
uniform float uLampR;
float lampOn(vec3 P, vec3 lamp){
  vec3 axis = normalize(uAim - lamp);
  float off = length(cross(P - lamp, axis));
  return 1. - smoothstep(uLampR * .72, uLampR, off);
}
`;

const NEUTRAL = /* glsl */ `// the room's own tone mapping (Khronos neutral), so the ball lands in the frame as the room does
vec3 neutral(vec3 c){
  float x = min(c.r, min(c.g, c.b));
  c -= x < .08 ? x - 6.25 * x * x : .04;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < .76) return c;
  float np = 1. - .0576 / (peak - .52);
  c *= np / peak;
  return mix(c, vec3(np), 1. - 1. / (.15 * (peak - np) + 1.));
}
`;

// The small lights round a club (heads on the truss, the bar, an exit sign, the rigs' own lenses, phones): a layer
// of cells over the directions round the ball, nx across by ny high, a light in some of them, most overhead and
// along the walls and none down on the floor; white, pink, cyan, a few violet. A tile turned to one shows it whole,
// so as the ball turns they come and go tile by tile: its sparkle. (A light sits well inside its cell, so the four
// cells nearest the direction are all that can show one.)
// (Its words are out here rather than in the shader's text, as are a few others below, so the module stays small.)
const POINTS = /* glsl */ `vec3 points(vec3 r, float nx, float ny, float size, float bright, float keep, float seed){
  float lat = asin(clamp(r.y, -1., 1.));
  float lon = atan(r.x, r.z);
  vec2 cell = floor(vec2(lon / TAU * nx, (lat / PI + .5) * ny) - .5);
  vec3 c = vec3(0.);
  for (int y = 0; y <= 1; y++){
    for (int x = 0; x <= 1; x++){
      vec2 id = vec2(mod(cell.x + float(x), nx), cell.y + float(y));
      vec3 h = hash3(id + seed);
      vec2 pc = id + .25 + .5 * h.xy;
      float plat = (pc.y / ny - .5) * PI;
      if (h.z > keep * (.5 + .5 * smoothstep(-.25, .5, plat)) || plat < -.3) continue;
      float plon = pc.x / nx * TAU;
      vec3 pd = vec3(cos(plat) * sin(plon), sin(plat), cos(plat) * cos(plon));
      float a2 = 2. * max(0., 1. - dot(r, pd));
      float sz = size * (.7 + .6 * h.x);
      float pick = fract(h.z * 13.7 + h.y * 3.1);
      vec3 tint = pick < .32 ? vec3(1., .08, .52) : pick < .6 ? vec3(.08, .74, 1.) : pick < .66 ? vec3(.62, .3, 1.) : vec3(1., .96, .92);
      c += tint * exp(-a2 / (sz * sz)) * bright * (.35 + 1.65 * fract(h.z * 7.13 + h.x));
    }
  }
  return c;
}
`;

// What a mirror on the ball sees: the room round it. Used by the tiles, the cap and the rod.
//
// The pin spots, where their beams fall on the ball: the lamp itself, white-hot (a tile that sends it into the eye
// flashes), the glare of its lens round it, and the haze its beam lights on the way, which a good many tiles of the
// patch it lights catch at any moment, each a little differently: the patch twinkles.
//
// The room's beams: the nearest the ray passes each one, against how wide it looks (seen from the ball's middle, so
// a tile shows a beam whole or not at all, as a small flat mirror does, not a line running across its neighbours).
const ENV = /* glsl */ `
uniform vec3 uC;
uniform float uR;
uniform vec3 uLampP[2];
uniform vec3 uLampC[2];
uniform vec3 uAirA, uAirB;      // the room's air either side, lit by its lasers
uniform vec3 uSilver;           // the room's own dim light on everything, as a mirror shows it: silver
uniform sampler2D uHot;         // the hot lights: a row of direction and size (radians), a row of colour at strength
uniform vec3 uHalo;             // the light on the wall behind the ball
uniform float uWallZ, uFloorY, uExposure;
uniform int uBeamN;             // the room's beams (the first few, copied over each frame of the room)
uniform vec4 uBeamO[${BEAMS}];
uniform vec4 uBeamD[${BEAMS}];
uniform vec4 uBeamC[${BEAMS}];

vec3 hash3(vec2 p){
  vec3 q = vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)));
  return fract(sin(q) * 43758.5453);
}
${POINTS}// billows in the haze: where it is lit and where it isn't, across the room's directions
float billows(vec3 r){
  return .5 + .5 * sin(r.x * 6.7 + sin(r.y * 4.9 + r.z * 2.3) * 1.8) * sin(r.z * 5.9 - r.y * 3.7 + 1.3 + sin(r.x * 3.1));
}

// the room as a mirror at P sees it, looking along r
vec3 air(vec3 r){
  // the club's air, in the lasers' two colours by turns round the room, brightest along the horizon, dark overhead
  float az0 = atan(r.x, r.z);
  vec3 a = mix(uAirA, uAirB, smoothstep(-.7, .7, sin(az0 * 1.7 + .9) + .35 * sin(az0 * 4.3 + r.y * 5.)));
  float band = exp(-abs(r.y - .04) * 3.2);
  float n = billows(r);
  // the haze lit by the lasers, in billows of their colours; and the room's own dim light: a neutral grey, uneven
  vec3 c = a * (.1 + band * .85) * (.3 + 1.4 * n) + uSilver * (.3 + .9 * band) * (.12 + 1.8 * n * n);
  // strips of neon round the room, out of sight of the page, for the tiles to turn through
  float az = atan(r.x, r.z);
  float strips = 0.;
  for (int k = 0; k < 7; k++){
    float at = -2.6 + float(k) * .87;
    float w = .018 + .012 * fract(float(k) * .37);
    strips += smoothstep(w, w * .35, abs(az - at)) * smoothstep(-.35, -.05, r.y) * smoothstep(.55, .2, r.y) * (.35 + .65 * fract(float(k) * .61));
  }
  c += mix(uAirA, uAirB, step(0., az)) * strips * 3.;
  return c;
}
vec3 environment(vec3 P, vec3 r){
  // (below the horizon, the wet floor mirrors the room above it: the same room, looked at upside down)
  vec3 ra = vec3(r.x, abs(r.y), r.z);
  vec3 c = air(ra)${E0} + points(ra, 44., 22., .016, 2.6, .58, 0.) + points(ra, 96., 48., .008, 1.5, .5, 17.)${E1};${E0}
${HOT_NEAR ? `  int row = int(clamp(floor((asin(clamp(ra.y, -1., 1.)) / PI + .5) * ${HOT_LAT}.), 0., ${HOT_LAT - 1}.)) * ${HOT_LON} + int(mod(floor((atan(ra.x, ra.z) / TAU + .5) * ${HOT_LON}.), ${HOT_LON}.));
  for (int i = 0; i < HOT_N; i++){
    vec4 h = texelFetch(uHot, ivec2(i * 2, row), 0);
    if (h.w <= 0.) break;
    float k = dot(ra, h.xyz);
    if (k < .995) continue;
    c += texelFetch(uHot, ivec2(i * 2 + 1, row), 0).rgb * exp(-2. * (1. - k) / (h.w * h.w));
  }` : `  for (int i = 0; i < ${HOT}; i++){
    vec4 h = texelFetch(uHot, ivec2(i, 0), 0);
    float k = dot(ra, h.xyz);
    if (k < .995) continue;
    c += texelFetch(uHot, ivec2(i, 1), 0).rgb * exp(-2. * (1. - k) / (h.w * h.w));
  }`}${E1}
  // the wet floor: darker than what it mirrors, under the bank of haze lying on it in the room's colours
  if (r.y < 0.){
    float t = (uFloorY - P.y) / r.y;
    vec3 fog = (mix(uAirA, uAirB, smoothstep(-.6, .6, r.x)) * .5 + uSilver * .35) * exp(-abs(r.y) * 2.2) * (.5 + billows(r * 1.7));
    c = mix(c, c * .35 + fog + vec3(.004), smoothstep(0., -.08, r.y));
    c *= 1. / (1. + t * .03);
  }
  // the wall behind the ball, and the light on it round the ball
  if (r.z < 0.){
    float t = (uWallZ - P.z) / r.z;
    vec2 w = P.xy + r.xy * t - uC.xy;
    float d = length(w) / uR;
    vec3 wall = uHalo * (exp(-d * d * .18) * .9 + exp(-d * .5) * .25) + uSilver * .35 * billows(r * 2.3) + vec3(.008, .008, .014);
    c = mix(c, wall, smoothstep(0., -.12, r.z));
  }
  // the pin spots (see above)
  for (int i = 0; i < 2; i++){
    float a2 = 2. * max(0., 1. - dot(r, normalize(uLampP[i] - P)));
    float on = lampOn(P, uLampP[i]);
    // (the haze in the lamp's own colour, deeper than its white-hot middle)
    vec3 deep = uLampC[i] * uLampC[i];
    c += on * (uLampC[i] * (exp(-a2 * ${(1 / (LAMP_HOT * LAMP_HOT)).toFixed(1)}) * 70. + exp(-a2 * ${(1 / (LAMP_GLARE * LAMP_GLARE)).toFixed(1)}) * 12.) + deep * exp(-a2 * ${(1 / (LAMP_HAZE * LAMP_HAZE)).toFixed(1)}) * 1.8) + uLampC[i] * exp(-a2 * 4.) * .06;
  }
  // the room's beams (see above)
${E0}  for (int i = 0; i < ${BEAMS}; i++){
    if (i >= uBeamN) break;
    vec4 O = uBeamO[i];
    vec3 D = uBeamD[i].xyz;
    float L = abs(uBeamD[i].w);
    vec3 w0 = uC - O.xyz;
    float b = dot(r, D);
    float d = dot(r, w0);
    float e = dot(D, w0);
    float den = max(1. - b * b, 1e-4);
    float s = clamp((e - b * d) / den, 0., L);
    float t = max(dot(O.xyz + D * s - uC, r), 0.);
    vec3 q = uC + r * t - (O.xyz + D * s);
    float dist2 = dot(q, q);
    float core = .025 + t * .009;
    c += uBeamC[i].rgb * O.w * exp(-dist2 / (core * core)) * 1.3 * (t > 0. ? 1. : 0.);
  }${E1}
  return c;
}

${NEUTRAL}`;

// The tiles: real boxes, placed by their instance matrices on the unit sphere, then turned with the ball. A tile is a
// small flat mirror, so it sees nearly one direction of the room all over: what it sees is worked out at its corners
// (a few thousand of them) rather than at every pixel it covers (a few hundred thousand), which keeps it cheap.
const TILE_VERT = /* glsl */ `
${COMMON}
${ENV}
uniform float uPhi;
uniform vec3 uLaserC;    // a laser striking the ball (see Hits): its colour at its strength now (black: none)
uniform vec3 uLaserD;    // the way it travels
uniform vec4 uHitP;      // where it lands on the ball, and how wide the patch it lights is
attribute vec4 aLook;
varying vec3 vColor;
void main(){${OPEN ? `
  vec3 cw = toWorld(instanceMatrix[3].xyz, uPhi);
  if (dot(cw, normalize(cameraPosition - uC - cw * uR)) < -.3){ vColor = vec3(0.); gl_Position = vec4(2., 2., 2., 1.); return; }` : ""}
  vec4 local = instanceMatrix * vec4(position, 1.);
  vec3 world = uC + toWorld(local.xyz, uPhi) * uR;
  vec3 n = normalize(toWorld(mat3(instanceMatrix) * normal, uPhi));
  vec3 rd = normalize(world - cameraPosition);
  vec3 r = reflect(rd, n);
  if (normal.z > .5){
    // the mirror: the room, as silvered as this tile is, warmer or cooler, a little more at a grazing angle
    float fres = pow(1. - clamp(dot(-rd, n), 0., 1.), 5.);
    vColor = environment(world, r) * mix(aLook.x, 1., fres * .5) * aLook.y * (1. + (aLook.zwz - .5) * vec3(.2, .08, .2));
  } else {
    // the tile's glass edge: a dim sliver of the room
    vColor = environment(world, r) * .22 + uSilver * .04;
  }
  // the laser: the tiles it lands on flare in its colour, hottest where one sends it straight back at the eye
  if (dot(uLaserC, uLaserC) > 0.){
    vec3 off = world - uHitP.xyz;
    float fp = exp(-dot(off, off) / (uHitP.w * uHitP.w));
    float face = max(dot(n, -uLaserD), 0.);
    float into = exp(-2. * (1. - dot(r, -uLaserD)) / .006);
    vColor += uLaserC * fp * face * (.8 + 14. * into) * (normal.z > .5 ? 1. : .5);
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}
`;

const TILE_FRAG = /* glsl */ `
${COMMON}
${ENV}
uniform float uWeight;
varying vec3 vColor;
void main(){
  gl_FragColor = vec4(neutral(vColor * uExposure) * uWeight, uWeight);
}
`;

// The dark ball under the tiles, and the metal cap the rod holds: both turn with the ball.
const SOLID_VERT = /* glsl */ `
${COMMON}
uniform vec3 uC;
uniform float uR, uPhi;
varying vec3 vWorld;
varying vec3 vNormal;
void main(){
  vWorld = uC + toWorld(position, uPhi) * uR;
  vNormal = toWorld(normal, uPhi);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}
`;

const SOLID_FRAG = /* glsl */ `
${COMMON}
${ENV}
uniform float uMetal;
varying vec3 vWorld;
varying vec3 vNormal;
void main(){
  vec3 n = normalize(vNormal);
  vec3 rd = normalize(vWorld - cameraPosition);
  vec3 r = reflect(rd, n);
  // the ball under the tiles: near black, a little glossy; the cap: brushed silver
  vec3 c = uMetal > .5 ? environment(vWorld, r) * .5 + uSilver * .1 : uSilver * .025 + vec3(.005, .0045, .006);
  gl_FragColor = vec4(neutral(c * uExposure), 1.);
}
`;

// (ball-core: the dark ball's one colour, and nothing else)
const CORE_FRAG = /* glsl */ `
uniform vec3 uSilver;
uniform float uExposure;
${NEUTRAL}
void main(){
  gl_FragColor = vec4(neutral((uSilver * .025 + vec3(.005, .0045, .006)) * uExposure), 1.);
}
`;

// The ball, from its own target, laid over the room's frame, with its glow round it and the glare of the tiles
// flashing now: soft and round, never a star. A laser striking the ball and the rays it sends off are the room's own
// beams, drawn behind the ball; where they cross in front of it, they are drawn again here, over it (uSeg: each from
// one end to the other, in pixels, its colour and its width).
const COMPOSITE_VERT = /* glsl */ `
uniform vec4 uQuad;      // its middle and half its size, in the screen's -1..1
void main(){
  gl_Position = vec4(uQuad.xy + position.xy * uQuad.zw, 0., 1.);
}
`;

const COMPOSITE_FRAG = /* glsl */ `
uniform sampler2D uBall;
uniform vec4 uTarget;    // where the ball's target sits on the screen (its corner and size, in the screen's pixels)
uniform vec3 uMid;       // the ball's middle (pixels) and its radius
uniform float uReach;    // how far out the square this is drawn on reaches, in the ball's radii
uniform vec3 uGlowA, uGlowB;
uniform float uGlow;
uniform int uGlintN;
uniform vec4 uGlint[${GLINTS}];   // where (pixels), its tile's size there, how hot
uniform vec3 uGlintC[${GLINTS}];
uniform int uSegN;
uniform vec4 uSegA[${SEGS}];
uniform vec4 uSegC[${SEGS}];
void main(){
  vec2 p = gl_FragCoord.xy;
  vec2 uv = (p - uTarget.xy) / uTarget.zw;
  vec4 ball = all(greaterThanEqual(uv, vec2(0.))) && all(lessThanEqual(uv, vec2(1.))) ? texture2D(uBall, uv) : vec4(0.);
  ball.a = min(ball.a, 1.);
  // its glow: round its outline, in the colour of the pin spot on that side, a little over the ball itself too
  float d = length(p - uMid.xy) / uMid.z;
  float out_ = max(d - .97, 0.);
  vec3 tint = mix(uGlowA, uGlowB, smoothstep(-.9, .9, (p.x - uMid.x) / uMid.z));
  vec3 glow = tint * uGlow * (exp(-out_ * 7.) * .6 + exp(-out_ * 2.6) * .2) * mix(.04, 1., smoothstep(.8, .98, d));
  // the glare of the tiles flashing
  ${EXACT ? "if (d < uReach) " : ""}for (int i = 0; i < ${GLINTS}; i++){
    if (i >= uGlintN) break;
    vec4 g = uGlint[i];
    float q = length(p - g.xy) / g.z;
    glow += uGlintC[i] * g.w * (exp(-q * q * 1.2) * 1.7 + exp(-q * .5) * .2);
  }
  // (nothing at all by the edge of the square: on the screen a trace of light shows)
  glow *= smoothstep(uReach, uReach * .72, d);
  // (only over the ball itself: elsewhere in its square they would count for nothing, so they are not worked out)
  if (ball.a > 0.) {
    vec3 lines = vec3(0.);
    for (int i = 0; i < ${SEGS}; i++){
      if (i >= uSegN) break;
      vec4 sg = uSegA[i];
      vec2 pa = p - sg.xy;
      vec2 ba = sg.zw - sg.xy;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-3), 0., 1.);
      float q = length(pa - ba * h) / uSegC[i].w;
      lines += uSegC[i].rgb * (exp(-q * q) + .12 * exp(-q * .35)) * smoothstep(0., .15, h);
    }
    glow += lines * ball.a;
  }
  gl_FragColor = vec4(ball.rgb + glow / (1. + glow), ball.a);
  #include <colorspace_fragment>
}
`;

// The rod it hangs from: a thin metal bar from the cap up past the top of the screen.
const ROD_VERT = /* glsl */ `
uniform vec3 uA, uB;     // from the cap to the ceiling
uniform float uW;
varying float vAcross;   // -1..1
varying vec3 vSide;
varying vec3 vWorld;
void main(){
  vec3 along = uB - uA;
  vec3 toEye = normalize(cameraPosition - (uA + uB) * .5);
  vec3 side = normalize(cross(along, toEye));
  // (drawn a pixel or so wider than the rod, for its soft edge)
  vWorld = uA + along * (position.y * .5 + .5) + side * position.x * uW;
  vAcross = position.x * 2.;
  vSide = side;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}
`;

const ROD_FRAG = /* glsl */ `
${COMMON}
${ENV}
varying float vAcross;
varying vec3 vSide;
varying vec3 vWorld;
void main(){
  float x = abs(vAcross);
  float m = clamp((1. - x) / max(fwidth(vAcross), 1e-4) * .5 + .5, 0., 1.);${EXACT ? "\n  if (m <= 0.) discard;" : ""}
  vec3 rd = normalize(vWorld - cameraPosition);
  float nx = clamp(vAcross, -1., 1.) * .9;
  vec3 n = normalize(vSide * nx - rd * sqrt(1. - nx * nx));
  vec3 c = environment(vWorld, reflect(rd, n)) * .45;
  gl_FragColor = vec4(neutral(c * uExposure) * m, m);
  #include <colorspace_fragment>
}
`;

// The spots the tiles throw (see the spots, in mirrorBall). A spot's size is the tile's own, opened up by the pin
// spot's size over the distance, and stretched where it lands at a slant (a laser hardly spreads at all: its spots
// stay the size of the tile that sent them).
const SPOT_VERT = /* glsl */ `
${COMMON}
uniform float uPhi;
uniform vec3 uC;
uniform float uR, uTileW, uSpread, uFloorY, uWallZ, uGain, uReach, uBayHalf;
uniform vec3 uLampP[2];
uniform vec3 uLampC[2];
uniform vec3 uLaserP, uLaserS;   // a laser striking the ball: where it comes from, its colour at strength for the spots
uniform vec4 uHitP;              // where it lands, and how wide the patch it lights
attribute vec3 aCentre;
attribute vec3 aNormal;
attribute float aRefl;
attribute float aLamp;
varying vec2 vUv;
varying vec3 vCol;
void main(){
  vUv = position.xy;
  vCol = vec3(0.);
  gl_Position = vec4(2., 2., 2., 1.);      // (nothing, unless the tile throws a spot)
  int li = int(aLamp);
  bool laser = li == 2;
  if (laser && dot(uLaserS, uLaserS) <= 0.) return;
  vec3 lampP = li == 0 ? uLampP[0] : li == 1 ? uLampP[1] : uLaserP;
  vec3 lampC = li == 0 ? uLampC[0] : li == 1 ? uLampC[1] : uLaserS;
  vec3 P = uC + toWorld(aCentre, uPhi) * uR;
  vec3 n = toWorld(aNormal, uPhi);
  vec3 L = normalize(lampP - P);
  float ndl = dot(n, L);
  vec3 hp = P - uHitP.xyz;
  float on = laser ? exp(-dot(hp, hp) / (uHitP.w * uHitP.w)) : lampOn(P, lampP);
  if (laser && on < .05) return;
  if (ndl <= 0. || aRefl <= 0. || on <= 0.) return;
  vec3 R = 2. * ndl * n - L;
  if (dot(R, P - uC) <= 0.) return;
  // where the reflected light lands: the wall or the floor, whichever it meets first
  float tw = R.z < -1e-3 ? (uWallZ - P.z) / R.z : 1e9;
  float tf = R.y < -1e-3 ? (uFloorY - P.y) / R.y : 1e9;
  float t = min(tw, tf);
  // and only so far: further off, the haze has taken it (and the next page's bay along the wall is its own)
  float reach = 1. - smoothstep(uReach * .5, uReach, t);
  if (reach <= 0.) return;
  bool wall = tw < tf;
  vec3 N = wall ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
  vec3 H = P + R * t + N * .01;
  // (and only on this page's bay of the wall: gone before the next page's, a screen along)
  reach *= 1. - smoothstep(uBayHalf * .6, uBayHalf * .92, abs(H.x - uC.x));
  if (reach <= 0.) return;
  // its size (see above)
  float across = uTileW * .85 + t * (laser ? uSpread * .25 : uSpread);
  float slant = max(abs(dot(R, N)), .22);
  vec3 u = normalize(R - N * dot(R, N));
  vec3 v = cross(N, u);
  vec3 p = H + u * position.x * across * .5 / slant + v * position.y * across * .5;
  // what lands there: the light the tile caught, spread over the spot (the same light over more wall is dimmer)
  float k = uTileW / across;
  vCol = lampC * uGain * ndl * aRefl * on * k * k * slant * reach;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;

const SPOT_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vCol;
void main(){
  vec2 q = abs(vUv);
  float d = max(q.x, q.y) * .6 + length(q) * .4;
  float a = 1. - smoothstep(.62, .95, d);
  gl_FragColor = vec4(vCol * a, 1.);
}
`;

// ---------------------------------------------------------------------------------------------- the ball

export function mirrorBall(room: FixtureRoom, page: HTMLElement): Fixture {
  // (three.js is the room's own, handed over: this module carries none of it, so it stays a small file of its own)
  const { renderer, three: T } = room;
  const reduceQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const tiles = makeTiles(T);
  const hot = makeHot();
  // the hot lights by direction, for finding the few near a tile's reflection quickly: each cell of a grid over the
  // directions lists the lights in it and the cells round it
  const hotCell = (x: number, y: number, z: number) => {
    const la = Math.min(HOT_LAT - 1, Math.max(0, Math.floor(((Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI + 0.5) * HOT_LAT))));
    const lo = Math.floor(((Math.atan2(x, z) / (Math.PI * 2) + 0.5) * HOT_LON)) % HOT_LON;
    return [la, lo];
  };
  const hotNear: number[][] = Array.from({ length: HOT_LAT * HOT_LON }, () => []);
  for (let i = 0; i < HOT; i++) {
    const [la, lo] = hotCell(hot.dir[i * 4], hot.dir[i * 4 + 1], hot.dir[i * 4 + 2]);
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        const cla = la + a;
        if (cla < 0 || cla >= HOT_LAT) continue;
        const list = hotNear[cla * HOT_LON + ((lo + b + HOT_LON) % HOT_LON)];
        if (!list.includes(i)) list.push(i);
      }
    }
  }
  // the hot lights for the shaders: a row of directions and sizes (radians) and a row of colours at strength; with
  // ball-hot, a row for each cell of the grid instead, its lights' direction and colour side by side, then nothing
  const defines: Record<string, number | string> = {};
  const hotN = HOT_NEAR ? Math.max(...hotNear.map((l) => l.length)) : 0;
  const [hotW, hotH] = HOT_NEAR ? [hotN * 2, HOT_LAT * HOT_LON] : [HOT, 2];
  const hotData = new Float32Array(hotW * hotH * 4);
  const putHot = (i: number, at: number) => {
    hotData.set(hot.dir.subarray(i * 4, i * 4 + 4), at * 4);
    hotData.set([...hot.col.subarray(i * 3, i * 3 + 3), 1], (at + (HOT_NEAR ? 1 : HOT)) * 4);
  };
  if (HOT_NEAR) {
    defines.HOT_N = hotN;
    hotNear.forEach((list, cell) => list.forEach((i, j) => putHot(i, (cell * hotN + j) * 2)));
  } else for (let i = 0; i < HOT; i++) putHot(i, i);
  const hotTex = new T.DataTexture(hotData, hotW, hotH, T.RGBAFormat, T.FloatType);
  hotTex.minFilter = hotTex.magFilter = T.NearestFilter;
  hotTex.needsUpdate = true;

  // where it hangs (see place): its middle at rest, its radius
  const rest = new T.Vector3();
  let radius = 1;
  let placed = false;
  let screen = { w: 1, h: 1 };

  // ---------------------------------------------------------------- what is drawn
  const lampP = [new T.Vector3(), new T.Vector3()];
  const lampC = LAMPS.map((l) => new T.Vector3(...l.color));
  const shared = {
    uSwing: { value: new T.Matrix3() },
    uWob: { value: new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationAxis(new T.Vector3(1, 0, 0.4).normalize(), WOBBLE)) },
    uC: { value: new T.Vector3() },
    uR: { value: 1 },
    uPhi: { value: 0 },
    uLampP: { value: lampP },
    uLampC: { value: lampC },
    uAirA: { value: new T.Vector3() },
    uAirB: { value: new T.Vector3() },
    uFloorY: { value: -3 },
    uWallZ: { value: 0 },
    uTileW: { value: 0.1 },
    uAim: { value: new T.Vector3() },
    uLampR: { value: 1 },
    // (ball-exact: the ball's own axes to the world now, as one matrix: see ballMatrix)
    uBall: { value: new T.Matrix3() },
  };
  // a laser striking the ball (see Hits): for the tiles it lights and the spots its rays throw
  const laserU = {
    uLaserC: { value: new T.Vector3() },
    uLaserD: { value: new T.Vector3(0, 0, -1) },
    uLaserP: { value: new T.Vector3() },
    uLaserS: { value: new T.Vector3() },
    uHitP: { value: new T.Vector4(0, 0, 0, 1) },
  };
  // what the ball's own surfaces see (the tiles, the cap, the rod)
  const envU = {
    ...shared,
    uSilver: { value: new T.Vector3(0.22, 0.22, 0.235) },
    uExposure: { value: EXPOSURE },
    uHot: { value: hotTex },
    uHalo: { value: new T.Vector3() },
    uBeamN: { value: 0 },
    uBeamO: { value: Array.from({ length: BEAMS }, () => new T.Vector4()) },
    uBeamD: { value: Array.from({ length: BEAMS }, () => new T.Vector4()) },
    uBeamC: { value: Array.from({ length: BEAMS }, () => new T.Vector4()) },
  };

  // the ball itself, drawn into a target of its own (see drawBall)
  const ballScene = new T.Scene();
  const tileU = { ...envU, ...laserU, uWeight: { value: 1 } };
  const aLook = new T.InstancedBufferAttribute(tiles.look, 4);
  // a tile, or (ball-tiles, ball-edges) only some of its faces: the box's are +x, -x, +y, -y, then its face (+z) and
  // its back (-z), six corners each
  const tileBox = (faces?: number[]) => {
    const g = new T.BoxGeometry(STEP * TILE, STEP * TILE, THICK);
    g.setAttribute("aLook", aLook);
    if (faces) g.setIndex(faces.flatMap((f) => Array.from(g.index!.array.slice(f * 6, f * 6 + 6))));
    return g;
  };
  const tileGeo = tileBox(EDGES ? [4] : OPEN ? [0, 1, 2, 3, 4] : undefined);
  // (premultiplied: added up a share at a time when it is drawn several times over, see drawBall)
  const tileMat = new T.ShaderMaterial({ uniforms: tileU, defines, vertexShader: TILE_VERT, fragmentShader: TILE_FRAG, premultipliedAlpha: true });
  const tileMesh = new T.InstancedMesh(tileGeo, tileMat, tiles.count);
  tileMesh.instanceMatrix.array.set(tiles.matrix);
  tileMesh.instanceMatrix.needsUpdate = true;
  tileMesh.frustumCulled = false;
  tileMesh.renderOrder = 2;
  // (ball-edges: the tiles' edges, drawn as tiles of their own, with what they see cut down)
  const tileMeshes = [tileMesh];
  const tileMats = [tileMat];
  if (EDGES) {
    const m = new T.InstancedMesh(tileBox(OPEN ? [0, 1, 2, 3] : [0, 1, 2, 3, 5]), new T.ShaderMaterial({ uniforms: tileU, defines: { ...defines, EDGE: "" }, vertexShader: TILE_VERT, fragmentShader: TILE_FRAG, premultipliedAlpha: true }), tiles.count);
    m.instanceMatrix = tileMesh.instanceMatrix;
    m.frustumCulled = false;
    m.renderOrder = 2;
    tileMeshes.push(m);
    tileMats.push(m.material as THREE.ShaderMaterial);
  }
  const coreGeo = new T.SphereGeometry(CORE, 48, 32);
  const coreMat = new T.ShaderMaterial({ uniforms: { ...envU, uMetal: { value: 0 } }, defines, vertexShader: SOLID_VERT, fragmentShader: CORE_ONLY ? CORE_FRAG : SOLID_FRAG });
  const core = new T.Mesh(coreGeo, coreMat);
  core.frustumCulled = false;
  // (ball-core: after the tiles, so that only what shows between them is shaded)
  core.renderOrder = CORE_ONLY ? 3 : 0;
  // the cap the rod holds, on top of the ball, as Gabriel's
  const capGeo = new T.CylinderGeometry(0.07, 0.11, 0.12, 20);
  capGeo.translate(0, 1.02, 0);
  const capMat = new T.ShaderMaterial({ uniforms: { ...envU, uMetal: { value: 1 } }, defines, vertexShader: SOLID_VERT, fragmentShader: SOLID_FRAG });
  const cap = new T.Mesh(capGeo, capMat);
  cap.frustumCulled = false;
  cap.renderOrder = 1;
  ballScene.add(core, cap, ...tileMeshes);

  // laid over the room's frame: the ball from its target, its glow and glare; and the rod
  const screenScene = new T.Scene();
  const glint = Array.from({ length: GLINTS }, () => new T.Vector4());
  const glintC = Array.from({ length: GLINTS }, () => new T.Vector3());
  const compU = {
    uBall: { value: null as THREE.Texture | null },
    uQuad: { value: new T.Vector4() },
    uTarget: { value: new T.Vector4() },
    uMid: { value: new T.Vector3() },
    uGlowA: { value: new T.Vector3(1, 0.32, 0.72) },
    uGlowB: { value: new T.Vector3(0.3, 0.78, 1) },
    uGlow: { value: GLOW },
    uReach: { value: 1.85 },
    uGlintN: { value: 0 },
    uGlint: { value: glint },
    uGlintC: { value: glintC },
    uSegN: { value: 0 },
    uSegA: { value: Array.from({ length: SEGS }, () => new T.Vector4()) },
    uSegC: { value: Array.from({ length: SEGS }, () => new T.Vector4()) },
  };
  const quad = new T.PlaneGeometry(2, 2);
  const comp = new T.Mesh(
    quad,
    new T.ShaderMaterial({ uniforms: compU, vertexShader: COMPOSITE_VERT, fragmentShader: COMPOSITE_FRAG, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, toneMapped: false }),
  );
  comp.frustumCulled = false;
  comp.renderOrder = 2;
  const rodU = { ...envU, uA: { value: new T.Vector3() }, uB: { value: new T.Vector3() }, uW: { value: 0.03 } };
  const rodGeo = new T.PlaneGeometry(2, 2);
  const rod = new T.Mesh(
    rodGeo,
    new T.ShaderMaterial({ uniforms: rodU, defines, vertexShader: ROD_VERT, fragmentShader: ROD_FRAG, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, toneMapped: false }),
  );
  rod.frustumCulled = false;
  rod.renderOrder = 1;
  screenScene.add(rod, comp);

  // the ball's own target: four samples to a pixel where the GPU has them (two on a phone, whose pixels are smaller
  // and whose GPU has less to spare), sized to the ball on the screen
  const samples = Math.min(room.phone ? 2 : 4, renderer.capabilities.maxSamples || 0);
  let target: THREE.WebGLRenderTarget | null = null;
  const ballCam = new T.PerspectiveCamera();
  function targetFor(w: number, h: number) {
    if (target && target.width >= w && target.height >= h && target.width < w * 1.4 + 32) return target;
    target?.dispose();
    const tw = Math.ceil(w / 16) * 16 + 16;
    const th = Math.ceil(h / 16) * 16 + 16;
    // (its depth is only for drawing the ball: the many samples are resolved to one colour each, never the depth, which
    // nothing reads afterwards)
    target = new T.WebGLRenderTarget(tw, th, { samples, type: T.UnsignedByteType, colorSpace: T.SRGBColorSpace, depthBuffer: true, resolveDepthBuffer: false });
    compU.uBall.value = target.texture;
    return target;
  }

  // the spots: one for every tile and pin spot, in the room's own scene
  const spotGeo = new T.InstancedBufferGeometry();
  const base = new T.PlaneGeometry(2, 2);
  spotGeo.index = base.index;
  spotGeo.setAttribute("position", base.getAttribute("position"));
  // (a set for each pin spot, and one for a laser striking it)
  const SETS = LAMPS.length + 1;
  const n2 = tiles.count * SETS;
  const aCentre = new Float32Array(n2 * 3);
  const aNormal = new Float32Array(n2 * 3);
  const aRefl = new Float32Array(n2);
  const aLamp = new Float32Array(n2);
  for (let l = 0; l < SETS; l++) {
    aCentre.set(tiles.centre, l * tiles.count * 3);
    aNormal.set(tiles.normal, l * tiles.count * 3);
    aRefl.set(tiles.refl, l * tiles.count);
    aLamp.fill(l, l * tiles.count, (l + 1) * tiles.count);
  }
  spotGeo.setAttribute("aCentre", new T.InstancedBufferAttribute(aCentre, 3));
  spotGeo.setAttribute("aNormal", new T.InstancedBufferAttribute(aNormal, 3));
  spotGeo.setAttribute("aRefl", new T.InstancedBufferAttribute(aRefl, 1));
  spotGeo.setAttribute("aLamp", new T.InstancedBufferAttribute(aLamp, 1));
  spotGeo.instanceCount = n2;
  const spotU = { ...shared, ...laserU, uSpread: { value: SPOT_SPREAD }, uGain: { value: 1 }, uReach: { value: 10 }, uBayHalf: { value: 6 } };
  const spots = new T.Mesh(
    spotGeo,
    new T.ShaderMaterial({
      uniforms: spotU,
      vertexShader: SPOT_VERT,
      fragmentShader: SPOT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  spots.frustumCulled = false;

  // Nothing is drawn until its programs are ready, compiled off the page's thread where the browser can (the ball
  // and the spots for the targets they are drawn into, the glow and the rod for the screen), and that only once the
  // room has started and chosen its pace, so its timing is of the room alone.
  let ready = false;
  let gone = false;
  let compiling = false;
  let lastCam: THREE.PerspectiveCamera | null = null;
  const camera = new T.PerspectiveCamera();
  function compile() {
    compiling = true;
    (async () => {
      const was = renderer.getRenderTarget();
      const into = new T.WebGLRenderTarget(1, 1);
      const spotScene = new T.Scene().add(spots);
      renderer.setRenderTarget(into);
      const a = renderer.compileAsync(spotScene, camera);
      const b = renderer.compileAsync(ballScene, camera);
      renderer.setRenderTarget(null);
      const c = renderer.compileAsync(screenScene, camera);
      renderer.setRenderTarget(was);
      await Promise.all([a, b, c]);
      into.dispose();
      spotScene.remove(spots);
      if (gone) return;
      room.scene.add(spots);
      ready = true;
    })().catch(() => {});
  }

  // ---------------------------------------------------------------- motion
  let phi = 0;
  let spin = reduceQuery.matches ? 0 : IDLE;
  const sway = new T.Vector2(); // the middle's offset on its chain: x across, y toward the eye (world units)
  const swayV = new T.Vector2();
  const OMEGA = (Math.PI * 2) / SWING_T;
  let clock = 0;
  let lastNow = 0;
  type Grab = { id: number; x: number; y: number; t: number; vx: number; vy: number; moved: number; el: Element | null };
  let grab: Grab | null = null;
  const tmp = new T.Vector2();

  function physics(dt: number) {
    clock += dt;
    const reduce = reduceQuery.matches;
    // the motor's pace, never quite even
    const motor = reduce ? 0 : IDLE * (1 + 0.04 * Math.sin(clock * 0.31 + 1.3) + 0.025 * Math.sin(clock * 0.83));
    let hand = 0;
    if (grab) {
      // a hand that has stopped holds the ball still
      const since = performance.now() - grab.moved;
      if (since > 60) {
        const k = Math.exp(-dt / 0.06);
        grab.vx *= k;
        grab.vy *= k;
      }
      hand = grab.vx / Math.max(1, pxRadius);
    }
    // small steps, so a fling slows the same at any frame rate
    const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      if (grab) {
        // the hand's grip: the tiles under it go where it goes, with a heavy ball's lag
        spin += (hand - spin) * (1 - Math.exp(-h * 28));
        // and a little of its push goes into the chain: along it swings the ball sideways, up or down tips it
        const per = radius / Math.max(1, pxRadius);
        swayV.x += (grab.vx * per - swayV.x) * h * 0.1;
        swayV.y += (-grab.vy * per * 0.5 - swayV.y) * h * 0.06;
      } else {
        // the air's drag and the motor bring it back to its own pace: quick when it's flung hard, then slow
        const e = spin - motor;
        spin -= (e / 5 + 0.035 * e * Math.abs(e)) * h;
      }
      spin = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, spin));
      phi += spin * h;
      // the swing: a pendulum that dies away slowly, its path turning a little with the spin
      swayV.x += (-OMEGA * OMEGA * sway.x - 2 * SWING_DAMP * OMEGA * swayV.x) * h;
      swayV.y += (-OMEGA * OMEGA * sway.y - 2 * SWING_DAMP * OMEGA * swayV.y) * h;
      sway.addScaledVector(swayV, h);
      const turn = 0.012 * spin * h;
      if (turn) {
        sway.rotateAround(tmp.set(0, 0), turn);
        swayV.rotateAround(tmp, turn);
      }
    }
    // (a hand could only ever push it so far)
    const most = radius * 0.25;
    if (sway.length() > most) {
      sway.setLength(most);
      swayV.multiplyScalar(0.5);
    }
    phi %= Math.PI * 200;
  }

  // ---------------------------------------------------------------- a laser strikes it now and then
  // Every few seconds (unevenly: three to eight, now and then two close together) one of the room's lasers, from
  // somewhere out in the room, swings onto the ball or strikes on already aimed at it, lands on it for a second or
  // two (drifting a little over it as it holds), then swings off or dies. Where it lands, the tiles flare in its
  // colour, and every tile of the patch it lights sends a thin ray off where that tile's mirror sends it, with a
  // fainter one split off it a hair to one side in the room's other colour (and on a computer a white one to the
  // other): the colours fanning apart a little, as through glass. The laser and its rays are the room's own beams
  // (see beams), so they show in its haze and land as spots like the rest; the ball turning sweeps them round.
  // Testing: ?ball-hit starts one at once, ?ball-hit=hold starts one and holds it.
  type Hit = {
    at: number;
    arrive: number;
    hold: number;
    release: number;
    source: THREE.Vector3;
    colour: number;
    aim: THREE.Vector3;
    drift: THREE.Vector3;
    side: THREE.Vector3;
    sweepIn: boolean;
    sweepOut: boolean;
  };
  let hit: Hit | null = null;
  const asked = new URLSearchParams(location.search).get("ball-hit");
  let holdFirst = asked === "hold";
  let nextAt = asked !== null ? 0.3 : 2.5 + Math.random() * 3;
  let quietUntil = 0;
  let lastSource = -1;
  let lastColour = -1;
  let sameColour = 0;
  const smoother = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);
  const unit = (out: THREE.Vector3) => {
    out.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
    return out.lengthSq() > 1e-4 ? out.normalize() : out.set(0, 1, 0);
  };
  function startHit(hold: boolean) {
    let at = Math.floor(Math.random() * SOURCES.length);
    if (at === lastSource) at = (at + 1 + Math.floor(Math.random() * (SOURCES.length - 1))) % SOURCES.length;
    lastSource = at;
    // pink or cyan, never three of a colour running
    let colour = Math.random() < 0.5 ? 0 : 1;
    sameColour = colour === lastColour ? sameColour + 1 : 0;
    if (sameColour >= 2) {
      colour = 1 - colour;
      sameColour = 0;
    }
    lastColour = colour;
    const from = SOURCES[at];
    const source = new T.Vector3(rest.x + from[0] * radius, rest.y + from[1] * radius, rest.z + from[2] * radius);
    // where it lands: on the side of the ball facing both the laser and the eye, not quite in the middle of it
    const toSource = source.clone().sub(rest).normalize();
    const toEye = (lastCam ? lastCam.position.clone() : new T.Vector3(rest.x, rest.y, rest.z + 14)).sub(rest).normalize();
    const aim = toSource.clone().add(toEye).normalize().addScaledVector(unit(new T.Vector3()), 0.28).normalize();
    const side = new T.Vector3().crossVectors(toSource, unit(new T.Vector3())).normalize();
    const sweepIn = Math.random() < 0.65;
    hit = {
      at: clock,
      arrive: sweepIn ? 0.5 + Math.random() * 0.35 : 0.22,
      hold: hold ? Infinity : 1 + Math.random() * 1.2,
      release: 0.4 + Math.random() * 0.35,
      source,
      colour,
      aim,
      drift: unit(new T.Vector3()).multiplyScalar(0.12 + Math.random() * 0.12),
      side,
      sweepIn,
      sweepOut: Math.random() < 0.5,
    };
  }
  function endHit() {
    hit = null;
    nextAt = clock + (Math.random() < HIT.double ? 0.4 + Math.random() * 0.8 : HIT.gap[0] + (HIT.gap[1] - HIT.gap[0]) * Math.random() ** 1.2);
  }
  /** the laser now: where it aims and how strong it is (null: no laser on the ball) */
  const aimAt = new T.Vector3();
  const landAt = new T.Vector3();
  function laserNow(): { power: number } | null {
    const h = hit;
    if (!h) return null;
    const t = clock - h.at;
    const R = radius * 3.2;
    let power = 1;
    let dir = h.aim;
    landAt.copy(dir);
    if (t < h.arrive) {
      const e = smoother(t / h.arrive);
      landAt.multiplyScalar(radius).add(centre);
      aimAt.copy(landAt);
      if (h.sweepIn) aimAt.addScaledVector(h.side, R * (1 - e));
      power = h.sweepIn ? Math.min(1, t / 0.15) : e;
      return { power };
    }
    // (drifting for two seconds at most: one held for testing stays on the ball)
    const held = Math.min(t - h.arrive, h.hold, 2.2);
    dir = landAt.copy(h.aim).addScaledVector(h.drift, held).normalize();
    landAt.multiplyScalar(radius).add(centre);
    aimAt.copy(landAt);
    if (t < h.arrive + h.hold) return { power };
    const u = (t - h.arrive - h.hold) / h.release;
    if (u >= 1) {
      endHit();
      return null;
    }
    const e = smoother(u);
    if (h.sweepOut) {
      aimAt.addScaledVector(h.side, -R * e);
      power = Math.min(1, (1 - u) * h.release / 0.15);
    } else power = 1 - e;
    return { power };
  }
  // the hit as the last frame of the room drew it, for the overlay: where it lands, which way it came, how strong
  type Ray = { o: THREE.Vector3; d: THREE.Vector3; c: Vec3; power: number };
  const rays: Ray[] = Array.from({ length: HIT.rays * 3 }, () => ({ o: new T.Vector3(), d: new T.Vector3(), c: [0, 0, 0], power: 0 }));
  let rayCount = 0;
  const struck = { on: false, strength: 0, at: new T.Vector3(), d: new T.Vector3(), c: [0, 0, 0] as Vec3, from: new T.Vector3() };
  const lit: { k: number; w: number }[] = [];
  const hP = new T.Vector3();
  const hD = new T.Vector3();
  const hN = new T.Vector3();
  const hR = new T.Vector3();
  const across = new T.Vector3();
  const oc = new T.Vector3();
  const mixWhite = (c: Vec3, k: number): Vec3 => [c[0] + (1 - c[0]) * k, c[1] + (1 - c[1]) * k, c[2] + (1 - c[2]) * k];
  const toEye = new T.Vector3();
  function addRay(out: Beam[], o: THREE.Vector3, d: THREE.Vector3, c: Vec3, power: number) {
    if (rayCount >= rays.length) return;
    // one sent nearly straight at the eye is a flare at the ball (its bloom, see overHit), not a beam across the
    // room: the room would draw it as a wide flare of its own, and that is costly
    if (lastCam && d.dot(toEye.copy(lastCam.position).sub(o).normalize()) > 0.96) return;
    const r = rays[rayCount++];
    r.o.copy(o);
    r.d.copy(d);
    r.c = c;
    r.power = power;
    // (odd: the wet floor needn't mirror them)
    out.push({ o: [o.x, o.y, o.z], d: [d.x, d.y, d.z], color: c, power, k: 1, stop: STOP ? leaves(o, d) : undefined });
  }
  // (ball-stop) How far a ray from o along d runs before it has left the screen for good: past the screen's edges
  // widened by two fifths, and then as far again as its glow is wide there. Undefined (it runs on, as before) for one
  // that starts outside them or never leaves.
  const lo = new T.Vector3();
  const ld = new T.Vector3();
  function leaves(o: THREE.Vector3, d: THREE.Vector3) {
    if (!lastCam) return undefined;
    const p = lastCam.projectionMatrix.elements;
    lo.copy(o).applyMatrix4(lastCam.matrixWorldInverse);
    ld.copy(d).transformDirection(lastCam.matrixWorldInverse);
    let end = Infinity;
    // inside while 1.4 × its depth less x × px (and y × py), either way, stays above nought (the camera looks down -z)
    for (const [x, dx] of [[lo.x * p[0], ld.x * p[0]], [lo.y * p[5], ld.y * p[5]]]) {
      for (const k of [1, -1]) {
        const a = -1.4 * lo.z - k * x;
        const b = -1.4 * ld.z - k * dx;
        if (a < 0) return undefined;
        if (b < 0) end = Math.min(end, -a / b);
      }
    }
    return end < Infinity ? end + 6 * (0.05 + 0.012 * lo.addScaledVector(ld, end).length()) : undefined;
  }

  // ---------------------------------------------------------------- the pointer
  // Where the ball is on the screen (CSS pixels in the room's canvas), from the last frame drawn, and when that was:
  // a ball not drawn lately (off the screen, or the room paused under the haze further down) can't be taken hold of
  let pxX = -1e4;
  let pxY = -1e4;
  let pxRadius = 0;
  let drawnAt = 0;
  // where the room's canvas is on the screen (it is fixed: measured when the room is laid out, not on every move)
  const canvasAt = { x: 0, y: 0 };
  const INTERACTIVE = "a, button, input, select, textarea, label, summary, video, iframe, [role='button'], [role='link'], [tabindex], [contenteditable], .dock, .site-header";
  const onBall = (e: PointerEvent) => {
    if (!ready || pxRadius <= 0 || performance.now() - drawnAt > 250) return false;
    // (the distance first: it is cheap, and rules out nearly every move; the walk up the page only then)
    if (Math.hypot(e.clientX - canvasAt.x - pxX, e.clientY - canvasAt.y - pxY) >= pxRadius * 0.98) return false;
    const el = e.target as Element | null;
    return !el?.closest?.(INTERACTIVE);
  };
  let hovering = false;
  const body = document.body;
  const hover = (on: boolean) => {
    if (on === hovering) return;
    hovering = on;
    body.style.cursor = on ? "grab" : "";
  };
  const onDown = (e: PointerEvent) => {
    if (grab || (e.pointerType === "mouse" && e.button !== 0) || !onBall(e)) return;
    const el = e.target as Element | null;
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0, moved: performance.now(), el };
    try {
      el?.setPointerCapture?.(e.pointerId);
    } catch {
      // (a pointer the browser no longer tracks: the drag still works while it stays on the page)
    }
    // no text selection, no focus moving, while a mouse turns the ball
    if (e.pointerType === "mouse") e.preventDefault();
    body.style.cursor = "grabbing";
    hovering = true;
  };
  const onMove = (e: PointerEvent) => {
    if (!grab) {
      if (e.pointerType === "mouse") hover(onBall(e));
      return;
    }
    if (e.pointerId !== grab.id) return;
    const dt = Math.max(4, e.timeStamp - grab.t) / 1000;
    const vx = (e.clientX - grab.x) / dt;
    const vy = (e.clientY - grab.y) / dt;
    // the hand's speed, steadied over the last few hundredths of a second
    const k = 1 - Math.exp(-dt / 0.035);
    grab.vx += (vx - grab.vx) * k;
    grab.vy += (vy - grab.vy) * k;
    grab.x = e.clientX;
    grab.y = e.clientY;
    grab.t = e.timeStamp;
    grab.moved = performance.now();
  };
  const onUp = (e: PointerEvent) => {
    if (!grab || e.pointerId !== grab.id) return;
    try {
      grab.el?.releasePointerCapture?.(e.pointerId);
    } catch {
      // (already released)
    }
    grab = null;
    body.style.cursor = e.pointerType === "mouse" && onBall(e) ? "grab" : "";
    hovering = body.style.cursor === "grab";
  };
  const band = page.parentElement;
  // a sideways drag on the ball's band turns it; up and down is still the page's scroll
  if (band) band.style.touchAction = "pan-y";
  document.addEventListener("pointerdown", onDown, { passive: false });
  document.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerup", onUp, { passive: true });
  document.addEventListener("pointercancel", onUp, { passive: true });

  // ---------------------------------------------------------------- per frame
  const swingQ = new T.Quaternion();
  const up = new T.Vector3();
  const centre = shared.uC.value;
  const swing4 = new T.Matrix4();
  const wob = shared.uWob.value;
  const v = new T.Vector3();
  const nC = new T.Vector3();
  const nT = new T.Vector3();
  const tileP = new T.Vector3();
  const toL = new T.Vector3();
  const toE = new T.Vector3();
  const ndc = new T.Vector3();
  const best: { s: number; k: number; l: number }[] = [];
  const refl = new T.Vector3();
  const eyeL = new T.Vector3();
  const buffer = new T.Vector2();
  const clear = new T.Color();
  let span = 0;

  /** whether a pin spot's beam falls on this point of the ball (as the shaders' lampOn, without its soft edge) */
  const axis = new T.Vector3();
  const rel = new T.Vector3();
  function lampOn(p: THREE.Vector3, l: number) {
    axis.copy(rest).sub(lampP[l]).normalize();
    rel.copy(p).sub(lampP[l]);
    return rel.cross(axis).length() < radius * LAMP_BEAM * 0.86;
  }

  /** (ball-exact) the ball's own axes to the world with the ball turned to `a` on its shaft, as one matrix: the shaft's
   * lean on its chain, the turn, the grid's tilt off the shaft; and back */
  const ballM = new T.Matrix3();
  const ballT = new T.Matrix3();
  const turnM = new T.Matrix3();
  function ballMatrix(a: number) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    ballM.multiplyMatrices(shared.uSwing.value, turnM.set(c, 0, s, 0, 1, 0, -s, 0, c)).multiply(wob);
    ballT.copy(ballM).transpose();
    return ballM;
  }

  /** the ball's own axes to the world, now (as the shaders do it: toWorld; with ball-exact, by ballMatrix as it was
   * last worked out) */
  function toWorld(out: THREE.Vector3, x: number, y: number, z: number) {
    if (EXACT) return out.set(x, y, z).applyMatrix3(ballM);
    out.set(x, y, z).applyMatrix3(wob);
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const ox = out.x * c + out.z * s;
    const oz = -out.x * s + out.z * c;
    return out.set(ox, out.y, oz).applyMatrix3(shared.uSwing.value);
  }

  function pose() {
    // the shaft points up the rod to where it hangs from
    const lengthOfRod = radius * 12;
    up.set(-sway.x, lengthOfRod, -sway.y).normalize();
    swingQ.setFromUnitVectors(v.set(0, 1, 0), up);
    shared.uSwing.value.setFromMatrix4(swing4.makeRotationFromQuaternion(swingQ));
    // (the ball rises a hair at the ends of its swing, as a pendulum does)
    centre.set(rest.x + sway.x, rest.y + sway.lengthSq() / (2 * lengthOfRod), rest.z + sway.y);
    shared.uPhi.value = phi;
    if (EXACT) shared.uBall.value.copy(ballMatrix(phi));
  }

  /** the tiles sending a pin spot or a hot light into the eye right now, the most squarely first, as the shaders see
   * them; and where they are on the screen (`W` by `H` pixels), for their glare */
  function glints(cam: THREE.PerspectiveCamera, W: number, H: number, tilePx: number) {
    const eye = cam.position;
    best.length = 0;
    // (ball-exact: the eye in the ball's own space, its radii, so the tiles facing away are passed over before any
    // of them is turned to the world)
    if (EXACT) {
      ballMatrix(phi);
      eyeL.copy(eye).sub(centre).applyMatrix3(ballT).divideScalar(radius);
    }
    for (let k = 0; k < tiles.count; k++) {
      if (EXACT && nC.fromArray(tiles.centre, k * 3).dot(toE.copy(eyeL).addScaledVector(nC, -1 - THICK / 2)) < 0.12 * toE.length()) continue;
      toWorld(nC, tiles.centre[k * 3], tiles.centre[k * 3 + 1], tiles.centre[k * 3 + 2]);
      tileP.copy(centre).addScaledVector(nC, radius * (1 + THICK / 2));
      toE.copy(eye).sub(tileP).normalize();
      if (nC.dot(toE) < 0.12) continue;
      toWorld(nT, tiles.normal[k * 3], tiles.normal[k * 3 + 1], tiles.normal[k * 3 + 2]);
      // where the eye sees this tile reflect
      refl.copy(toE).negate();
      refl.addScaledVector(nT, -2 * refl.dot(nT));
      for (let l = 0; l < LAMPS.length; l++) {
        if (!lampOn(tileP, l)) continue;
        toL.copy(lampP[l]).sub(tileP).normalize();
        const a2 = 2 * Math.max(0, 1 - refl.dot(toL));
        const s = Math.exp(-a2 / (LAMP_HOT * LAMP_HOT)) + 0.35 * Math.exp(-a2 / (LAMP_GLARE * LAMP_GLARE));
        if (s > 0.1) best.push({ s, k, l });
      }
      // and the hot lights round the room (l: 2 + which)
      const [la, lo] = hotCell(refl.x, refl.y, refl.z);
      for (const h of hotNear[la * HOT_LON + lo]) {
        const d = hot.dir;
        const cos = refl.x * d[h * 4] + refl.y * d[h * 4 + 1] + refl.z * d[h * 4 + 2];
        if (cos < 0.995) continue;
        const a2 = 2 * (1 - cos);
        const size = d[h * 4 + 3];
        const s = (Math.exp(-a2 / (size * size)) * (hot.col[h * 3] + hot.col[h * 3 + 1] + hot.col[h * 3 + 2])) / 30;
        if (s > 0.1) best.push({ s, k, l: 2 + h });
      }
    }
    best.sort((a, b) => b.s - a.s);
    compU.uGlintN.value = Math.min(GLINTS, best.length);
    for (let i = 0; i < GLINTS; i++) {
      const g = best[i];
      if (!g) continue;
      toWorld(nC, tiles.centre[g.k * 3], tiles.centre[g.k * 3 + 1], tiles.centre[g.k * 3 + 2]);
      tileP.copy(centre).addScaledVector(nC, radius * (1 + THICK)).project(cam);
      // brightest in the middle of its pass, gone at its edges
      const s = Math.min(1, g.s) ** 1.3 * tiles.refl[g.k];
      glint[i].set((tileP.x * 0.5 + 0.5) * W, (tileP.y * 0.5 + 0.5) * H, tilePx, s);
      if (g.l < 2) glintC[i].copy(lampC[g.l]).lerp(v.set(1, 1, 1), 0.55);
      else glintC[i].fromArray(hot.col, (g.l - 2) * 3).normalize().lerp(v.set(1, 1, 1), 0.5);
    }
  }

  /** a laser striking the ball: its soft bloom where it lands, and the beams drawn again where they cross in front
   * of the ball (the laser coming in, and the rays going out toward the eye) */
  const seg = new T.Vector3();
  function overHit(cam: THREE.PerspectiveCamera, W: number, H: number, k: number, r: number) {
    compU.uSegN.value = 0;
    if (!struck.on) return;
    const toPx = (p: THREE.Vector3) => {
      seg.copy(p).project(cam);
      return [(seg.x * 0.5 + 0.5) * W, (seg.y * 0.5 + 0.5) * H];
    };
    const segs = compU.uSegA.value;
    const cols = compU.uSegC.value;
    let n = 0;
    const put = (a: THREE.Vector3, b: THREE.Vector3, c: Vec3, power: number, width: number) => {
      if (n >= SEGS) return;
      const [ax, ay] = toPx(a);
      const [bx, by] = toPx(b);
      segs[n].set(ax, ay, bx, by);
      cols[n].set(c[0] * power, c[1] * power, c[2] * power, width * k);
      n++;
    };
    put(hP.copy(struck.at).addScaledVector(struck.d, -radius * 4), struck.at, struck.c, 1.3 * struck.strength, 1.3);
    const eye = cam.position;
    for (let i = 0; i < rayCount; i++) {
      const ray = rays[i];
      // (one going back past the ball is behind it, where the room draws it)
      if (hN.copy(eye).sub(ray.o).dot(ray.d) <= 0) continue;
      put(ray.o, hR.copy(ray.o).addScaledVector(ray.d, radius * 4), ray.c, 1.6 * ray.power, 0.9);
    }
    compU.uSegN.value = n;
    // the bloom where it lands
    const g = Math.min(compU.uGlintN.value, GLINTS - 1);
    const [x, y] = toPx(struck.at);
    glint[g].set(x, y, r * STEP * TILE * 2, 0.9 * struck.strength);
    glintC[g].set(...mixWhite(struck.c, 0.4));
    compU.uGlintN.value = g + 1;
  }

  /**
   * The ball, drawn: into its own target, just big enough for it and its cap where it is on the screen (the camera's
   * view narrowed to that square, so its pixels are the screen's), then laid over the room's frame with its glow, and
   * the rod. Spinning fast, the tiles are drawn a few times over the turn the shutter saw, each a share as bright.
   */
  function drawBall(cam: THREE.PerspectiveCamera) {
    renderer.getDrawingBufferSize(buffer);
    const W = buffer.x;
    const H = buffer.y;
    const k = W / screen.w;
    const cx = pxX * k;
    const cy = pxY * k;
    const r = pxRadius * k;
    const into = targetFor(Math.ceil(r * 2.32), Math.ceil(r * 2.32));
    const x0 = Math.round(cx - into.width / 2);
    const y0 = Math.round(cy - into.height / 2 - r * 0.04);
    ballCam.copy(cam);
    ballCam.setViewOffset(W, H, x0, y0, into.width, into.height);
    ballCam.updateProjectionMatrix();

    const was = renderer.getRenderTarget();
    const auto = renderer.autoClear;
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(clear);
    renderer.autoClear = false;
    renderer.setRenderTarget(into);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, false);
    const passes = Math.min(room.phone ? 3 : 4, 1 + Math.floor(Math.abs(span) / 0.02));
    if (passes === 1) {
      for (const m of tileMats) {
        m.blending = T.NoBlending;
        m.depthWrite = true;
      }
      tileU.uWeight.value = 1;
      renderer.render(ballScene, ballCam);
    } else {
      for (const m of tileMeshes) m.visible = false;
      renderer.render(ballScene, ballCam);
      for (const m of tileMeshes) m.visible = true;
      core.visible = cap.visible = false;
      for (const m of tileMats) {
        m.blending = T.AdditiveBlending;
        m.depthWrite = false;
      }
      tileU.uWeight.value = 1 / passes;
      const now = phi;
      for (let i = 0; i < passes; i++) {
        shared.uPhi.value = now - (span * i) / passes;
        if (EXACT) shared.uBall.value.copy(ballMatrix(shared.uPhi.value));
        renderer.render(ballScene, ballCam);
      }
      shared.uPhi.value = now;
      if (EXACT) shared.uBall.value.copy(ballMatrix(now));
      core.visible = cap.visible = true;
    }
    renderer.setRenderTarget(was);
    renderer.setClearColor(clear, alpha);

    // laid over the frame
    glints(cam, W, H, r * STEP * TILE);
    overHit(cam, W, H, k, r);
    compU.uTarget.value.set(x0, H - y0 - into.height, into.width, into.height);
    compU.uMid.value.set(cx, H - cy, r);
    const reach = r * compU.uReach.value;
    compU.uQuad.value.set((cx / W) * 2 - 1, 1 - (cy / H) * 2, (reach / W) * 2, (reach / H) * 2);
    rodU.uA.value.copy(up).multiplyScalar(radius * 1.07).add(centre);
    rodU.uB.value.copy(up).multiplyScalar(radius * 30).add(centre);
    renderer.render(screenScene, cam);
    renderer.autoClear = auto;
  }

  // testing (with ?laser-debug): its state, and a way to set its turn and spin
  if (location.search.includes("laser-debug")) {
    (window as unknown as { __mirrorBall: unknown }).__mirrorBall = {
      state: () => ({ phi, spin, sway: sway.toArray(), glints: best.length, top: best[0]?.s ?? 0, lamps: best.map((b) => b.l), x: pxX, y: pxY, r: pxRadius, ready }),
      set(at: { phi?: number; spin?: number }) {
        if (at.phi !== undefined) phi = at.phi;
        if (at.spin !== undefined) spin = at.spin;
      },
      /** a laser onto the ball now (held there with "hold"; "off" ends it and starts no more); its state */
      hit(how?: "hold" | "go" | "off") {
        if (how === "off") {
          hit = null;
          nextAt = Infinity;
        } else if (how) startHit(how === "hold");
        return hit ? { since: clock - hit.at, arrive: hit.arrive, hold: hit.hold, release: hit.release, struck: struck.on, strength: struck.strength, rays: rayCount } : null;
      },
      /**
       * GPU time (ms a frame) of the ball's own draw (its target and the glow laid over the frame), n times back to
       * back, each waited for (a pixel read back), less the waiting alone: calm, then with a laser held on it (it
       * takes a second and a half to land). With the room's own measure (?laser-debug), the room's whole frame the
       * same way, calm and struck: the strike's rays are the room's beams. Ends with no laser on it.
       */
      async measure(n = 60) {
        if (!lastCam) return null;
        const gl = renderer.getContext();
        const px = new Uint8Array(4);
        const whole = (window as unknown as { __laserRoom?: { measure(n: number): number } }).__laserRoom;
        const run = (draw: boolean) => {
          const t0 = performance.now();
          for (let i = 0; i < n; i++) {
            if (draw) drawBall(lastCam!);
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          }
          return (performance.now() - t0) / n;
        };
        const time = () => {
          run(true);
          return { ball: run(true) - run(false), room: whole ? whole.measure(n) : -1 };
        };
        const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
        hit = null;
        nextAt = Infinity;
        await wait(200);
        const calm = time();
        startHit(true);
        await wait(1500);
        const strike = time();
        hit = null;
        nextAt = clock + 3;
        return { calm, strike };
      },
      /** main-thread time (ms) of finding the flashing tiles, once */
      cpu(n = 50) {
        if (!lastCam) return -1;
        renderer.getDrawingBufferSize(buffer);
        const t0 = performance.now();
        for (let i = 0; i < n; i++) glints(lastCam, buffer.x, buffer.y, 10);
        return (performance.now() - t0) / n;
      },
      /** the ball's and the spots' uniforms, to try settings live */
      uniforms: { env: envU, glow: compU, spots: spotU },
      /** hide the ball, or its spots, to judge (or time) the rest without them */
      show(ball = true, thrown = true) {
        screenScene.visible = ball;
        spots.visible = thrown;
      },
    };
  }

  return {
    place(at: FixturePlace) {
      // the ball's box on the page, taken to where the ball hangs in front of the wall: a box at depth z is seen at
      // the page's size from the resting camera (straight down z, see scene.ts placeBay) when it is scaled by k. It
      // fills its box, hanging a little below its middle, as Gabriel's did.
      screen = { w: at.w, h: at.h };
      const rect = renderer.domElement.getBoundingClientRect();
      canvasAt.x = rect.left;
      canvasAt.y = rect.top;
      const box = at.box ?? { x: at.w / 2 - at.h * 0.12, y: at.h * 0.12, w: at.h * 0.24, h: at.h * 0.24 };
      const side = Math.min(box.w, box.h);
      let z = 1;
      for (let pass = 0; pass < 3; pass++) {
        const k = (at.camZ - z) / at.camZ;
        radius = ((FILL * side) / 2 / at.h) * 2 * at.halfH * k;
        rest.set(at.x + ((box.x + box.w / 2) / at.w - 0.5) * 2 * at.halfW * k, (0.5 - (box.y + box.h / 2 + DROP * side) / at.h) * 2 * at.halfH * k, radius * OFF_WALL);
        z = rest.z;
      }
      shared.uFloorY.value = at.floorY;
      // the spots reach about a screen's width from the ball, so they stay in this page's bay of the wall
      spotU.uReach.value = at.halfW * 2.1;
      spotU.uBayHalf.value = at.halfW;
      shared.uR.value = radius;
      shared.uTileW.value = radius * STEP * TILE;
      rodU.uW.value = radius * 0.032;
      // the pin spots hang out in the room in front of it, where the page can't see them
      LAMPS.forEach((l, i) => lampP[i].set(rest.x + l.at[0] * radius, rest.y + l.at[1] * radius, rest.z + l.at[2] * radius));
      shared.uAim.value.copy(rest);
      shared.uLampR.value = radius * LAMP_BEAM;
      placed = true;
      pose();
    },

    beams(out: Beam[], at: { travelling: boolean; palette: [Vec3, Vec3] }) {
      rayCount = 0;
      struck.on = false;
      // (ball-exact: the set of spots a laser's rays throw is drawn only while one is on the ball)
      if (EXACT) spotGeo.instanceCount = tiles.count * LAMPS.length;
      laserU.uLaserC.value.set(0, 0, 0);
      laserU.uLaserS.value.set(0, 0, 0);
      if (!ready) return;
      // not while the camera travels between pages: one under way goes off at once, and none starts for a moment
      if (at.travelling) {
        hit = null;
        quietUntil = clock + 1;
        return;
      }
      const now = laserNow();
      const h = hit;
      if (!now || !h || now.power < 0.004) return;
      const c = at.palette[h.colour];
      const other = at.palette[1 - h.colour];
      const d = hD.copy(aimAt).sub(h.source).normalize();
      // where it meets the ball, if it does
      const outer = radius * (1 + THICK);
      oc.copy(h.source).sub(centre);
      const b = oc.dot(d);
      const miss = Math.sqrt(Math.max(0, oc.lengthSq() - b * b));
      const strength = now.power * (1 - Math.min(1, Math.max(0, (miss - outer * 0.8) / (outer * 0.2))));
      const stop = miss < outer ? -b - Math.sqrt(outer * outer - miss * miss) : undefined;
      out.push({ o: [h.source.x, h.source.y, h.source.z], d: [d.x, d.y, d.z], color: c, power: 1.5 * now.power, k: 0, stop });
      if (stop === undefined || strength < 0.02) return;
      struck.on = true;
      if (EXACT) spotGeo.instanceCount = n2;
      struck.strength = strength;
      struck.at.copy(h.source).addScaledVector(d, stop);
      struck.d.copy(d);
      struck.c = c;
      struck.from.copy(h.source);
      const patch = radius * HIT.patch;
      laserU.uLaserC.value.set(c[0], c[1], c[2]).multiplyScalar(1.1 * strength);
      laserU.uLaserD.value.copy(d);
      laserU.uHitP.value.set(struck.at.x, struck.at.y, struck.at.z, patch);
      laserU.uLaserP.value.copy(h.source);
      laserU.uLaserS.value.set(c[0], c[1], c[2]).multiplyScalar(1.2 * strength);
      // the tiles it lights, the most squarely lit first (ball-exact: where it lands taken into the ball's own space
      // once, and every tile measured from it there, where they sit)
      lit.length = 0;
      const s = radius * (1 + THICK / 2);
      if (EXACT) {
        ballMatrix(phi);
        hR.copy(struck.at).sub(centre).applyMatrix3(ballT).divideScalar(s);
      }
      for (let k = 0; k < tiles.count; k++) {
        const d2 = EXACT ? hP.fromArray(tiles.centre, k * 3).distanceToSquared(hR) * s * s : toWorld(hP, tiles.centre[k * 3], tiles.centre[k * 3 + 1], tiles.centre[k * 3 + 2]).multiplyScalar(s).add(centre).distanceToSquared(struck.at);
        if (d2 > patch * patch * 4) continue;
        toWorld(hN, tiles.normal[k * 3], tiles.normal[k * 3 + 1], tiles.normal[k * 3 + 2]);
        if (-hN.dot(d) < 0.05) continue;
        lit.push({ k, w: Math.exp(-d2 / (patch * patch)) * tiles.refl[k] });
      }
      lit.sort((a, b) => b.w - a.w);
      const most = room.phone ? HIT.raysPhone : HIT.rays;
      for (let i = 0; i < Math.min(most, lit.length); i++) {
        const { k, w } = lit[i];
        if (w < 0.12) break;
        toWorld(hP, tiles.centre[k * 3], tiles.centre[k * 3 + 1], tiles.centre[k * 3 + 2]).multiplyScalar(radius * (1 + THICK)).add(centre);
        toWorld(hN, tiles.normal[k * 3], tiles.normal[k * 3 + 1], tiles.normal[k * 3 + 2]);
        hR.copy(d).addScaledVector(hN, -2 * d.dot(hN));
        const power = strength * w * 0.55;
        addRay(out, hP, hR, mixWhite(c, 0.25), power);
        // the colours parting a little: the room's other colour a hair to one side (on a phone, every third ray), and
        // on a computer a white one to the other side of every third (ball-rays: only off the brightest, see above)
        across.crossVectors(hR, hN).normalize();
        if (RAYS ? i < (room.phone ? 1 : 4) : !room.phone || i % 3 === 0) addRay(out, hP, oc.copy(hR).addScaledVector(across, 0.016).normalize(), mixWhite(other, 0.15), power * 0.4);
        if (!room.phone && (RAYS ? i === 1 : i % 3 === 1)) addRay(out, hP, oc.copy(hR).addScaledVector(across, -0.012).normalize(), [0.95, 0.95, 1], power * 0.25);
      }
    },

    world(at: FixtureWorld) {
      // the room's light, for what the ball reflects: its air in the lasers' two colours, as strong as they are now
      const lit = 0.25 + 0.75 * at.light.lasers;
      const pinkShare = 0.35 + 0.65 * at.light.pink;
      const cyanShare = 0.35 + 0.65 * at.light.cyan;
      shared.uAirA.value.set(...at.palette[0]).multiplyScalar(0.13 * lit * pinkShare);
      shared.uAirB.value.set(...at.palette[1]).multiplyScalar(0.13 * lit * cyanShare);
      envU.uHalo.value.set(at.tube.r, at.tube.g, at.tube.b).multiplyScalar(0.8 * at.signLight);
      // the room's beams, the first of them, for the tiles to reflect
      const beams = Math.min(BEAMS, room.beams.uBeamCount.value);
      for (let i = 0; i < beams; i++) {
        envU.uBeamO.value[i].copy(room.beams.uBeamO.value[i]);
        envU.uBeamD.value[i].copy(room.beams.uBeamD.value[i]);
        envU.uBeamC.value[i].copy(room.beams.uBeamC.value[i]);
      }
      envU.uBeamN.value = beams;
      shared.uFloorY.value = at.floorY;
      // the spots: as bright as the pin spots are, a little more on the beat
      spotU.uGain.value = 4 * (1 + 0.12 * at.light.beat);
      pose();
    },

    draw(cam: THREE.PerspectiveCamera) {
      lastCam = cam;
      const now = performance.now();
      const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 1 / 60;
      lastNow = now;
      if (!placed) return;
      if (!compiling && !room.starting()) compile();
      const before = phi;
      physics(dt);
      pose();
      // a laser on its way to the ball, now and then (only while the ball shows, and not just after a page move)
      if (!hit && ready && clock >= nextAt && clock >= quietUntil && now - drawnAt < 300) {
        startHit(holdFirst);
        holdFirst = false;
      }
      // the shutter: open for half the frame, over which a ball spinning fast is smeared rather than strobed
      span = (phi - before) * 0.5;

      // where it is on the screen, for the pointer (and nothing drawn when it isn't on it)
      ndc.copy(centre).project(cam);
      pxX = (ndc.x * 0.5 + 0.5) * screen.w;
      pxY = (0.5 - ndc.y * 0.5) * screen.h;
      v.set(cam.matrixWorld.elements[4], cam.matrixWorld.elements[5], cam.matrixWorld.elements[6]).multiplyScalar(radius).add(centre).project(cam);
      pxRadius = Math.abs(v.y - ndc.y) * 0.5 * screen.h;
      const onScreen = ndc.z < 1 && pxX + pxRadius * 2 > 0 && pxX - pxRadius * 2 < screen.w && pxY + pxRadius * 2 > 0 && pxY - pxRadius * 2 < screen.h;
      if (!ready || !onScreen) return;
      drawnAt = now;
      drawBall(cam);
    },

    dispose() {
      gone = true;
      ready = false;
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
      if (hovering || grab) body.style.cursor = "";
      if (band) band.style.touchAction = "";
      room.scene.remove(spots);
      target?.dispose();
      for (const g of [spotGeo, base, quad, rodGeo, coreGeo, capGeo]) g.dispose();
      for (const m of [spots, comp, rod, core, cap]) (m.material as THREE.Material).dispose();
      for (const m of tileMeshes) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
        m.dispose();
      }
      hotTex.dispose();
    },
  };
}
