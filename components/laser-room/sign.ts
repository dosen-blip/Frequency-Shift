import * as THREE from "three";
import { tried } from "./try";
import { offThread, yieldToPage } from "./worker";

// Builds the neon sign from the brand SVGs (the FS monogram over the FREQUENCY SHIFT wordmark, laid out exactly as
// the hero's own lockup lays them out) and turns it into everything the scene needs:
//  - solid letters: the artwork's outlines extruded into channel letters, so the sign has real depth and its
//    returns catch the light as the camera moves,
//  - the shape the tube faces are lit with (alpha, mipmapped so a blurred level tells the middle of a stroke from
//    its edge),
//  - a padded copy blurred by mipmap that the wall and floor use as the sign's near light and reflection,
//  - virtual point lights placed on the tubes, weighted by how much tube is under them.
// Adapted from the OFF GRID hero's wordmark loader.
//
// Trials, each behind ?try=<name> (see try.ts), judged one at a time before any is kept. Without them every sign's
// shape is 4096 texels wide, whatever its shape or wherever it hangs: a tall sign (the small print's pause) is
// 4096 by 5627, 117 MB of GPU memory with its mipmaps, and the room keeps four signs.
//  - sign-cap: the shape is sized to the sign as it shows (its CSS size on this screen, with the face's sharper read
//    and the launch's nearer camera allowed for), at most 2048 across on a phone and 3072 on a computer, and never
//    past what the GPU can hold. The hot cores are read at a blur level that moves with the size (lodShift), so they
//    blur the same share of the sign as before.
//  - sign-r8: the shape and the glow are one channel each (the face reads only the shape's coverage, the wall and
//    floor only the glow's grey): a quarter of the memory, the same numbers in it.
//  - sign-hidden: a neon hung out of sight (above the top of the screen on every page but home, and the Events
//    page's disc behind its mirror ball) is built 512 across and flat: it is never seen, only its light is, and that
//    comes from the blurred copy and the point lights.
//  - sign-mesh: the letters' sides joined into outlines, simplified (a quarter of a trace texel off at most) and
//    indexed, so far fewer triangles; the god rays' source drawn from the face alone (the sides drew black there).
//    The sides face the way traceLetters' do: by the way each runs (left to right, or down where steep), not by which
//    side the letter is on, so with one-sided drawing only the returns facing right and up show, as now. The one
//    change: a steep diagonal's return, finely striped now (its pieces alternate), is solid.
//  - sign-canvas: the two canvases nothing reads back (the shape and the glow) drawn on the GPU, without
//    willReadFrequently. (The shape is still read back once, small, for the sides and the lights.)
//  - sign-free: the shape's and glow's canvases let go once they are on the GPU (they were kept in memory beside
//    their textures for as long as the sign was).

/**
 * Where each artwork sits in the lockup, in any unit (CSS pixels, when measured from the page). A part is either
 * brand artwork (an SVG's `url`) or drawn here (`draw`: white on the canvas, inside its box): the other pages'
 * rooms hang neon of their own, not the wordmark (see rooms.ts).
 */
