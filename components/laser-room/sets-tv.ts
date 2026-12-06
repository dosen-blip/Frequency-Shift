import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { lightRoom } from "./disco-ball";

// TEMPORARY mockup for the Sets page (offered by public/try-signs.js): an old tube television, and every recorded
// set is a channel. Turn the channel knob (or the buttons under it) to flip between them, with a burst of static;
// press the screen to play that set on the TV itself, in YouTube's privacy-enhanced player, laid over the glass.
// Drag the set to turn it. The sets are read from the page (each set's play link), so nothing is listed twice.
// Still with reduced motion; paused while it is off the screen or the tab is hidden.

type Channel = { id: string; title: string; artists: string; length: string; cover: string; href: string };

const SW = 2.72; // the screen, 16:9
const SH = 1.53;
const BW = 3.9; // the body
const BH = 2.7;
const BD = 2.0;
const SX = -0.42; // the screen sits left of the controls
const SY = 0.05;

const SCREEN_FRAG = /* glsl */ `
  uniform sampler2D map; uniform float time, noise, power;
  varying vec2 vUv;
  float rand(vec2 c){ return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){
    vec2 uv = vUv * 2. - 1.;
    uv *= 1. + dot(uv, uv) * .045;                       // the bulge of the tube
    vec2 st = uv * .5 + .5;
    float ab = .0022 + noise * .01;
    vec3 c = vec3(texture2D(map, st + vec2(ab, 0.)).r, texture2D(map, st).g, texture2D(map, st - vec2(ab, 0.)).b);
    c *= .86 + .14 * sin(st.y * 540. * 3.14159);           // scanlines
    float m = mod(gl_FragCoord.x, 3.);                    // the phosphor stripes
    c *= vec3(m < 1. ? 1.08 : .86, m >= 1. && m < 2. ? 1.08 : .86, m >= 2. ? 1.08 : .86);
    c *= 1. + .07 * smoothstep(.9, 1., fract(st.y * .6 - time * .09));   // a slow rolling band
    c *= .97 + .03 * sin(time * 63.);                     // a faint flicker
    float n = rand(floor(st * vec2(260., 150.)) + fract(time * 7.13) * 91.);
    c = mix(c, vec3(n) * vec3(1., .9, 1.05), noise);      // static between channels
    c *= smoothstep(1.5, .7, length(uv * vec2(.75, .9)));     // a little darker in the corners
    float band = 1. - smoothstep(power * .5, power * .5 + .01, abs(st.y - .5));  // switching on: a line that opens
    c = c * band + vec3(.9, .95, 1.) * band * (1. - power) * 3.;
    if (max(abs(uv.x), abs(uv.y)) > 1.) c = vec3(0.);
    gl_FragColor = vec4(c * 1.3, 1.);
  }`;

function readChannels(): Channel[] {
  return [...document.querySelectorAll<HTMLAnchorElement>("main .set-player__start[data-set-player]")].map((a) => {
    const art = a.closest("article");
    const img = a.querySelector("img");
    return {
      id: a.dataset.setPlayer!,
      title: a.dataset.setTitle ?? "",
      artists: art?.querySelector(".set__title")?.textContent?.trim() ?? "",
      length: a.querySelector(".set-player__length")?.textContent?.trim() ?? "",
      cover: img?.getAttribute("src") ?? "",
      href: a.href,
    };
  });
}

/** a channel's picture: the set's cover with the TV's on-screen channel number and a play line */
function channelTexture(ch: Channel, n: number, img: HTMLImageElement | null) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 576;
  const g = c.getContext("2d")!;
  g.fillStyle = "#07050a";
  g.fillRect(0, 0, 1024, 576);
  if (img) g.drawImage(img, 0, 0, 1024, 576);
  const mono = getComputedStyle(document.documentElement).getPropertyValue("--font-mono").trim() || "monospace";
  g.font = `500 44px ${mono}`;
  g.textBaseline = "top";
  g.textAlign = "right";
  g.shadowColor = "rgba(255,47,154,.9)";
  g.shadowBlur = 14;
  g.fillStyle = "#ffd6ef";
  g.fillText(`CH ${String(n + 1).padStart(2, "0")}`, 984, 34);
  g.textAlign = "left";
  g.textBaseline = "bottom";
  g.font = `500 30px ${mono}`;
  g.shadowColor = "rgba(30,200,255,.9)";
  g.fillStyle = "#e6fbff";
  g.fillText(`▶ PLAY  ${ch.length}`, 40, 540);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

