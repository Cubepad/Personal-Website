// Turning the console by dragging it.
//
// The console on the page is a picture. Grabbing it swaps in the 3D model that the
// picture was taken of, seen by the same camera, and swaps the picture back once it
// has settled facing the front. The model is only downloaded when someone reaches for
// the console. Until it arrives, and on devices that can't draw it quickly, the
// picture itself tilts instead.
const REST = 0.13; // how far back the picture leans, in radians
const FRAME = { w: 4.66, h: 2.62, y: 0.1, far: 14 }; // what the picture shows, in model units
const SPILL = 1.36; // the canvas is this much larger, so a turning corner isn't cut off
const TURN = Math.PI * 2;

export function turnable({ handheld, screen, reduced, allowed }) {
  const light = () => document.body.classList.contains("light-theme");
  const yaw = { x: 0, v: 0, to: 0 }, pitch = { x: 0, v: 0, to: 0 };
  let grab = null, running = false, last = 0;
  let model = null; // the 3D version, once it's ready
  let loading = null;
  let blend = 1; // 0: where the tilted picture was, 1: where the model should be

  const load = () => (loading ??= build(handheld, screen).then((m) => (model = m)).catch(() => {}));

  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!grab) {
      for (const s of [yaw, pitch]) {
        if (reduced()) (s.x = s.to), (s.v = 0);
        for (let i = 0; i < 6; i++) {
          s.v += ((s.to - s.x) * 70 - s.v * 9) * (dt / 6);
          s.x += s.v * (dt / 6);
        }
      }
      const still = [yaw, pitch].every((s) => Math.abs(s.x - s.to) < 0.004 && Math.abs(s.v) < 0.04);
      if (still) return stop();
    }
    draw(dt);
    requestAnimationFrame(frame);
  }

  // the picture only leans so far: past that it would look like the card it is
  const lean = (a, most) => Math.tanh(a / most) * most;
  function draw(dt) {
    if (model && !model.slow) {
      if (!handheld.classList.contains("turning")) {
        model.dress(light());
        blend = 0;
        handheld.style.transform = "";
        handheld.classList.add("turning");
      }
      blend = Math.min(1, blend + dt * 6);
      const from = lean(yaw.x, 0.5);
      model.render(from + (yaw.x - from) * blend, pitch.x, dt);
      if (!model.slow) return;
      handheld.classList.remove("turning"); // too much for this device
    }
    handheld.style.transform = `perspective(${handheld.offsetWidth * 2.2}px) rotateX(${-lean(pitch.x, 0.35)}rad) rotateY(${lean(yaw.x, 0.5)}rad)`;
  }

  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    Object.assign(yaw, { x: 0, v: 0, to: 0 });
    Object.assign(pitch, { x: 0, v: 0, to: 0 });
    handheld.style.transform = "";
    if (!handheld.classList.contains("turning")) return;
    model.render(0, 0, 0);
    handheld.classList.remove("turning");
  }

  handheld.addEventListener("pointerenter", (e) => e.pointerType !== "touch" && load());
  handheld.addEventListener("pointerdown", (e) => {
    if (e.button || grab || !allowed() || e.target.closest("button")) return;
    load();
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, time: e.timeStamp, v: 0, live: false };
    handheld.setPointerCapture(e.pointerId);
  });
  handheld.addEventListener("pointermove", (e) => {
    if (grab?.id !== e.pointerId) return;
    if (!grab.live && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 5) return;
    if (!grab.live) handheld.classList.add("held");
    grab.live = true;
    const dx = e.clientX - grab.lastX, dt = Math.max(e.timeStamp - grab.time, 1) / 1000;
    yaw.x += dx * 0.0085;
    // up and down belongs to the page on touch screens
    if (e.pointerType !== "touch") pitch.x = Math.min(Math.max(pitch.x + (e.clientY - grab.lastY) * 0.006, -0.9), 0.9);
    grab.v = grab.v * 0.6 + ((dx * 0.0085) / dt) * 0.4;
    Object.assign(grab, { lastX: e.clientX, lastY: e.clientY, time: e.timeStamp });
    start();
  });
  const letGo = (e) => {
    if (grab?.id !== e.pointerId) return;
    const { live, time, v } = grab;
    grab = null;
    handheld.classList.remove("held");
    if (!live) return;
    // a throw carries it all the way round, then it swings back to face you
    const speed = reduced() || e.timeStamp - time > 80 ? 0 : Math.min(Math.max(v, -16), 16);
    yaw.to = Math.round((yaw.x + speed * 0.3) / TURN) * TURN;
    yaw.v = speed;
    pitch.v = 0;
    if (!model || model.slow) yaw.x = lean(yaw.x, 0.5), (yaw.to = 0), (yaw.v = 0);
  };
  handheld.addEventListener("pointerup", letGo);
  handheld.addEventListener("pointercancel", letGo);

  return {
    // once all the way round; without the 3D version, a wobble
    async spin() {
      if (reduced() || !allowed()) return;
      await Promise.race([load(), new Promise((next) => setTimeout(next, 1500))]);
      if (grab || running || !allowed()) return;
      if (model && !model.slow) yaw.to = TURN;
      yaw.v = 9;
      start();
    },
    // face the front now, because a cartridge is on its way
    async settle() {
      grab = null;
      handheld.classList.remove("held");
      if (!running) return;
      yaw.to = Math.round(yaw.x / TURN) * TURN;
      const until = performance.now() + (reduced() ? 0 : 450);
      while (running && performance.now() < until) await new Promise((next) => setTimeout(next, 30));
      if (running) stop();
    },
  };
}