export type SignPart = { x: number; y: number; w: number; h: number } & (
  | { url: string; draw?: undefined }
  | { url?: undefined; draw: (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void }
);
export type SignLayout = {
  width: number;
  height: number;
  parts: SignPart[];
  /** false when the first part is not the monogram: nothing in the sign waves */
  monogram?: boolean;
  /** hung out of sight (see rooms.ts neonUnseen): only its light is ever seen (used by the sign-hidden trial) */
  unseen?: boolean;
};

export type Sign = {
  /** solid letters: x and y span -0.5..0.5 of the sign's box, z runs from 0 (the face) to -1 (the back). The
   * sides come first; the last six vertices are the face, a plane the size of the box. */
  geometry: THREE.BufferGeometry;
  texture: THREE.Texture;
  /** width / height of the sign */
  aspect: number;
  /** the monogram (the first part): its centre in the sign's box and its radius in box heights */
  icon: { x: number; y: number; r: number };
  glow: THREE.Texture;
  /** the sign's width as a share of the glow texture's width (the rest is room for light to spread) */
  glowFill: number;
  glowAspect: number;
  /** virtual point lights in the sign's uv (0..1, y up), w = share of the total power */
  lights: { x: number; y: number; w: number }[];
  /** the brightest few lights, for the haze */
  hazeLights: { x: number; y: number; w: number }[];
  /** how many mip levels finer the shape is than a 4096-wide one (0 without the trials; -1 at 2048): a level read
   * for its blur (the face's hot cores) moves by this, so it blurs the same share of the sign */
  lodShift: number;
  /** the face alone, for the god rays' source (sign-mesh trial only) */
  face?: THREE.BufferGeometry;
  /** how long it took to build, in ms (for measuring) */
  built: number;
  dispose(): void;
};

const SIGN_W = 4096; // the face is drawn straight from this: twice the screen's own pixels across a wide sign
const PAD = 0.02; // padding round the artwork in the shape texture, as a share of its width
const GLOW_W = 1024;
const GLOW_H = 512;
const GLOW_FILL = 0.62;

// sign-cap: the face reads its shape a little sharper than the screen asks (a bias of -0.75, see SIGN_FRAG), so it
// wants 2^0.75 texels to a pixel; and the launch's camera comes about a fifth nearer than the resting one
// (LAUNCH_CAM in scene.ts), so the sign shows that much larger while it strikes
const FACE_READ = 2 ** 0.75;
const LAUNCH_NEAR = 1.2;
const CAP_PHONE = 2048;
const CAP_COMPUTER = 3072;
// sign-hidden: a neon out of sight, its longer side
const UNSEEN_SIZE = 512;

/** the shape texture's width: 4096, or under the trials, what the sign needs where it hangs */
function shapeWidth(layout: SignLayout, frameW: number, frameH: number, phone: boolean, maxSize: number) {
  const across = (long: number) => Math.max(8, Math.round(frameW >= frameH ? long : (long * frameW) / frameH));
  if (layout.unseen && tried("sign-hidden")) return across(UNSEEN_SIZE);
  if (!tried("sign-cap")) return SIGN_W;
  // the layout is in CSS pixels (the frame round it too); the room is drawn at two device pixels to one at most
  const dpr = Math.min(typeof devicePixelRatio === "number" && devicePixelRatio > 0 ? devicePixelRatio : 1, 2);
  const need = Math.max(frameW, frameH) * dpr * FACE_READ * LAUNCH_NEAR;
  const cap = Math.min(phone ? CAP_PHONE : CAP_COMPUTER, maxSize);
  return across(Math.min(cap, Math.max(512, Math.ceil(need / 256) * 256)));
}

/** The desktop hero's lockup (see .neon-lockup in globals.css): the monogram at 35% of the width, then the wordmark. */
export function defaultLayout(base = ""): SignLayout {
  const w = 1000;
  const icon = 350;
  const gap = 40;
  const wordH = w / (1455.54 / 102.77);
  return {
    width: w,
    height: icon + gap + wordH,
    parts: [
      { url: `${base}/media/brand/fs-icon-neon.svg`, x: (w - icon) / 2, y: 0, w: icon, h: icon },
      { url: `${base}/media/brand/frequency-shift-wordmark-neon.svg`, x: 0, y: icon + gap, w, h: wordH },
    ],
  };
}

// The hero's SVGs carry their own CSS (an ignite animation that starts nearly invisible): drop it and paint every
// path plain white, so the artwork reads the same drawn into a canvas and parsed into outlines.
function plain(svg: string) {
  return svg.replace(/<style[\s\S]*?<\/style>/g, "<style>path{fill:#fff;stroke:none}</style>");
}

function loadImage(svg: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("The sign artwork did not load"));
    };
    image.src = url;
  });
}

