import * as THREE from "three";

// A real mirror ball, hung where a page's neon sign would be (TEMPORARY: offered as the Events page's sign on the
// practice site, see public/try-signs.js). Hundreds of small mirror tiles on a dark ball reflect a room of pink, cyan
// and white light, so they flash as it turns; the brightest few throw a star. It turns slowly by itself; grab it
// with the mouse (or a finger, sideways) and fling it, and it spins and slows back to its own pace.
// Still with reduced motion until you spin it; paused while it is off the screen or the tab is hidden.

const TILE_RINGS = 26;

/** a room of coloured light for the tiles to reflect: dark, with glowing panels and strips in the site's colours */
export function lightRoom(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x26202e);
  const glow = (color: number, strength: number) =>
    new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    scene.add(m);
  };
  const strip = new THREE.PlaneGeometry(0.35, 7);
  const panel = new THREE.PlaneGeometry(2.4, 1.4);
  const dot = new THREE.SphereGeometry(0.35, 12, 8);
  // pink and cyan strips all round the walls, like the lasers' sources
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    add(strip, glow(i % 2 ? 0x1ec8ff : 0xff2f9a, 3.2), Math.sin(a) * 6, 0, Math.cos(a) * 6, a);
  }
  // a few big soft panels and hot points of white
  add(panel, glow(0xffffff, 2.4), -3, 3.5, 3, 0.6, -0.5);
  add(panel, glow(0xff7ad1, 2), 4, -2, 2.5, -0.9, 0.3);
  add(panel, glow(0x7fe6ff, 2), 1, 4, -4, 3, -0.6);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996;
    const y = 1 - (i / 17) * 2;
    const r = Math.sqrt(1 - y * y);
    add(dot, glow(0xffffff, 6), Math.cos(a) * r * 6, y * 6, Math.sin(a) * r * 6);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.015).texture;
  pmrem.dispose();
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return env;
}

