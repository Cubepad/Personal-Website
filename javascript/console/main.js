// Puts the console on the page: lighting, movement, and mouse / touch / keyboard.
// Every movement runs on a spring, so it overshoots and settles like the rest of
// the site. With "Reduce motion" on, things go straight to where they belong.
import {
  Color, DirectionalLight, Group, Mesh, MeshBasicMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, Raycaster, Scene, SphereGeometry, BackSide, Vector2, WebGLRenderer,
} from "../vendor/three.min.js";
import { buildConsole } from "./model.js";
import { createScreen } from "./screen.js";

const stage = document.getElementById("console-stage");
const canvas = document.getElementById("console-canvas");
const statusEl = document.getElementById("console-status");
const link = document.getElementById("console-project-link");
const reduced = () => document.documentElement.classList.contains("reduce-motion");

class Spring {
  constructor(x = 0, stiffness = 120, damping = 11) {
    Object.assign(this, { x, v: 0, to: x, stiffness, damping });
  }
  step(dt) {
    if (reduced()) return (this.x = this.to), void (this.v = 0);
    this.v += ((this.to - this.x) * this.stiffness - this.v * this.damping) * dt;
    this.x += this.v * dt;
  }
}

try {
  await document.fonts.load("700 40px Geist").catch(() => {});
  start();
} catch (error) {
  console.error(error);
  canvas.hidden = true;
  stage.querySelector(".console-fallback").hidden = false;
}