/**
 * The letters' sides, traced from the artwork's coverage with marching squares at half coverage: one wall quad per
 * contour segment, from the face (z = 0) back to z = -1. Normals come from the coverage's gradient, so curves shade
 * smoothly. `frame` maps a grid point to the sign's box (the padded frame's size, its padding, the layout's size);
 * `aspect` is the box's width over its height, which the normals are stretched by so that the mesh's stretch to the
 * sign's size leaves them true. Self-contained: it runs in a worker as its own source (see worker.ts).
 */
function traceLetters(
  a: Float32Array,
  W: number,
  H: number,
  frame: [frameW: number, frameH: number, padX: number, width: number, height: number],
  aspect: number,
): { pos: Float32Array; nrm: Float32Array } {
  const [frameW, frameH, padX, lw, lh] = frame;
  const toBox = (gx: number, gy: number): [number, number] => [
    (((gx + 0.5) / W) * frameW - padX) / lw - 0.5,
    0.5 - (((gy + 0.5) / H) * frameH - padX) / lh,
  ];
  const ISO = 0.5;
  const at = (x: number, y: number) => a[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  const pos: number[] = [];
  const nrm: number[] = [];
  // the outward normal at a point: down the coverage's slope (grid y runs down, the box's runs up)
  const normal = (x: number, y: number): [number, number] => {
    const xi = Math.round(x);
    const yi = Math.round(y);
    const gx = at(xi + 1, yi) - at(xi - 1, yi) + 0.5 * (at(xi + 1, yi - 1) - at(xi - 1, yi - 1) + at(xi + 1, yi + 1) - at(xi - 1, yi + 1));
    const gy = at(xi, yi + 1) - at(xi, yi - 1) + 0.5 * (at(xi - 1, yi + 1) - at(xi - 1, yi - 1) + at(xi + 1, yi + 1) - at(xi + 1, yi - 1));
    const nx = -gx;
    const ny = gy;
    const l = Math.hypot(nx, ny) || 1;
    return [(nx / l) * aspect, ny / l];
  };
  const wall = (x0: number, y0: number, x1: number, y1: number) => {
    const [ax, ay] = toBox(x0, y0);
    const [bx, by] = toBox(x1, y1);
    const [anx, any] = normal(x0, y0);
    const [bnx, bny] = normal(x1, y1);
    pos.push(ax, ay, 0, bx, by, 0, bx, by, -1, ax, ay, 0, bx, by, -1, ax, ay, -1);
    nrm.push(anx, any, 0, bnx, bny, 0, bnx, bny, 0, anx, any, 0, bnx, bny, 0, anx, any, 0);
  };
  const cross = (p: number, q: number) => (ISO - p) / (q - p);
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const tl = a[y * W + x];
      const tr = a[y * W + x + 1];
      const br = a[(y + 1) * W + x + 1];
      const bl = a[(y + 1) * W + x];
      const c = (tl > ISO ? 8 : 0) | (tr > ISO ? 4 : 0) | (br > ISO ? 2 : 0) | (bl > ISO ? 1 : 0);
      if (c === 0 || c === 15) continue;
      // where the edge crosses each side of the cell: top, right, bottom, left
      const e = [
        () => [x + cross(tl, tr), y],
        () => [x + 1, y + cross(tr, br)],
        () => [x + cross(bl, br), y + 1],
        () => [x, y + cross(tl, bl)],
      ];
      const seg = (i: number, j: number) => {
        const [x0, y0] = e[i]();
        const [x1, y1] = e[j]();
        wall(x0, y0, x1, y1);
      };
      const centre = (tl + tr + br + bl) / 4 > ISO;
      switch (c) {
        case 1: case 14: seg(3, 2); break;
        case 2: case 13: seg(2, 1); break;
        case 3: case 12: seg(3, 1); break;
        case 4: case 11: seg(0, 1); break;
        case 6: case 9: seg(0, 2); break;
        case 7: case 8: seg(3, 0); break;
        // saddles: the middle of the cell decides which corners join
        case 5: if (centre) { seg(0, 3); seg(1, 2); } else { seg(0, 1); seg(3, 2); } break;
        case 10: if (centre) { seg(0, 1); seg(3, 2); } else { seg(0, 3); seg(1, 2); } break;
      }
    }
  }
  // the face: the whole box, drawn with the artwork's coverage
  pos.push(-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0);
  for (let i = 0; i < 6; i++) nrm.push(0, 0, 1);
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm) };
}

