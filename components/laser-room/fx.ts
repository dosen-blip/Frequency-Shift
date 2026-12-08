import * as THREE from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
import { ATMOS_FRAG, BLOOM_BRIGHT_FRAG, BLOOM_DOWN_FRAG, BLOOM_FINAL_FRAG, BLOOM_UP_FRAG, FS_VERT, LASER_FRAG, RAYS_FRAG, SMOKE_FRAG } from "./shaders";
import { tried } from "./try";

/**
 * On trial: a target that keeps no alpha holds three floats in 32 bits (R11F_G11F_B10F) instead of four half floats
 * in 64, half the memory and half the reading and writing; ?try=room-rt for all of them (the frame's own included),
 * ?try=room-rt-side only for the ones on the side (`side`: the bloom's, the sign's light for the rays, the rays).
 * Only where the browser can draw into it (EXT_color_buffer_float, which half floats need as well). The GPU rounds
 * a value it stores this way down, never up, by up to 1/64 of it (1/32 for blue): a frame that is stored three or
 * four times on its way through the passes comes out a few percent darker, bluest first.
 */
export function isLean(renderer: THREE.WebGLRenderer, side = false) {
  return (tried("room-rt") || (side && tried("room-rt-side"))) && renderer.extensions.has("EXT_color_buffer_float");
}
// What a pass that draws into such a target lifts its colour by (LEAN_OUT, see shaders.ts), half the step the GPU
// rounds down by, so that the rounding comes out even. Where a pass adds to the frame, only the frame's own part of
// the sum is lifted (through the blend's factor for it): lifting both came out brighter than before, measured.
export const LEAN_LIFT = [1 + 1 / 128, 1 + 1 / 128, 1 + 1 / 64] as const;
export const leanOut = (on: boolean): Record<string, number> => (on ? { LEAN_OUT: 1 } : {});
export function leanTarget(t: THREE.WebGLRenderTarget, renderer: THREE.WebGLRenderer, side = false) {
  if (!isLean(renderer, side)) return t;
  t.texture.format = THREE.RGBFormat;
  t.texture.type = THREE.UnsignedInt101111Type;
  return t;
}

/**
 * The trials of shortcuts in the room's shaders, each a switch of its own (see scene.ts for the list): those that
 * leave every pixel as it was share room-exact; those that change a little each have their own.
 */
export const shaderTrials = (): Record<string, number> => ({
  ...(tried("room-exact") ? { ROOM_EXACT: 1 } : {}),
  ...(tried("room-reflect-cut") ? { ROOM_REFLECT_CUT: 1 } : {}),
  ...(tried("room-smoke-shadow") ? { SMOKE_SHADOW_CHEAP: 1 } : {}),
  ...(tried("room-grade") ? { ROOM_GRADE: 1 } : {}),
});

/** On trial (?try=room-mediump): the colour-only passes in medium precision (their screen positions stay high) */
const mediump = (m: THREE.ShaderMaterial) => {
  if (tried("room-mediump")) {
    m.precision = "mediump";
    m.defines = { ...m.defines, POST_MEDIUMP: 1 };
  }
  return m;
};
export { mediump as postPrecision };