const STYLE = `
.sets-tv{position:relative;margin:0 auto var(--space-5,2rem);width:min(60rem,100%)}
.sets-tv canvas{display:block;width:100%;touch-action:pan-y}
.sets-tv__video{position:absolute;border:0;border-radius:1.6% / 2.8%;background:#000;box-shadow:0 0 2.5rem rgba(255,47,154,.25)}
.sets-tv__controls{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:.5rem;margin-top:.25rem;font:500 .78rem/1 var(--font-mono);letter-spacing:.04em}
.sets-tv__now{min-width:15rem;text-align:center;color:rgba(255,236,246,.85)}
.sets-tv__controls button{min-height:2.4rem;padding:.55rem .95rem;border:1px solid rgba(235,115,193,.55);border-radius:999px;background:transparent;color:#ffd9f1;font:600 .78rem/1 var(--font-body);letter-spacing:.04em;cursor:pointer}
.sets-tv__controls button:hover{background:rgba(235,115,193,.12)}
.sets-tv__controls button:focus-visible{outline:2px solid #ff7ad1;outline-offset:3px}
@media (width<640px){.sets-tv__now{order:-1;flex-basis:100%;min-width:0;margin-bottom:.25rem}}
.sets-tv--on .set--lead .set-player{display:none}
.sets-tv--on .set--lead{margin-top:var(--space-4,1.5rem)}
`;