// sign-mesh: how far a simplified outline may stray from the traced one, in trace texels
const OUTLINE_TOLERANCE = 0.25;
/**
 * The letters' sides as traceLetters makes them, with far fewer triangles (the sign-mesh trial): the same marching
 * squares, but each contour's pieces joined into one outline (neighbouring cells share the point where the outline
 * crosses their common edge), the outline simplified (no point of it moves more than `tol` trace texels), and the
 * walls drawn from shared vertices (indexed). Each wall faces the way traceLetters' would: its pieces run left to
 * right, or top to bottom where they are steep, whichever side the letter is on (so the same returns show; see the
 * note in the trial list). Normals as traceLetters'. Self-contained: it runs in a worker as its own source.
 */
function traceOutlines(
  a: Float32Array,
  W: number,
  H: number,
  frame: [frameW: number, frameH: number, padX: number, width: number, height: number],
  aspect: number,
  tol: number,
): { pos: Float32Array; nrm: Float32Array; index: Uint32Array } {
  const [frameW, frameH, padX, lw, lh] = frame;
  const ISO = 0.5;
  const at = (x: number, y: number) => a[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  const cross = (p: number, q: number) => (ISO - p) / (q - p);
  // the points where outlines cross the grid's edges: a horizontal edge (x,y)-(x+1,y) is 2(yW+x), a vertical one
  // (x,y)-(x,y+1) is 2(yW+x)+1
  const ids = new Map<number, number>();
  const px: number[] = [];
  const py: number[] = [];
  const point = (key: number, x: number, y: number) => {
    let i = ids.get(key);
    if (i === undefined) {
      i = px.length;
      ids.set(key, i);
      px.push(x);
      py.push(y);
    }
    return i;
  };
  // each point is on two pieces (one in each cell either side of its edge)
  const segA: number[] = [];
  const segB: number[] = [];
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const tl = a[y * W + x];
      const tr = a[y * W + x + 1];
      const br = a[(y + 1) * W + x + 1];
      const bl = a[(y + 1) * W + x];
      const c = (tl > ISO ? 8 : 0) | (tr > ISO ? 4 : 0) | (br > ISO ? 2 : 0) | (bl > ISO ? 1 : 0);
      if (c === 0 || c === 15) continue;
      const e = (k: number) => {
        if (k === 0) return point(2 * (y * W + x), x + cross(tl, tr), y);
        if (k === 1) return point(2 * (y * W + x + 1) + 1, x + 1, y + cross(tr, br));
        if (k === 2) return point(2 * ((y + 1) * W + x), x + cross(bl, br), y + 1);
        return point(2 * (y * W + x) + 1, x, y + cross(tl, bl));
      };
      const seg = (i: number, j: number) => {
        segA.push(e(i));
        segB.push(e(j));
      };
      const centre = (tl + tr + br + bl) / 4 > ISO;
      switch (c) {
        case 1: case 14: seg(3, 2); break;
        case 2: case 13: seg(2, 1); break;
        case 3: case 12: seg(3, 1); break;
        case 4: case 11: seg(0, 1); break;
        case 6: case 9: seg(0, 2); break;
        case 7: case 8: seg(3, 0); break;
        case 5: if (centre) { seg(0, 3); seg(1, 2); } else { seg(0, 1); seg(3, 2); } break;
        case 10: if (centre) { seg(0, 1); seg(3, 2); } else { seg(0, 3); seg(1, 2); } break;
      }
    }
  }
  const n = px.length;
  const link0 = new Int32Array(n).fill(-1);
  const link1 = new Int32Array(n).fill(-1);
  const join = (p: number, s: number) => {
    if (link0[p] < 0) link0[p] = s;
    else link1[p] = s;
  };
  for (let s = 0; s < segA.length; s++) {
    join(segA[s], s);
    join(segB[s], s);
  }
  const used = new Uint8Array(segA.length);
  // from point p along piece s, to the far end of the chain: the points passed
  const walk = (p: number, s: number, out: number[]) => {
    while (s >= 0 && !used[s]) {
      used[s] = 1;
      const q = segA[s] === p ? segB[s] : segA[s];
      out.push(q);
      p = q;
      s = link0[q] === s ? link1[q] : link0[q];
    }
  };
  // the points of a chain worth keeping: Douglas-Peucker, an outline at a time
  const simplify = (pts: number[], closed: boolean): number[] => {
    const m = pts.length;
    if (m < 3) return pts;
    const keep = new Uint8Array(m);
    let ends: [number, number][];
    if (closed) {
      // split at the point furthest from the first
      let far = 0;
      let best = -1;
      for (let i = 1; i < m; i++) {
        const d = (px[pts[i]] - px[pts[0]]) ** 2 + (py[pts[i]] - py[pts[0]]) ** 2;
        if (d > best) [best, far] = [d, i];
      }
      keep[0] = keep[far] = 1;
      ends = [[0, far], [far, m]];
    } else {
      keep[0] = keep[m - 1] = 1;
      ends = [[0, m - 1]];
    }
    const stack = ends;
    while (stack.length) {
      const [i0, i1] = stack.pop()!;
      if (i1 - i0 < 2) continue;
      const p0 = pts[i0];
      const p1 = pts[i1 % m];
      const dx = px[p1] - px[p0];
      const dy = py[p1] - py[p0];
      const len = Math.hypot(dx, dy);
      let worst = -1;
      let at = -1;
      for (let i = i0 + 1; i < i1; i++) {
        const q = pts[i];
        const d = len > 1e-9 ? Math.abs((px[q] - px[p0]) * dy - (py[q] - py[p0]) * dx) / len : Math.hypot(px[q] - px[p0], py[q] - py[p0]);
        if (d > worst) [worst, at] = [d, i];
      }
      if (worst > tol) {
        keep[at] = 1;
        stack.push([i0, at], [at, i1]);
      }
    }
    return pts.filter((_, i) => keep[i]);
  };
  const toBox = (gx: number, gy: number): [number, number] => [
    (((gx + 0.5) / W) * frameW - padX) / lw - 0.5,
    0.5 - (((gy + 0.5) / H) * frameH - padX) / lh,
  ];
  const normal = (x: number, y: number): [number, number] => {
    const xi = Math.round(x);
    const yi = Math.round(y);
    const gx = at(xi + 1, yi) - at(xi - 1, yi) + 0.5 * (at(xi + 1, yi - 1) - at(xi - 1, yi - 1) + at(xi + 1, yi + 1) - at(xi - 1, yi + 1));
    const gy = at(xi, yi + 1) - at(xi, yi - 1) + 0.5 * (at(xi - 1, yi + 1) - at(xi - 1, yi - 1) + at(xi + 1, yi + 1) - at(xi + 1, yi - 1));
    const nx = -gx;
    const ny = gy;
    const l = Math.hypot(nx, ny) || 1;
    return [(nx / l) * aspect, ny / l];
  };
  const pos: number[] = [];
  const nrm: number[] = [];
  const index: number[] = [];
  for (let s0 = 0; s0 < segA.length; s0++) {
    if (used[s0]) continue;
    // both ways from this piece: an outline comes back to where it started; a chain cut by the grid's edge doesn't
    const fwd: number[] = [segA[s0]];
    const p0 = segA[s0];
    const s1 = link0[p0] === s0 ? link1[p0] : link0[p0];
    walk(p0, s0, fwd);
    const closed = fwd[fwd.length - 1] === p0;
    let chain = fwd;
    if (closed) chain = fwd.slice(0, -1);
    else {
      const back: number[] = [];
      walk(p0, s1, back);
      chain = back.reverse().concat(fwd);
    }
    const kept = simplify(chain, closed);
    if (kept.length < 2) continue;
    const base = pos.length / 3;
    for (const p of kept) {
      const [bx, by] = toBox(px[p], py[p]);
      const [nx, ny] = normal(px[p], py[p]);
      pos.push(bx, by, 0, bx, by, -1);
      nrm.push(nx, ny, 0, nx, ny, 0);
    }
    const m = kept.length;
    for (let i = 0; i < (closed ? m : m - 1); i++) {
      const j = (i + 1) % m;
      // which way the wall runs (grid y runs down): as traceLetters' pieces do
      const dx = px[kept[j]] - px[kept[i]];
      const dy = py[kept[j]] - py[kept[i]];
      const flip = Math.abs(dy) > Math.abs(dx) ? dy < 0 : dx < 0;
      const [u, v] = flip ? [j, i] : [i, j];
      const u0 = base + 2 * u;
      const v0 = base + 2 * v;
      index.push(u0, v0, v0 + 1, u0, v0 + 1, u0 + 1);
    }
  }
  // the face: the whole box, drawn with the artwork's coverage, last
  const f = pos.length / 3;
  pos.push(-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0);
  for (let i = 0; i < 4; i++) nrm.push(0, 0, 1);
  index.push(f, f + 1, f + 2, f, f + 2, f + 3);
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), index: new Uint32Array(index) };
}