const hash = (x: number) => {
  const s = Math.sin(x * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * The sign's power. Boot: dead, a run of failed strikes, then it catches (at `ignite`). After that a steady hum
 * with the odd dip. Adapted from the OFF GRID hero, without its blackouts: here the lasers carry the movement.
 */
export class Power {
  value = 0;
  private dip: { start: number; dur: number } | null = null;
  private next = 14 + Math.random() * 6;

  /** `restless`: a tube that never quite settles, dipping every couple of seconds (the page that isn't there) */
  constructor(
    private readonly strike: number,
    private readonly ignite: number,
    readonly restless = false,
  ) {
    if (restless) this.next = 1.5 + Math.random() * 2;
  }

  update(dt: number, t: number) {
    let v =
      0.95 + 0.03 * Math.sin(t * 2.1) * Math.sin(t * 0.67) + 0.02 * (hash(Math.floor(t * 24)) - 0.5);
    if (t < this.ignite) {
      if (t < this.strike) v = 0;
      else {
        const slot = Math.floor(t * 11);
        const on = hash(slot) > (t < this.ignite - 0.6 ? 0.74 : 0.45);
        v = on ? 0.3 + 0.6 * hash(slot * 3.1) : 0.015;
      }
    } else {
      v *= Math.min(1, (t - this.ignite) / 0.18 + 0.55);
      if (!this.dip && t > this.next) this.dip = { start: t, dur: 0.3 + Math.random() * 0.4 };
      if (this.dip) {
        const p = (t - this.dip.start) / this.dip.dur;
        if (p >= 1) {
          this.dip = null;
          this.next = t + (this.restless ? 1.2 + Math.random() * 2.4 : 9 + Math.random() * 9);
        } else v *= 1 - (this.restless ? 0.6 : 0.35) * Math.sin(Math.PI * p);
      }
    }
    this.value += (v - this.value) * Math.min(1, dt * 50);
    return this.value;
  }
}

/** The sign flaring: on ignition, and when clicked. */
export class Flare {
  private lastAt = -100;
  private lastAmp = 0;

  fire(t: number, amp = 1) {
    this.lastAt = t;
    this.lastAmp = amp;
  }

  flare(t: number) {
    const age = t - this.lastAt;
    return age < 0 ? 0 : Math.exp(-age * 3.5) * this.lastAmp;
  }
}

/**
 * Smoke and god rays. Both are soft and dear by the pixel (a raymarch, a many-tap blur), so each is drawn into a
 * small target of its own, and one full-screen pass lays them over the scene.
 */
export class AtmospherePass extends Pass {
  readonly occ: THREE.WebGLRenderTarget;
  readonly smoke: THREE.WebGLRenderTarget;
  readonly rays: THREE.WebGLRenderTarget;
  /** shared by the materials, so a uniform relinked here reaches all of them */
  readonly uniforms: Record<string, THREE.IUniform>;
  private readonly quad: FullScreenQuad;
  private readonly smokeQuad: FullScreenQuad;
  private readonly raysQuad: FullScreenQuad;
  /** smoke resolution: 0 = full, 1 = half, 2 = a quarter (each way); the rays are at least halved */
  private readonly smokeShift: number;
  /** whether any of the sign is on the screen: with none of it there, there are no rays to draw (set by the scene) */
  signInView = true;
  private readonly full: { steps: number; taps: number };

  constructor({
    taps,
    hazeCount,
    steps,
    noise,
    smokeShift = 0,
    renderer,
  }: {
    taps: number;
    hazeCount: number;
    steps: number;
    noise: THREE.Data3DTexture;
    smokeShift?: number;
    renderer: THREE.WebGLRenderer;
  }) {
    super();
    this.smokeShift = smokeShift;
    this.full = { steps, taps };
    const target = () =>
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.occ = target();
    this.smoke = target();
    this.rays = target();
    this.uniforms = {
      tDiffuse: { value: null },
      tOcc: { value: this.occ.texture },
      tSmoke: { value: this.smoke.texture },
      tRays: { value: this.rays.texture },
      uSmokeTexel: { value: new THREE.Vector2() },
      uLightA: { value: new THREE.Vector2(0.4, 0.5) },
      uLightB: { value: new THREE.Vector2(0.6, 0.5) },
      uDensity: { value: 0.5 },
      uWeight: { value: 0.005 },
      uDecay: { value: 0.968 },
      uRays: { value: 0 },
      uRayCol: { value: new THREE.Color(1, 0.3, 0.7) },
      uTime: { value: 0 },
      uNoise: { value: noise },
      uSmoke: { value: 1 },
      uSmokeLight: { value: 3.2 },
      uSigma: { value: 0.42 },
      uLight: { value: 0 },
      uLightCol: { value: new THREE.Color() },
      uHazeL: { value: Array.from({ length: hazeCount }, () => new THREE.Vector4()) },
      uEye: { value: new THREE.Vector3() },
      uInvViewProj: { value: new THREE.Matrix4() },
      uFloorY: { value: -2 },
      uFog: { value: 0 },
      uFogH: { value: 0.45 },
      uFogCover: { value: 0.06 },
      uFogAmb: { value: new THREE.Color() },
      uFogSigma: { value: 1.6 },
      uSteps: { value: steps },
      uTaps: { value: taps },
      uSignSeen: { value: 1 },
    };
    const trials = shaderTrials();
    this.quad = new FullScreenQuad(
      mediump(new THREE.ShaderMaterial({ uniforms: this.uniforms, defines: { ...trials, ...leanOut(isLean(renderer)) }, vertexShader: FS_VERT, fragmentShader: ATMOS_FRAG })),
    );
    this.raysQuad = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: FS_VERT,
        fragmentShader: RAYS_FRAG,
        defines: { TAPS: taps, ...leanOut(isLean(renderer, true)) },
      }),
    );
    this.smokeQuad = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: FS_VERT,
        fragmentShader: SMOKE_FRAG,
        defines: { NHAZE: hazeCount, STEPS: steps, VOL_Z: "7.0", ...trials },
      }),
    );
  }

  setSize(w: number, h: number) {
    this.occ.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    const sw = Math.max(1, w >> this.smokeShift);
    const sh = Math.max(1, h >> this.smokeShift);
    this.smoke.setSize(sw, sh);
    const raysShift = Math.max(1, this.smokeShift);
    this.rays.setSize(Math.max(1, w >> raysShift), Math.max(1, h >> raysShift));
    // the soft upsample only matters when the smoke is drawn smaller than the screen
    (this.uniforms.uSmokeTexel.value as THREE.Vector2).set(
      this.smokeShift ? 1 / sw : 0,
      this.smokeShift ? 1 / sh : 0,
    );
  }

  /**
   * How finely the soft layers are sampled, 0..1 of the tier's own: the smoke's steps and the rays' taps. Both are
   * drawn small and blurred, so they are the first thing to give when the frame rate asks.
   */
  setDetail(share: number) {
    this.uniforms.uSteps.value = Math.max(8, Math.round(this.full.steps * share));
    this.uniforms.uTaps.value = Math.max(8, Math.round(this.full.taps * share));
  }

  /**
   * The rows of the screen this draws (full-size pixels from the bottom, as the GPU counts them), or the whole of it.
   * A frame of the room can be drawn a band at a time over a few of the screen's frames (see scene.ts drawWorld):
   * the smoke is drawn for the band and a couple of its own pixels either side (the composite blurs it by one), the
   * rays only with the first band (they are a blur across the whole screen, drawn small), the composite for the band.
   */
  band: { y0: number; y1: number; first: boolean } | null = null;

  render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ) {
    const band = this.band;
    this.uniforms.uSignSeen.value = this.signInView ? 1 : 0;
    if (band) {
      const k = 1 << this.smokeShift;
      const y0 = Math.max(0, Math.floor(band.y0 / k) - 2);
      const y1 = Math.min(this.smoke.height, Math.ceil(band.y1 / k) + 2);
      this.smoke.scissor.set(0, y0, this.smoke.width, y1 - y0);
      this.smoke.scissorTest = true;
    }
    renderer.setRenderTarget(this.smoke);
    this.smokeQuad.render(renderer);
    this.smoke.scissorTest = false;
    // the rays are a blur of the sign's own light on the screen: with the sign off it (down the page, looking at
    // the floor) or dark, there is nothing to blur, and what the target still holds is left out of the composite
    const rays = this.uniforms.uRays.value as number;
    if (this.signInView && rays > 0) {
      if (!band || band.first) {
        renderer.setRenderTarget(this.rays);
        this.raysQuad.render(renderer);
      }
    } else this.uniforms.uRays.value = 0;
    this.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
    this.uniforms.uRays.value = rays;
  }

  /** every program this pass draws with, to be compiled ahead of the first frame */
  materials(): THREE.Material[] {
    return [this.quad, this.smokeQuad, this.raysQuad].map((q) => q.material as THREE.Material);
  }

  dispose() {
    this.occ.dispose();
    this.smoke.dispose();
    this.rays.dispose();
    for (const q of [this.quad, this.smokeQuad, this.raysQuad]) {
      (q.material as THREE.Material).dispose();
      q.dispose();
    }
  }
}