export function mountSetsTv(box: HTMLElement): () => void {
  const channels = readChannels();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.querySelector("style[data-sets-tv]")) {
    const s = document.createElement("style");
    s.setAttribute("data-sets-tv", "");
    s.textContent = STYLE;
    document.head.appendChild(s);
  }
  document.documentElement.classList.add("sets-tv--on");

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  box.appendChild(canvas);

  const scene = new THREE.Scene();
  const env = lightRoom(renderer);
  scene.environment = env;
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);

  // ---- the set ----
  const tv = new THREE.Group();
  scene.add(tv);
  const plastic = new THREE.MeshStandardMaterial({ color: 0x2b2531, metalness: 0.3, roughness: 0.34, envMapIntensity: 1.1 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x0b090d, metalness: 0.2, roughness: 0.55, envMapIntensity: 0.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd9dbe3, metalness: 1, roughness: 0.18, envMapIntensity: 1.6 });
  const owned: { dispose(): void }[] = [plastic, trim, chrome, env];
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    tv.add(m);
    owned.push(geo);
    return m;
  };
  mesh(new RoundedBoxGeometry(BW, BH, BD, 5, 0.16), plastic);
  mesh(new RoundedBoxGeometry(3.0, 2.15, 1.5, 4, 0.3), plastic, 0, 0.05, -1.45); // the tube's hood
  mesh(new RoundedBoxGeometry(SW + 0.26, SH + 0.26, 0.12, 4, 0.08), trim, SX, SY, BD / 2); // the bezel
  for (const fx of [-1.5, 1.5]) mesh(new THREE.BoxGeometry(0.5, 0.12, 1.3), trim, fx, -BH / 2 - 0.06, 0.1); // feet

  // the glass: a gently bulging plane drawn by the screen shader
  const screenGeo = new THREE.PlaneGeometry(SW, SH, 24, 16);
  const pos = screenGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (SW / 2);
    const y = pos.getY(i) / (SH / 2);
    pos.setZ(i, 0.07 * (1 - 0.5 * x * x - 0.5 * y * y));
  }
  screenGeo.computeVertexNormals();
  const uniforms = {
    map: { value: null as THREE.Texture | null },
    time: { value: 0 },
    noise: { value: 1 },
    power: { value: reduce ? 1 : 0 },
  };
  const screenMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: SCREEN_FRAG,
    toneMapped: false,
  });
  owned.push(screenMat);
  const screen = mesh(screenGeo, screenMat, SX, SY, BD / 2 + 0.065);
  // a sheet of glass over it for the room's reflections
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x000000, metalness: 1, roughness: 0.06, transparent: true, opacity: 0.22, envMapIntensity: 1.4, depthWrite: false,
  });
  owned.push(glassMat);
  const glassGeo = screenGeo.clone();
  const glass = mesh(glassGeo, glassMat, SX, SY, BD / 2 + 0.075);

  // the controls: a channel knob, a volume knob, a grille and a power light
  const CX = 1.5;
  const knobGeo = new THREE.CylinderGeometry(0.21, 0.23, 0.16, 32);
  knobGeo.rotateX(Math.PI / 2);
  const notchGeo = new THREE.BoxGeometry(0.04, 0.17, 0.03);
  notchGeo.translate(0, 0.09, 0.09);
  const knobs: THREE.Group[] = [];
  for (const ky of [0.68, 0.12]) {
    const k = new THREE.Group();
    k.position.set(CX, ky, BD / 2 + 0.08);
    const body = new THREE.Mesh(knobGeo, chrome);
    const notch = new THREE.Mesh(notchGeo, trim);
    k.add(body, notch);
    tv.add(k);
    knobs.push(k);
  }
  owned.push(knobGeo, notchGeo);
  const slotGeo = new THREE.BoxGeometry(0.62, 0.035, 0.03);
  for (let i = 0; i < 9; i++) mesh(slotGeo, trim, CX, -0.38 - i * 0.085, BD / 2 + 0.005);
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2f9a).multiplyScalar(2.5), toneMapped: false });
  owned.push(ledMat);
  mesh(new THREE.SphereGeometry(0.045, 16, 12), ledMat, CX, -1.18, BD / 2 + 0.01);

  // rabbit ears
  const dome = mesh(new THREE.SphereGeometry(0.28, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), plastic, 0.35, BH / 2, -0.3);
  const rodGeo = new THREE.CylinderGeometry(0.022, 0.03, 1.75, 12);
  rodGeo.translate(0, 0.875, 0);
  const tipGeo = new THREE.SphereGeometry(0.055, 16, 12);
  owned.push(rodGeo, tipGeo);
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(dome.position.x, BH / 2 + 0.12, -0.3);
    ear.rotation.set(-0.18, 0, side * 0.52);
    const tip = new THREE.Mesh(tipGeo, chrome);
    tip.position.y = 1.75;
    ear.add(new THREE.Mesh(rodGeo, chrome), tip);
    tv.add(ear);
  }

  // light: pink and cyan from behind, a soft key from the front, and the screen's own glow on the controls
  const pink = new THREE.DirectionalLight(0xff2f9a, 4.5);
  pink.position.set(-5, 2, -4);
  const cyan = new THREE.DirectionalLight(0x1ec8ff, 3.6);
  cyan.position.set(5, 1, -3);
  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(1, 4, 6);
  const glow = new THREE.PointLight(0xa0c8ff, 2.4, 6, 1.6);
  glow.position.set(SX, SY, BD / 2 + 1.2);
  tv.add(glow);
  scene.add(pink, cyan, key);

  // ---- channels ----
  let current = 0;
  const textures: (THREE.Texture | null)[] = channels.map(() => null);
  const tints: THREE.Color[] = channels.map(() => new THREE.Color(0xa0c8ff));
  channels.forEach((ch, i) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      textures[i] = channelTexture(ch, i, img);
      // the screen's glow takes the picture's average colour
      const s = document.createElement("canvas");
      s.width = s.height = 1;
      const g = s.getContext("2d")!;
      g.drawImage(img, 0, 0, 1, 1);
      const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
      tints[i] = new THREE.Color(r / 255, gg / 255, b / 255).lerp(new THREE.Color(1, 1, 1), 0.35);
      if (i === current) uniforms.map.value = textures[i];
    };
    img.src = ch.cover;
  });

  // ---- the buttons under it (keyboard and screen readers use these) ----
  const controls = document.createElement("div");
  controls.className = "sets-tv__controls";
  controls.innerHTML =
    '<button type="button" data-tv="prev" aria-label="Previous channel">‹ CH</button>' +
    '<span class="sets-tv__now" aria-live="polite"></span>' +
    '<button type="button" data-tv="next" aria-label="Next channel">CH ›</button>' +
    '<button type="button" data-tv="play">Play on the TV</button>';
  box.appendChild(controls);
  const now = controls.querySelector<HTMLElement>(".sets-tv__now")!;
  const playButton = controls.querySelector<HTMLButtonElement>('[data-tv="play"]')!;

  let noiseT = reduce ? 0 : 1; // seconds of static left
  let swapAt = -1;
  let knobTurn = 0;
  let video: HTMLIFrameElement | null = null;
  let playing = false;

  function label() {
    const ch = channels[current];
    now.textContent = ch ? `CH ${String(current + 1).padStart(2, "0")} · ${ch.artists} · ${ch.length}` : "No sets yet";
  }
  label();

  function stop() {
    playing = false;
    video?.remove();
    video = null;
    playButton.textContent = "Play on the TV";
  }
  function tune(step: number) {
    if (!channels.length) return;
    stop();
    const next = (current + step + channels.length) % channels.length;
    knobTurn += step * (Math.PI / 6);
    if (reduce) {
      current = next;
      uniforms.map.value = textures[current];
      label();
    } else {
      noiseT = 0.5;
      swapAt = next;
    }
    wake();
  }
  function play() {
    if (playing) return stop();
    if (!channels[current]) return;
    playing = true;
    playButton.textContent = "Stop";
    wake();
  }
  controls.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-tv]");
    if (!b) return;
    if (b.dataset.tv === "prev") tune(-1);
    else if (b.dataset.tv === "next") tune(1);
    else play();
  });

  // ---- turning it with the mouse or a finger ----
  let yaw = 0, pitch = 0, vyaw = 0, vpitch = 0;
  let dragging = false, lastX = 0, lastY = 0;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function hit(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObject(tv, true)[0];
    if (!h) return null;
    if (knobs.some((k) => k.children.includes(h.object))) return "knob";
    if (h.object === screen || h.object === glass) return "screen";
    return "body";
  }
  canvas.addEventListener("pointermove", (e) => {
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      vyaw = dx * 0.006;
      vpitch = dy * 0.003;
      yaw = Math.max(-0.75, Math.min(0.75, yaw + vyaw));
      pitch = Math.max(-0.3, Math.min(0.3, pitch + vpitch));
      wake();
      return;
    }
    const what = hit(e);
    canvas.style.cursor = what === "knob" || what === "screen" ? "pointer" : what ? "grab" : "default";
  });
  canvas.addEventListener("pointerdown", (e) => {
    const what = hit(e);
    if (!what) return;
    if (what === "knob") return tune(1);
    if (what === "screen") return play();
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.style.cursor = "grabbing";
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events have no pointer to capture */
    }
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    canvas.style.cursor = "grab";
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  // ---- size ----
  let w = 0, h = 0;
  function size() {
    // only the width matters (the height follows it), so a change of height does not size it again
    if (box.clientWidth === w) return;
    w = box.clientWidth;
    h = Math.round(w * (w < 640 ? 0.86 : 0.62));
    canvas.style.height = `${h}px`;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const fit = Math.max(4.9 / 2, 6.9 / 2 / camera.aspect) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 2.2, fit * 1.02);
    camera.lookAt(0, 0.55, 0);
    camera.updateProjectionMatrix();
    wake();
  }

  // the video lies over the glass once the set faces you
  const corner = new THREE.Vector3();
  function placeVideo() {
    if (!playing) return;
    const settled = yaw === 0 && pitch === 0;
    if (!video && settled) {
      const ch = channels[current];
      video = document.createElement("iframe");
      video.className = "sets-tv__video";
      video.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ch.id)}?autoplay=1&rel=0&playsinline=1`;
      video.title = ch.title || "Recorded set";
      video.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      video.allowFullscreen = true;
      video.referrerPolicy = "strict-origin-when-cross-origin";
      box.insertBefore(video, controls);
    }
    if (!video) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      corner.set((cx * SW) / 2 * 0.985, (cy * SH) / 2 * 0.985, 0);
      screen.localToWorld(corner).project(camera);
      const px = ((corner.x + 1) / 2) * w, py = ((1 - corner.y) / 2) * h;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    Object.assign(video.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
  }

  // ---- the loop ----
  let raf = 0, visible = true, last = performance.now(), t = 0;
  function wake() {
    if (!raf && visible && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  function frame(nowMs: number) {
    raf = 0;
    // real time throughout, so a slow device is not in slow motion
    const real = Math.min(0.5, (nowMs - last) / 1000);
    last = nowMs;
    t += real;
    uniforms.time.value = t;
    if (!reduce && uniforms.power.value < 1) uniforms.power.value = Math.min(1, uniforms.power.value + real * 1.6);
    if (noiseT > 0) {
      noiseT = Math.max(0, noiseT - real);
      if (swapAt >= 0 && noiseT < 0.25) {
        current = swapAt;
        swapAt = -1;
        uniforms.map.value = textures[current];
        label();
      }
    }
    uniforms.noise.value = reduce ? 0 : Math.min(1, noiseT * 3.2) * 0.92 + 0.02;
    glow.color.lerp(tints[current] ?? glow.color, 0.08);
    glow.intensity = 2.4 * uniforms.power.value * (1 - uniforms.noise.value * 0.4);

    // the channel knob clicks round to its new place
    const knob = knobs[0];
    knob.rotation.z += (-knobTurn - knob.rotation.z) * (1 - Math.exp(-real * 14));

    if (!dragging) {
      const idleYaw = playing || reduce ? 0 : Math.sin(t * 0.35) * 0.14 - 0.34;
      const idlePitch = playing || reduce ? 0 : Math.sin(t * 0.27) * 0.04;
      const k = 1 - Math.exp(-real * (playing ? 7 : 1.6));
      yaw += (idleYaw - yaw) * k;
      pitch += (idlePitch - pitch) * k;
      if (playing && Math.abs(yaw) < 0.02 && Math.abs(pitch) < 0.02) yaw = pitch = 0;
    }
    tv.rotation.set(pitch, yaw, 0);
    renderer.render(scene, camera);
    placeVideo();
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  const ro = new ResizeObserver(size);
  ro.observe(box);
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  });
  io.observe(box);
  const onVis = () => !document.hidden && wake();
  document.addEventListener("visibilitychange", onVis);
  size();

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    document.removeEventListener("visibilitychange", onVis);
    stop();
    textures.forEach((tx) => tx?.dispose());
    owned.forEach((o) => o.dispose());
    renderer.dispose();
    canvas.remove();
    controls.remove();
    document.documentElement.classList.remove("sets-tv--on");
  };
}