export async function loadSign(
  layout: SignLayout,
  {
    grid = [6, 4] as [number, number],
    hazeCount = 6,
    /** a phone's room (sign-cap sizes its shape smaller) */
    phone = false,
    /** the GPU's largest texture, once the room's renderer knows it */
    maxSize = Infinity,
  } = {},
): Promise<Sign> {
  const startedAt = performance.now();
  const unseen = !!layout.unseen && tried("sign-hidden");
  const images = await Promise.all(
    layout.parts.map(async (p) => {
      if (!p.url) return null;
      const response = await fetch(p.url);
      if (!response.ok) throw new Error(`The sign artwork did not load: ${p.url}`);
      return loadImage(plain(await response.text()));
    }),
  );
  const aspect = layout.width / layout.height;

  // the texture's frame: the layout plus a little padding, so the blurred levels have room at the edges
  const padX = layout.width * PAD;
  const frameW = layout.width + padX * 2;
  const frameH = layout.height + padX * 2;
  const width = shapeWidth(layout, frameW, frameH, phone, maxSize);
  const scale = width / frameW;
  const height = Math.round(frameH * scale);
  // nothing reads these two back (the shape is read once more, drawn small into a canvas of its own)
  const gpuCanvas = tried("sign-canvas");

  // ---- the shape: white, with the artwork's coverage as alpha
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d", { willReadFrequently: !gpuCanvas })!;
  c.fillStyle = c.strokeStyle = "#fff";
  layout.parts.forEach((p, i) => {
    const box = [(p.x + padX) * scale, (p.y + padX) * scale, p.w * scale, p.h * scale] as const;
    const image = images[i];
    if (image) c.drawImage(image, ...box);
    else if (p.draw) {
      c.save();
      p.draw(c, ...box);
      c.restore();
    }
  });
  // (each of the heavy steps below is a task of its own: the page gets a turn between them)
  await yieldToPage();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 8;
  // the texture covers the padded frame; the geometry covers the layout. Map one onto the other in the shader.
  texture.repeat.set(layout.width / frameW, layout.height / frameH);
  texture.offset.set(padX / frameW, padX / frameH);
  texture.userData = { width, height };
  if (tried("sign-r8")) {
    // one channel: the coverage, taken as the red of the premultiplied white (so red is alpha), read as .r (MARK_R)
    texture.format = THREE.RedFormat;
    texture.premultiplyAlpha = true;
  }

  // ---- solid letters: the sides are traced from the artwork as the browser draws it (not parsed from the SVG
  // paths, whose holes and overlaps do not all survive a triangulator), so they follow every stroke exactly; the
  // face is the drawn artwork itself, on a plane over them. A neon out of sight (sign-hidden) is the face alone.
  const frame: [number, number, number, number, number] = [frameW, frameH, padX, layout.width, layout.height];
  let traced: Promise<{ pos: Float32Array; nrm: Float32Array; index?: Uint32Array }>;
  if (unseen) traced = Promise.resolve(faceOnly());
  else {
    const CW = 1536;
    const CH = Math.max(8, Math.round((CW * height) / width));
    const trace = document.createElement("canvas");
    trace.width = CW;
    trace.height = CH;
    const t = trace.getContext("2d", { willReadFrequently: true })!;
    t.drawImage(canvas, 0, 0, CW, CH);
    const td = t.getImageData(0, 0, CW, CH).data;
    const alpha = new Float32Array(CW * CH);
    for (let i = 0; i < alpha.length; i++) alpha[i] = td[i * 4 + 3] / 255;
    traced = tried("sign-mesh") ? offThread(traceOutlines, alpha, CW, CH, frame, aspect, OUTLINE_TOLERANCE) : offThread(traceLetters, alpha, CW, CH, frame, aspect);
  }
  await yieldToPage();

  // ---- glow texture: the sign, centred with room around it, as greyscale light
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = GLOW_W;
  glowCanvas.height = GLOW_H;
  const g = glowCanvas.getContext("2d", { willReadFrequently: !gpuCanvas })!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, GLOW_W, GLOW_H);
  let drawW = GLOW_W * GLOW_FILL;
  let drawH = drawW / aspect;
  if (drawH > GLOW_H * 0.8) {
    // a tall sign (the phone's stacked lockup) fits the height instead
    drawH = GLOW_H * 0.8;
    drawW = drawH * aspect;
  }
  const glowFill = drawW / GLOW_W;
  const sx = padX * scale;
  g.drawImage(canvas, sx, sx, canvas.width - sx * 2, canvas.height - sx * 2, (GLOW_W - drawW) / 2, (GLOW_H - drawH) / 2, drawW, drawH);
  const glow = new THREE.CanvasTexture(glowCanvas);
  glow.colorSpace = THREE.NoColorSpace;
  glow.generateMipmaps = true;
  glow.minFilter = THREE.LinearMipmapLinearFilter;
  glow.magFilter = THREE.LinearFilter;
  glow.wrapS = glow.wrapT = THREE.ClampToEdgeWrapping;
  glow.userData = { width: GLOW_W, height: GLOW_H };
  if (tried("sign-r8")) glow.format = THREE.RedFormat;
  if (tried("sign-free")) {
    // on the GPU now, and never sent again (a lost context ends the room): the canvases can go
    texture.onUpdate = () => {
      canvas.width = canvas.height = 1;
      texture.onUpdate = null;
    };
    glow.onUpdate = () => {
      glowCanvas.width = glowCanvas.height = 1;
      glow.onUpdate = null;
    };
  }

  // ---- a small copy for measuring (the layout only, no padding)
  const SW = 192;
  const SH = Math.max(8, Math.round(SW / aspect));
  const small = document.createElement("canvas");
  small.width = SW;
  small.height = SH;
  const s = small.getContext("2d", { willReadFrequently: true })!;
  s.drawImage(canvas, sx, sx, canvas.width - sx * 2, canvas.height - sx * 2, 0, 0, SW, SH);
  const data = s.getImageData(0, 0, SW, SH).data;
  const w = new Float32Array(SW * SH);
  for (let i = 0; i < w.length; i++) w[i] = data[i * 4 + 3] / 255;

  // ---- virtual point lights: one per grid cell, at the tubes' centre of mass in that cell
  const [gx, gy] = aspect < 1.6 ? [grid[1], grid[0]] : grid; // a tall sign gets more rows than columns
  const lights: Sign["lights"] = [];
  for (let cy = 0; cy < gy; cy++) {
    for (let cx = 0; cx < gx; cx++) {
      let sum = 0;
      let mx = 0;
      let my = 0;
      const x0 = Math.floor((cx / gx) * SW);
      const x1 = Math.floor(((cx + 1) / gx) * SW);
      const y0 = Math.floor((cy / gy) * SH);
      const y1 = Math.floor(((cy + 1) / gy) * SH);
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const v = w[y * SW + x];
          sum += v;
          mx += v * x;
          my += v * y;
        }
      }
      if (sum > 0) lights.push({ x: (mx / sum + 0.5) / SW, y: 1 - (my / sum + 0.5) / SH, w: sum });
    }
  }
  const { pos, nrm, index } = await traced;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  if (index) geometry.setIndex(new THREE.BufferAttribute(index, 1));
  let face: THREE.BufferGeometry | undefined;
  if (tried("sign-mesh")) {
    const f = faceOnly();
    face = new THREE.BufferGeometry();
    face.setAttribute("position", new THREE.Float32BufferAttribute(f.pos, 3));
    face.setAttribute("normal", new THREE.Float32BufferAttribute(f.nrm, 3));
  }
  const total = lights.reduce((a, l) => a + l.w, 0) || 1;
  lights.forEach((l) => (l.w /= total));
  // a fixed-size uniform array: pad with powerless lights
  while (lights.length < grid[0] * grid[1]) lights.push({ x: 0.5, y: 0.5, w: 0 });
  const hazeLights = [...lights].sort((a, b) => b.w - a.w).slice(0, hazeCount);
  const hazeTotal = hazeLights.reduce((a, l) => a + l.w, 0) || 1;
  const haze = hazeLights.map((l) => ({ ...l, w: l.w / hazeTotal }));

  return {
    geometry,
    texture,
    aspect,
    glow,
    glowFill,
    icon: (() => {
      // no monogram: a ring far off the sign, so nothing on it is inside the ring's wave
      if (layout.monogram === false) return { x: 40, y: 40, r: 0.01 };
      const p = layout.parts[0];
      return { x: (p.x + p.w / 2) / layout.width - 0.5, y: 0.5 - (p.y + p.h / 2) / layout.height, r: p.w / 2 / layout.height };
    })(),
    glowAspect: GLOW_W / GLOW_H,
    lights,
    hazeLights: haze,
    lodShift: Math.log2(width / SIGN_W),
    face,
    built: performance.now() - startedAt,
    dispose() {
      geometry.dispose();
      face?.dispose();
      texture.dispose();
      glow.dispose();
    },
  };
}