/** The lasers, added over the scene at full resolution (see LASER_FRAG). */
export class LaserPass extends Pass {
  readonly uniforms: Record<string, THREE.IUniform>;
  private readonly quad: FullScreenQuad;

  constructor({ maxBeams, maxSheets, maxCards, noise, surface, renderer }: { maxBeams: number; maxSheets: number; maxCards: number; noise: THREE.Data3DTexture; surface: THREE.Texture; renderer: THREE.WebGLRenderer }) {
    super();
    this.uniforms = {
      tDiffuse: { value: null },
      uNoise: { value: noise },
      uSurface: { value: surface },
      uTile: { value: 5.5 },
      uInvViewProj: { value: new THREE.Matrix4() },
      uEye: { value: new THREE.Vector3() },
      uFloorY: { value: -2 },
      uTime: { value: 0 },
      uPixAngle: { value: 0.001 },
      uGain: { value: 1 },
      uHaze: { value: 0.8 },
      uReflect: { value: 1 },
      uWidth: { value: 0.012 },
      uHalo: { value: 0.012 },
      uSpot: { value: 1 },
      uBeamCount: { value: 0 },
      uReflectCount: { value: 0 },
      uSpotA: { value: 0 },
      uSpotB: { value: 0 },
      uBeamO: { value: Array.from({ length: maxBeams }, () => new THREE.Vector4()) },
      uBeamD: { value: Array.from({ length: maxBeams }, () => new THREE.Vector4()) },
      uBeamC: { value: Array.from({ length: maxBeams }, () => new THREE.Vector4()) },
      uFog: { value: 0 },
      uFogH: { value: 0.45 },
      uFogBeam: { value: 1.6 },
      uSheetGain: { value: 0.9 },
      tSmoke: { value: null },
      uSheetCount: { value: 0 },
      uSheetO: { value: Array.from({ length: maxSheets }, () => new THREE.Vector4()) },
      uSheetN: { value: Array.from({ length: maxSheets }, () => new THREE.Vector4()) },
      uSheetU: { value: Array.from({ length: maxSheets }, () => new THREE.Vector4()) },
      uSheetC: { value: Array.from({ length: maxSheets }, () => new THREE.Vector3()) },
      uCardCount: { value: 0 },
      uCardA: { value: Array.from({ length: maxCards }, () => new THREE.Vector4()) },
      uCardB: { value: Array.from({ length: maxCards }, () => new THREE.Vector4()) },
      uCardFog: { value: 0.35 },
      uBins: { value: null },
      uBinShift: { value: 6 },
    };
    this.quad = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: FS_VERT,
        fragmentShader: LASER_FRAG,
        defines: { MAXB: maxBeams, MAXSHEETS: maxSheets, MAXCARDS: maxCards, ...shaderTrials(), ...leanOut(isLean(renderer)) },
      }),
    );
  }

  render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  materials(): THREE.Material[] {
    return [this.quad.material as THREE.Material];
  }

  dispose() {
    (this.quad.material as THREE.Material).dispose();
    this.quad.dispose();
  }
}