function start() {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 100);

  /* ---------- Light: a room with soft panels, which the shell reflects ---------- */
  const pmrem = new PMREMGenerator(renderer);
  const reflections = (walls, panels) => {
    const room = new Scene();
    room.add(new Mesh(new SphereGeometry(20), new MeshBasicMaterial({ color: walls, side: BackSide })));
    for (const [color, power, w, h, x, y, z] of panels) {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    }
    return pmrem.fromScene(room, 0.03).texture;
  };
  const rooms = {
    dark: reflections(0x0a1550, [
      [0xffffff, 9, 7, 2.5, 1, 8, 4], // overhead softbox
      [0x4d88ff, 12, 2, 9, -9, 1, 3], // blue strip, left
      [0xc9d6ff, 5, 1.5, 7, 9, 2, 4], // pale strip, right
      [0x2f5bff, 6, 9, 3, 0, -8, 3], // blue from below
      [0xffffff, 3, 5, 4, -4, 4, -9], // for the back
    ]),
    light: reflections(0xd6e2ff, [
      [0xffffff, 9, 7, 2.5, 1, 8, 4],
      [0xffffff, 3, 2, 9, -9, 1, 3],
      [0x8fadff, 3, 1.5, 7, 9, 2, 4],
      [0x5f8aff, 1.6, 9, 3, 0, -8, 3],
      [0xffffff, 3, 5, 4, -4, 4, -9],
    ]),
  };
  pmrem.dispose();
  const key = new DirectionalLight(0xffffff, 1.6);
  key.position.set(-2, 4, 6);
  scene.add(key);

  function applyTheme() {
    const isLight = document.body.classList.contains("light-theme");
    scene.environment = isLight ? rooms.light : rooms.dark;
    key.intensity = isLight ? 2 : 1.6;
    model.setLight(isLight);
    screen.setLight(isLight);
    light = isLight;
    dirty = true;
  }

  /* ---------- Parts that move ---------- */
  const float = new Group(); // place on the stage + idle bob
  const jelly = new Group(); // squash and stretch
  float.add(jelly);
  scene.add(float);

  const REST = { yaw: -0.4, pitch: 0.2, zoom: 1 }; // lying around, a little turned
  const yaw = new Spring(-2.4, 70, 9);
  const pitch = new Spring(0.6, 90, 9);
  const zoom = new Spring(1, 90, 13);
  const drop = new Spring(3.4, 75, 9.5); // falls in from above
  const squash = new Spring(0, 260, 12);
  const keys = { a: new Spring(0, 700, 24), b: new Spring(0, 700, 24), dx: new Spring(0, 600, 20), dy: new Spring(0, 600, 20) };
  yaw.to = REST.yaw;
  pitch.to = REST.pitch;
  drop.to = 0;

  let engaged = false; // held up to play, facing you
  let face = 0; // half turns: even shows the front, odd the back
  let grab = null; // the drag, button or touch in progress
  let idle = 0;

  function aim() {
    const front = face % 2 === 0;
    yaw.to = face * Math.PI + (engaged && front ? 0 : REST.yaw);
    pitch.to = engaged && front ? 0.05 : REST.pitch;
    zoom.to = engaged && front ? model.layout.turn ? 1.07 : 1.12 : 1;
  }
  function engage(on) {
    if (on && face % 2) face += yaw.x > face * Math.PI ? 1 : -1; // turn back to the front
    engaged = on;
    idle = 0;
    aim();
  }

  /* ---------- Screen ---------- */
  let view = "boot";
  const label = (p) => (p.url?.includes("github.com") ? `${p.title} on GitHub` : `Visit ${p.title}`);
  const screen = createScreen({
    projects: softwareProjects, // project-data.js
    reduced,
    on: {
      status: (s) => (statusEl.textContent = s),
      view: (v) => (view = v),
      leave: () => engage(false),
      select(p) {
        link.hidden = !p.url;
        link.href = p.url || "#";
        link.textContent = label(p);
      },
      score() {
        // the console hops, and so does the name behind it
        drop.v += 2.6;
        squash.v -= 2.2;
        glow = 1;
        if (reduced()) return;
        document.querySelectorAll(".hero-line").forEach((el, i) =>
          el.animate(
            [0, -14, 4, -2, 0].map((y) => ({ transform: `translateY(${y}px)` })),
            { duration: 620, delay: 60 + i * 80, easing: "ease-out", composite: "add" }
          )
        );
      },
    },
  });
  link.textContent = label(softwareProjects[0]);

  /* ---------- Size: fit the console to its stage ---------- */
  let model = null;
  let layoutName = "";
  let unit = 100; // pixels per 3D unit
  let glow = 0;
  let light = false;
  let dirty = true;

  function resize() {
    const s = stage.getBoundingClientRect();
    const c = { w: canvas.clientWidth, h: canvas.clientHeight };
    if (!c.w || !c.h) return;
    const wanted = s.width < 620 && s.height > s.width * 0.9 ? "portrait" : "landscape";
    if (wanted !== layoutName) {
      layoutName = wanted;
      if (model) jelly.remove(model.group), model.dispose();
      model = buildConsole(wanted, screen.canvas, renderer.capabilities.getMaxAnisotropy());
      jelly.add(model.group);
      applyTheme();
      aim();
    }
    const [w, h] = model.layout.size;
    unit = Math.min(s.width / (w + 0.5), s.height / (h + 0.35), 210);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(c.w, c.h, false);
    camera.aspect = c.w / c.h;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  new ResizeObserver(resize).observe(stage);
  addEventListener("resize", resize);
  resize();

  new MutationObserver(applyTheme).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("motionchange", () => (dirty = true));

  /* ---------- Buttons ---------- */
  const DIRS = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] };
  const down = new Set();

  function press(name) {
    if (down.has(name)) return;
    down.add(name);
    const facingBack = face % 2 !== 0;
    engage(true);
    const at = DIRS[name] ? model.dpad.position : model[name].position;
    if (DIRS[name]) (keys.dx.to = DIRS[name][0]), (keys.dy.to = DIRS[name][1]);
    else keys[name].to = 1;
    // the push rocks the console and squashes it a little
    const dir = DIRS[name] || [0, 0];
    yaw.v += (at.x + dir[0] * 0.5) * 0.55;
    pitch.v -= (at.y + dir[1] * 0.5) * 0.7 - 0.25;
    squash.v += 1.1;
    if (!facingBack) screen.press(name); // the first press only turns it around
  }
  function release(name) {
    if (!down.delete(name)) return;
    if (DIRS[name]) keys.dx.to = keys.dy.to = 0;
    else keys[name].to = 0;
    squash.v -= 0.7;
    screen.release(name);
    dirty = true;
  }
  const releaseAll = () => [...down].forEach(release);

  /* ---------- Mouse and touch ---------- */
  const ray = new Raycaster();
  const point = new Vector2();
  function hit(e) {
    const r = canvas.getBoundingClientRect();
    point.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(point, camera);
    const h = ray.intersectObjects(model.targets, false)[0];
    if (!h) return null;
    if (h.object.name === "dpad") {
      const p = h.object.worldToLocal(h.point.clone());
      return { name: Math.abs(p.x) > Math.abs(p.y) ? (p.x > 0 ? "right" : "left") : p.y > 0 ? "up" : "down", button: true };
    }
    if (h.object.name === "screen") return { name: "screen", x: h.uv.x * screen.width, y: (1 - h.uv.y) * screen.height };
    return { name: h.object.name, button: h.object.name !== "body" };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button || grab) return;
    const h = hit(e);
    if (!h) return engaged && engage(false);
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, time: e.timeStamp, v: 0, turning: false, hit: h };
    canvas.setPointerCapture(e.pointerId);
    if (h.button) grab.key = h.name;
    else if (h.name === "screen" && screen.touchIsA) grab.key = "a";
    if (grab.key) {
      press(grab.key);
      if (e.pointerType === "touch") navigator.vibrate?.(8);
    } else squash.v += 0.9;
    canvas.style.cursor = grab.key ? "pointer" : "grabbing";
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!grab) {
      if (e.pointerType === "touch") return;
      const h = hit(e);
      canvas.style.cursor = !h ? "" : h.name === "body" ? "grab" : "pointer";
      return;
    }
    if (e.pointerId !== grab.id || grab.key) return;
    if (!grab.turning && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 6) return;
    grab.turning = true;
    const dx = e.clientX - grab.lastX, dy = e.clientY - grab.lastY;
    const dt = Math.max(e.timeStamp - grab.time, 1) / 1000;
    yaw.x += dx * 0.0085;
    if (e.pointerType !== "touch") pitch.x = Math.min(Math.max(pitch.x + dy * 0.006, -0.9), 0.9);
    grab.v = grab.v * 0.6 + ((dx * 0.0085) / dt) * 0.4;
    Object.assign(grab, { lastX: e.clientX, lastY: e.clientY, time: e.timeStamp });
    dirty = true;
  });

  function letGo(e) {
    if (!grab || e.pointerId !== grab.id) return;
    const g = grab;
    grab = null;
    canvas.style.cursor = "";
    if (g.key) return release(g.key);
    if (g.turning) {
      // swings on to whichever side it was thrown towards, and wobbles there
      if (e.timeStamp - g.time > 80) g.v = 0; // held still before letting go
      face = Math.round((yaw.x + g.v * 0.18) / Math.PI);
      yaw.v = Math.min(Math.max(g.v, -14), 14);
      squash.v -= Math.min(Math.abs(g.v) * 0.2, 1.4);
      if (face % 2) engaged = false;
      aim();
    } else if (e.type === "pointerup") {
      engage(true);
      if (g.hit.name === "screen") screen.tap(g.hit.x, g.hit.y);
    }
    dirty = true;
  }
  canvas.addEventListener("pointerup", letGo);
  canvas.addEventListener("pointercancel", letGo);
  // holding a button: a thumb that slips a little must not start scrolling the page
  canvas.addEventListener("touchstart", (e) => grab?.key && e.cancelable && e.preventDefault(), { passive: false });
  canvas.addEventListener("contextmenu", (e) => e.pointerType !== "mouse" && e.preventDefault());

  /* ---------- Keyboard (while the console has focus) ---------- */
  const KEYS = {
    ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
    Enter: "a", " ": "a", a: "a", z: "a", Escape: "b", Backspace: "b", b: "b", x: "b",
  };
  const keyFor = (e) => (e.ctrlKey || e.metaKey || e.altKey ? null : KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]);
  canvas.addEventListener("keydown", (e) => {
    const name = keyFor(e);
    if (!name) return;
    e.preventDefault();
    if (!e.repeat) press(name);
  });
  canvas.addEventListener("keyup", (e) => keyFor(e) && release(keyFor(e)));
  canvas.addEventListener("blur", releaseAll);
  addEventListener("blur", releaseAll);

  /* ---------- Frame loop: only runs while the console is on screen ---------- */
  let last = 0, running = false, onScreen = true, clock = 0;

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    clock += dt;

    // left alone in the menu, it goes back to resting
    if (engaged && view === "home" && !grab && (idle += dt) > 14) engage(false);

    if (screen.update(dt)) (model.screenTexture.needsUpdate = true), (dirty = true);

    // springs in small steps, so they behave the same at any frame rate
    const steps = Math.max(1, Math.ceil(dt / 0.006));
    for (let i = 0; i < steps; i++) {
      if (!grab?.turning) yaw.step(dt / steps), pitch.step(dt / steps);
      for (const s of [zoom, drop, squash, keys.a, keys.b, keys.dx, keys.dy]) s.step(dt / steps);
    }
    const still = reduced();
    if (still && !dirty && !grab && !down.size) return;
    dirty = false;

    jelly.rotation.set(pitch.x, yaw.x, 0);
    const s = still ? 0 : Math.min(Math.max(squash.x, -0.12), 0.12);
    jelly.scale.set(1 + s * 0.45, 1 - s * 0.6, 1 - s);
    const bob = still ? 0 : engaged ? 0.25 : 1;
    float.rotation.z = Math.sin(clock * 0.9) * 0.018 * bob;

    model.a.position.z = 0.3 - keys.a.x * 0.075;
    model.b.position.z = 0.3 - keys.b.x * 0.075;
    model.dpad.rotation.set(-keys.dy.x * 0.16, keys.dx.x * 0.16, 0);
    model.dpad.position.z = 0.3 - Math.min(Math.hypot(keys.dx.x, keys.dy.x), 1) * 0.02;
    glow = Math.max(0, glow - dt * 1.6);
    light ? model.led.color.setRGB(0.02 + glow, 0.12 + glow, 1) : model.led.color.setRGB(0.35 + glow, 0.55 + glow, 1 + glow);

    // the camera backs away until one 3D unit is `unit` pixels
    const px = unit * zoom.x;
    camera.position.z = canvas.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360) * px);
    float.position.y = drop.x + Math.sin(clock * 1.5) * 0.035 * bob;

    renderer.render(scene, camera);
  }

  function run() {
    const should = onScreen && !document.hidden;
    if (should === running) return;
    running = should;
    if (running) (last = performance.now()), requestAnimationFrame(frame);
    else releaseAll();
  }
  new IntersectionObserver(([entry]) => ((onScreen = entry.isIntersecting), run())).observe(stage);
  document.addEventListener("visibilitychange", run);
  canvas.classList.add("ready");
  run();
}