/** the face alone: a plane the size of the sign's box (the last six vertices traceLetters makes) */
function faceOnly() {
  return {
    pos: new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]),
    nrm: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]),
  };
}

/**
 * What a sign holds, for measuring (window.__laserRoom.signs() with ?laser-debug): each texture's size and its bytes
 * on the GPU with its mipmaps, the canvas still kept in memory behind it, and the letters' triangles.
 */
export function signStats(sg: Sign) {
  const tex = (t: THREE.Texture) => {
    const img = t.image as { width: number; height: number };
    const [w, h] = [t.userData.width ?? img.width, t.userData.height ?? img.height];
    const bpp = t.format === THREE.RedFormat ? 1 : 4;
    return { w, h, channels: bpp, gpuBytes: Math.round((w * h * bpp * 4) / 3), canvasBytes: img.width * img.height * 4 };
  };
  const g = sg.geometry;
  const geomBytes = (geo: THREE.BufferGeometry) =>
    Object.values(geo.attributes).reduce((a, at) => a + (at as THREE.BufferAttribute).array.byteLength, 0) + (geo.index?.array.byteLength ?? 0);
  const shape = tex(sg.texture);
  const glow = tex(sg.glow);
  return {
    shape,
    glow,
    triangles: (g.index ? g.index.count : g.attributes.position.count) / 3,
    vertices: g.attributes.position.count,
    occluderTriangles: sg.face ? 2 : (g.index ? g.index.count : g.attributes.position.count) / 3,
    geometryBytes: geomBytes(g),
    gpuBytes: shape.gpuBytes + glow.gpuBytes + geomBytes(g),
    canvasBytes: shape.canvasBytes + glow.canvasBytes,
    built: Math.round(sg.built * 10) / 10,
  };
}