/**
 * On trial (?try=room-bloom): the bloom as a chain of ever smaller copies of the frame's bright parts, each made from
 * the one before, then summed back up the chain (a dual filter, after Kawase and Jimenez), in place of three's
 * UnrealBloomPass. Eight small targets instead of eleven, ten fewer full clears, and about a third of the texture
 * reads: the costly part of the old one is two wide blurs at half the frame's size, here a four-tap step.
 *
 * Tuned to the old glow, not to look like a new one: the bright parts are picked out exactly as before (the same
 * threshold on a half-size copy), and each level's share (WEIGHTS) was fitted so that the glow round a stroke falls
 * off as the old one's did, within a few percent from the stroke's edge out to 500 pixels of the frame, with the
 * same light in it all told. It needs eight levels (down to a 256th of the frame), not five: the old glow's widest
 * part spreads about 250 pixels, and five levels of this filter only reach about half that.
 */
const BLOOM_LEVELS = 8;
// each level's share of the glow, finest first (fitted to UnrealBloomPass at strength .42, radius .82: see above)
const BLOOM_WEIGHTS = [0, 0.2767, 0.3081, 0.4659, 0.4945, 0.5916, 0.7505, 0.7792];
// the steps up into the finest levels take four taps; the rest (tiny targets) a nine-tap tent
const BLOOM_NEAR = 2;
export class DualBloomPass extends Pass {
  readonly mips: THREE.WebGLRenderTarget[];
  threshold: number;
  private readonly quad = new FullScreenQuad();
  private readonly bright: THREE.ShaderMaterial;
  private readonly down: THREE.ShaderMaterial;
  private readonly upNear: THREE.ShaderMaterial;
  private readonly upWide: THREE.ShaderMaterial;
  private readonly final: THREE.ShaderMaterial;