/* ---------- The 3D version ---------- */
async function build(handheld, screen) {
  const [T, { buildConsole }] = await Promise.all([import("../vendor/three.min.js"), import("../console/model.js")]);
  await document.fonts.load("700 40px Geist").catch(() => {});

  const canvas = Object.assign(document.createElement("canvas"), { className: "handheld-3d" });
  // without a graphics card this throws, and the picture tilts instead
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const fov = 2 * Math.atan((FRAME.h * SPILL) / 2 / FRAME.far) * (180 / Math.PI);
  const camera = new T.PerspectiveCamera(fov, FRAME.w / FRAME.h, 0.1, 100);
  camera.position.set(0, FRAME.y, FRAME.far);

  /* the room it reflects, one per theme */
  const ROOMS = {
    dark: [0x0a1550, [[0xffffff, 9, 7, 2.5, 1, 8, 4], [0x4d88ff, 12, 2, 9, -9, 1, 3], [0xc9d6ff, 5, 1.5, 7, 9, 2, 4], [0x2f5bff, 6, 9, 3, 0, -8, 3], [0xffffff, 3, 5, 4, -4, 4, -9]]],
    light: [0xd6e2ff, [[0xffffff, 9, 7, 2.5, 1, 8, 4], [0xffffff, 3, 2, 9, -9, 1, 3], [0x8fadff, 3, 1.5, 7, 9, 2, 4], [0x5f8aff, 1.6, 9, 3, 0, -8, 3], [0xffffff, 3, 5, 4, -4, 4, -9]]],
  };
  const rooms = {};
  function room(name) {
    if (rooms[name]) return rooms[name];
    const [walls, panels] = ROOMS[name], inside = new T.Scene(), maker = new T.PMREMGenerator(renderer);
    inside.add(new T.Mesh(new T.SphereGeometry(20), new T.MeshBasicMaterial({ color: walls, side: T.BackSide })));
    for (const [color, power, w, h, x, y, z] of panels) {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      inside.add(m);
    }
    rooms[name] = maker.fromScene(inside, 0.03).texture;
    maker.dispose();
    return rooms[name];
  }
  const sun = new T.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-2, 4, 6);
  scene.add(sun);

  const face = Object.assign(document.createElement("canvas"), { width: 960, height: 720 });
  const model = buildConsole("landscape", face, renderer.capabilities.getMaxAnisotropy());
  scene.add(model.group);

  /* the cartridge slot: a collar round a dark opening in the top edge */
  const block = (w, h, d, r, y, z) => {
    const s = new T.Shape(), x = w / 2, t = h / 2;
    [[x - r, -t + r, -1], [x - r, t - r, 0], [-x + r, t - r, 1], [-x + r, -t + r, 2]].forEach(([cx, cy, q]) => s.absarc(cx, cy, r, (q * Math.PI) / 2, ((q + 1) * Math.PI) / 2));
    const g = new T.ExtrudeGeometry(s, { depth: d - 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelOffset: -0.03, bevelSegments: 6, curveSegments: 12 });
    const m = new T.Mesh(g, new T.MeshStandardMaterial());
    m.position.set(0, y, z - d / 2 + 0.03);
    m.renderOrder = 5;
    model.group.add(m);
    return m.material;
  };
  const opening = block(1.24, 0.3, 0.12, 0.05, 1.1, 0.08);
  const collar = block(1.42, 0.24, 0.16, 0.08, 1.07, 0.22);
  opening.roughness = 0.7;
  collar.roughness = 0.32;
  collar.envMapIntensity = 0.7;

  // the page's own screen, copied on to the model's
  function copyScreen(isLight) {
    const g = face.getContext("2d"), k = face.width / screen.clientWidth, H = face.height;
    const fade = g.createLinearGradient(150, 0, 700, H);
    fade.addColorStop(0, isLight ? "rgb(248,250,255)" : "rgb(20,32,88)");
    fade.addColorStop(1, isLight ? "rgb(219,227,251)" : "rgb(8,12,40)");
    g.fillStyle = fade;
    g.fillRect(0, 0, face.width, H);
    const box = screen.getBoundingClientRect(), flat = screen.clientWidth / box.width;
    for (const el of screen.querySelectorAll("img, span")) {
      const b = el.getBoundingClientRect();
      const [x, y, w, h] = [b.left - box.left, b.top - box.top, b.width, b.height].map((n) => n * flat * k);
      if (el.tagName === "IMG") {
        if (!el.naturalWidth) continue;
        g.save();
        g.beginPath();
        g.roundRect(x, y, w, h, parseFloat(getComputedStyle(el).borderRadius) * k || 0);
        g.clip();
        const s = Math.max(w / el.naturalWidth, h / el.naturalHeight), iw = el.naturalWidth * s, ih = el.naturalHeight * s;
        g.drawImage(el, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
        g.restore();
      } else {
        const css = getComputedStyle(el), size = parseFloat(css.fontSize) * k;
        g.fillStyle = css.color;
        g.font = `700 ${size}px Geist, sans-serif`;
        g.letterSpacing = `${-0.04 * size}px`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(el.textContent, x + w / 2, y + h / 2);
      }
    }
    for (const el of screen.querySelectorAll("svg")) {
      const b = el.getBoundingClientRect(), copy = el.cloneNode(true), picture = new Image();
      const [x, y, w, h] = [b.left - box.left, b.top - box.top, b.width, b.height].map((n) => n * flat * k);
      copy.setAttribute("width", w);
      copy.setAttribute("height", h);
      copy.setAttribute("color", getComputedStyle(el).color);
      picture.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
      picture.decode().then(() => (g.drawImage(picture, x, y, w, h), (model.screenTexture.needsUpdate = true)), () => {});
    }
    model.screenTexture.needsUpdate = true;
  }

  function theme(isLight) {
    scene.environment = room(isLight ? "light" : "dark");
    sun.intensity = isLight ? 2 : 1.6;
    model.setLight(isLight);
    opening.color.set(isLight ? 0x0a1f6e : 0x02030f);
    collar.color.set(isLight ? 0x0c50dc : 0x1b48d8);
  }

  let sharp = Math.min(devicePixelRatio, 2); // lowered if frames come too slowly
  let pace = 16, frames = 0;
  const fit = () => {
    renderer.setPixelRatio(sharp);
    renderer.setSize(Math.round(handheld.offsetWidth * SPILL), Math.round(handheld.offsetHeight * SPILL), false);
  };

  theme(document.body.classList.contains("light-theme"));
  model.group.rotation.set(REST, 0, 0);
  camera.updateMatrixWorld();
  fit();
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera); // the slow first one, while the picture is still showing
  handheld.append(canvas);

  return {
    slow: false,
    dress(isLight) {
      theme(isLight);
      copyScreen(isLight);
      fit();
      pace = 16;
      frames = 0;
    },
    render(y, x, dt) {
      model.group.rotation.set(REST + x, y, 0);
      renderer.render(scene, camera);
      if (!dt || ++frames < 5) return;
      pace += (dt * 1000 - pace) * 0.15;
      if (pace < 26) return;
      if (sharp <= 0.75) this.slow = pace > 45;
      else (sharp = Math.max(0.75, sharp * 0.7)), fit();
      pace = 16;
      frames = 0;
    },
  };
}