/** a four-pointed star of light, for the brightest tiles */
function starTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.12, "rgba(255,240,250,0.8)");
  grad.addColorStop(0.4, "rgba(255,150,220,0.12)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = "lighter";
  for (const [w, h] of [[128, 5], [5, 128]]) {
    const line = g.createLinearGradient(64 - w / 2, 64 - h / 2, 64 + w / 2, 64 + h / 2);
    line.addColorStop(0, "rgba(255,255,255,0)");
    line.addColorStop(0.5, "rgba(255,255,255,0.95)");
    line.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = line;
    g.fillRect(64 - w / 2, 64 - h / 2, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function mountDiscoBall(box: HTMLElement): () => void {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "disco-ball";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "A mirror ball. Drag it to spin it.");
  Object.assign(canvas.style, {
    position: "absolute",
    left: "-12%",
    width: "124%",
    cursor: "default",
    touchAction: "pan-y",
    pointerEvents: "auto",
  });
  if (getComputedStyle(box).position === "static") box.style.position = "relative";
  box.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.environment = lightRoom(renderer);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 4.6);

  // the ball: hung a little below the middle, its chain running up out of the box
  const rig = new THREE.Group();
  rig.position.y = -0.18;
  scene.add(rig);
  const ball = new THREE.Group();
  rig.add(ball);
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.985, 48, 32), new THREE.MeshStandardMaterial({ color: 0x0b0a0d, roughness: 0.6, metalness: 0.4 })));

  // the tiles: rings of small square mirrors from pole to pole, each set a hair askew so they flash at their own moment
  const step = Math.PI / TILE_RINGS;
  const spots: { pos: THREE.Vector3; normal: THREE.Vector3 }[] = [];
  for (let i = 0; i < TILE_RINGS; i++) {
    const lat = -Math.PI / 2 + step * (i + 0.5);
    const count = Math.max(4, Math.round((Math.PI * 2 * Math.cos(lat)) / step));
    for (let j = 0; j < count; j++) {
      const lon = (j / count) * Math.PI * 2 + (i % 2) * (Math.PI / count);
      const n = new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
      spots.push({ pos: n.clone(), normal: n });
    }
  }
  const tileSize = step * 0.9;
  const tiles = new THREE.InstancedMesh(
    new THREE.BoxGeometry(tileSize, tileSize, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xe4e7ee, metalness: 1, roughness: 0.14, envMapIntensity: 2.3 }),
    spots.length,
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 0, 1);
  const tilt = new THREE.Euler();
  const tint = new THREE.Color();
  spots.forEach((s, k) => {
    q.setFromUnitVectors(up, s.normal);
    tilt.set((Math.random() - 0.5) * 0.09, (Math.random() - 0.5) * 0.09, (Math.random() - 0.5) * 0.3);
    q.multiply(new THREE.Quaternion().setFromEuler(tilt));
    m.compose(s.pos, q, new THREE.Vector3(1, 1, 1));
    tiles.setMatrixAt(k, m);
    tint.setScalar(0.82 + Math.random() * 0.18);
    tiles.setColorAt(k, tint);
  });
  ball.add(tiles);

  // the chain runs up to the ceiling (the top of the page), where a small mount holds it; size() sets its length
  const metal = new THREE.MeshStandardMaterial({ color: 0x9a9aa3, metalness: 1, roughness: 0.3 });
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 8), metal);
  rig.add(chain);
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.11, 0.12, 16),
    new THREE.MeshStandardMaterial({ color: 0xb8b8c2, metalness: 1, roughness: 0.25 }),
  );
  cap.position.y = 1.02;
  rig.add(cap);
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 24), metal);
  rig.add(mount);

  // a pink and a cyan light from either side, for colour on the tiles as they come round
  const pink = new THREE.PointLight(0xff2f9a, 18, 12);
  pink.position.set(-3, 1.5, 3);
  const cyan = new THREE.PointLight(0x1ec8ff, 16, 12);
  cyan.position.set(3, -1, 2.5);
  scene.add(pink, cyan);

  // stars on the few tiles turned most squarely between the key light and the eye
  const starTex = starTexture();
  const stars = Array.from({ length: 7 }, () => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: starTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }),
    );
    s.scale.setScalar(0.5);
    scene.add(s);
    return s;
  });
  const key = new THREE.Vector3(-0.45, 0.6, 1).normalize();
  const half = new THREE.Vector3().copy(key).add(new THREE.Vector3(0, 0, 1)).normalize();
  const wn = new THREE.Vector3();
  const wp = new THREE.Vector3();

  // ---------- spinning ----------
  const IDLE = reduce ? 0 : 0.35; // its own pace, radians a second
  let spin = IDLE;
  let lean = 0; // a tilt toward you or away while you drag up or down; it swings back
  let leanVel = 0;
  let drag: { id: number; x: number; y: number; t: number } | null = null;
  const onDown = (e: PointerEvent) => {
    if (!onBall(e)) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // (a pointer the browser no longer tracks: the drag still works while it stays over the ball)
    }
    canvas.style.cursor = "grabbing";
    kick();
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) canvas.style.cursor = onBall(e) ? "grab" : "default";
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now();
    const dt = Math.max(1, now - drag.t) / 1000;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    const per = 4 / Math.max(1, canvas.clientWidth); // a full drag across the ball is most of a turn
    ball.rotation.y += dx * per;
    spin = THREE.MathUtils.lerp(spin, (dx * per) / dt, 0.6);
    lean = THREE.MathUtils.clamp(lean + dy * per * 0.5, -0.5, 0.5);
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.t = now;
    kick();
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    canvas.style.cursor = "grab";
    spin = THREE.MathUtils.clamp(spin, -14, 14);
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  // ---------- drawing ----------
  // The canvas runs from the top of the page (the ceiling) down to just under the box. The ball keeps its square
  // at the bottom of it, as before; the camera's view is stretched upward over the rest, so the chain reaches the top.
  const HALF = Math.tan(THREE.MathUtils.degToRad(15)) * 4.6; // half the square's height, at the ball
  let w = 0;
  let h = 0;
  let extra = 0;
  const size = () => {
    const b = box.getBoundingClientRect();
    const side = Math.round(b.width * 1.24);
    // the ball's square, centred on the box, measured from the top of the page
    const top = Math.max(0, Math.round(b.top + scrollY + b.height / 2 - side / 2));
    const nh = side + top;
    if (!side || (side === w && nh === h)) return;
    w = side;
    h = nh;
    extra = top;
    canvas.style.top = `${Math.round(b.height / 2 - side / 2) - top}px`;
    canvas.style.height = `${h}px`;
    renderer.setSize(w, h, false);
    camera.aspect = 1;
    camera.setViewOffset(w, w, 0, -extra, w, h);
    camera.updateProjectionMatrix();
    // the chain, from the ball's cap to the ceiling
    const ceiling = HALF + (extra / w) * HALF * 2 - rig.position.y;
    chain.scale.y = ceiling - 1.05;
    chain.position.y = 1.05 + chain.scale.y / 2;
    mount.position.y = ceiling - 0.04;
  };
  // only the ball itself is grabbed: anywhere else on the canvas is just the room
  const onBall = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const cx = r.left + w / 2;
    const cy = r.top + extra + w / 2 - (rig.position.y / (HALF * 2)) * w;
    const rad = (1.05 / (HALF * 2)) * w;
    return Math.hypot(e.clientX - cx, e.clientY - cy) < rad;
  };
  const ro = new ResizeObserver(() => {
    size();
    kick();
  });
  ro.observe(box);

  let visible = true;
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    kick();
  });
  io.observe(canvas);

  let raf = 0;
  let last = 0;
  const moving = () => !reduce || drag || Math.abs(spin) > 0.01 || Math.abs(lean) > 0.002;
  function frame(now: number) {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    size();
    if (!drag) {
      // a flung ball slows back to its own pace; the lean swings back level
      spin = IDLE + (spin - IDLE) * Math.exp(-dt * 0.9);
      if (reduce && Math.abs(spin) < 0.01) spin = 0;
      ball.rotation.y += spin * dt;
      leanVel += (-lean * 30 - leanVel * 5) * dt;
      lean += leanVel * dt;
    }
    ball.rotation.x = lean;
    ball.updateMatrixWorld();

    // the stars: the tiles facing most squarely along the half-way line between the key light and the eye
    const best: [number, number][] = [];
    for (let k = 0; k < spots.length; k++) {
      wn.copy(spots[k].normal).transformDirection(ball.matrixWorld);
      if (wn.z < 0.2) continue;
      const d = wn.dot(half);
      if (d < 0.985) continue;
      best.push([d, k]);
    }
    best.sort((a, b) => b[0] - a[0]);
    stars.forEach((s, i) => {
      const hit = best[i];
      const mat = s.material as THREE.SpriteMaterial;
      if (!hit) {
        mat.opacity *= 0.8;
        return;
      }
      wp.copy(spots[hit[1]].pos).multiplyScalar(1.02).applyMatrix4(ball.matrixWorld);
      s.position.copy(wp);
      const strength = (hit[0] - 0.985) / 0.015;
      mat.opacity = Math.min(1, strength * 1.4);
      s.scale.setScalar(0.25 + 0.45 * strength);
      mat.rotation = now / 1400 + i;
    });

    renderer.render(scene, camera);
    if (moving()) kick();
  }
  function kick() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const onVis = () => {
    last = 0;
    kick();
  };
  document.addEventListener("visibilitychange", onVis);
  size();
  kick();

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    document.removeEventListener("visibilitychange", onVis);
    renderer.dispose();
    canvas.remove();
  };
}