  constructor({ threshold, renderer }: { threshold: number; renderer: THREE.WebGLRenderer }) {
    super();
    this.needsSwap = false;
    this.threshold = threshold;
    this.mips = Array.from({ length: BLOOM_LEVELS }, () => leanTarget(new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }), renderer, true));
    const own = isLean(renderer, true);
    const frame = isLean(renderer);
    const make = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number> = {}, lean = own) =>
      mediump(new THREE.ShaderMaterial({ uniforms, defines: { ...defines, ...leanOut(lean) }, vertexShader: FS_VERT, fragmentShader, depthTest: false, depthWrite: false }));
    this.bright = make(BLOOM_BRIGHT_FRAG, { tDiffuse: { value: null }, uThreshold: { value: threshold } });
    this.down = make(BLOOM_DOWN_FRAG, { tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2() } });
    // (the steps up, and the last over the frame, are blends: lifting what they add came out brighter than it was,
    // measured, so they are left as they are: see LEAN_LIFT)
    const up = (near: boolean) => {
      const m = make(BLOOM_UP_FRAG, { tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2() }, uGain: { value: 1 } }, near ? { NEAR: 1 } : {}, false);
      // added to what the level holds (its own copy, made on the way down), which counts for its share
      m.blending = THREE.CustomBlending;
      m.blendEquation = THREE.AddEquation;
      m.blendSrc = THREE.OneFactor;
      m.blendDst = THREE.ConstantColorFactor;
      return m;
    };
    this.upNear = up(true);
    this.upWide = up(false);
    this.final = make(BLOOM_FINAL_FRAG, { tDiffuse: { value: null } }, {}, false);
    this.final.blending = THREE.CustomBlending;
    this.final.blendSrc = THREE.OneFactor;
    // (the frame's own part of the sum lifted with the glow's, when the frame rounds down: see LEAN_LIFT)
    this.final.blendDst = frame ? THREE.ConstantColorFactor : THREE.OneFactor;
    this.final.blendColor.setRGB(...LEAN_LIFT);
  }

  setSize(width: number, height: number) {
    let w = Math.round(width / 2);
    let h = Math.round(height / 2);
    for (const m of this.mips) {
      m.setSize(Math.max(1, w), Math.max(1, h));
      w = Math.round(w / 2);
      h = Math.round(h / 2);
    }
  }

  render(renderer: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    const auto = renderer.autoClear;
    // every step covers its whole target, or adds to what is there: nothing to clear
    renderer.autoClear = false;
    const q = this.quad;
    const texel = (m: THREE.WebGLRenderTarget, u: THREE.IUniform) => (u.value as THREE.Vector2).set(1 / m.width, 1 / m.height);
    // the bright parts, at half size
    this.bright.uniforms.tDiffuse.value = read.texture;
    this.bright.uniforms.uThreshold.value = this.threshold;
    q.material = this.bright;
    renderer.setRenderTarget(this.mips[0]);
    q.render(renderer);
    // down the chain
    q.material = this.down;
    for (let i = 1; i < this.mips.length; i++) {
      this.down.uniforms.tDiffuse.value = this.mips[i - 1].texture;
      texel(this.mips[i - 1], this.down.uniforms.uTexel);
      renderer.setRenderTarget(this.mips[i]);
      q.render(renderer);
    }
    // and back up it: each level becomes its own share of itself plus everything coarser
    const last = this.mips.length - 1;
    for (let i = last - 1; i >= 0; i--) {
      const m = i < BLOOM_NEAR ? this.upNear : this.upWide;
      m.uniforms.tDiffuse.value = this.mips[i + 1].texture;
      texel(this.mips[i + 1], m.uniforms.uTexel);
      // (the coarsest level is read as it was made: its share goes in on its way up)
      m.uniforms.uGain.value = i === last - 1 ? BLOOM_WEIGHTS[last] : 1;
      m.blendColor.setRGB(BLOOM_WEIGHTS[i], BLOOM_WEIGHTS[i], BLOOM_WEIGHTS[i]);
      q.material = m;
      renderer.setRenderTarget(this.mips[i]);
      q.render(renderer);
    }
    // over the frame
    this.final.uniforms.tDiffuse.value = this.mips[0].texture;
    q.material = this.final;
    renderer.setRenderTarget(read);
    q.render(renderer);
    renderer.autoClear = auto;
  }

  materials(): THREE.Material[] {
    return [this.bright, this.down, this.upNear, this.upWide, this.final];
  }

  dispose() {
    for (const m of this.mips) m.dispose();
    for (const m of this.materials()) m.dispose();
    this.quad.dispose();
  }
}
