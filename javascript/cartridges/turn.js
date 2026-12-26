// Turning the console by dragging it.
//
// The console on the page is a picture. Grabbing it swaps in the 3D model that the
// picture was taken of, seen by the same camera, and swaps the picture back once it
// has settled facing the front. The model is downloaded when a mouse first moves, so
// that it's there for the change of theme as well. Until it arrives, and on
// devices without one or that can't draw it, the picture itself tilts instead.
//
// The model can also be taken apart. It then stays in the picture's place, to be turned and
// looked at from every side, and is only drawn when something about it changes. One part at
// a time can be picked out of it: it comes forward, lit, and the rest steps back.
const REST = 0.13; // how far back the picture leans, in radians
const FRAME = { w: 4.66, h: 2.62, y: 0.1, far: 14 }; // what the picture shows, in model units
const SPILL = { w: 1.36, h: 1.7 }; // the canvas is this much larger, so a turning corner isn't cut off (.handheld-3d)
const TURN = Math.PI * 2;
const VIEW = { yaw: 0.72, pitch: 0.2 }; // how it's turned when it has come apart
// How much its parts reflect, facing the front and turned away. Facing the front it looks like
// the picture, which has no reflection on its screen. Turned away they're kept low, or a lamp
// sweeping past would light it all up for a moment
const REFLECT = { glare: [0, 0.08], shellShine: [1, 0.04], shellFront: [1, 0.12], printed: [1, 0.5] };

export function turnable({ handheld, screen, reduced, allowed, onApart, onPart }) {
  const light = () => document.body.classList.contains("light-theme");
  const yaw = { x: 0, v: 0, to: 0 }, pitch = { x: 0, v: 0, to: 0 };
  let grab = null, running = false, last = 0, landing = 0;
  let model = null; // the 3D version, once it's ready
  let loading = null, failed = false;
  let apart = null; // while it isn't in one piece: { open, t, move }
  let part = null; // the one that's picked out
  const lit = {}; // how far each has come out: only those that have
  let dim = 0; // how far the rest has stepped back
  let blend = 1; // 0: where the tilted picture was, 1: where the model should be

  const load = () => (loading ??= build(handheld, screen).then((m) => {
    model = m;
    // while it's apart and at rest, nothing else would draw it again
    m.onRepaint(() => apart && !running && m.render(yaw.x, pitch.x, 0));
  }).catch(() => (failed = true)));

  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (apart) return pieces(now, dt);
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
        takeOver();
      }
      blend = Math.min(1, blend + dt * 6);
      const from = lean(yaw.x, 0.5);
      model.render(from + (yaw.x - from) * blend, pitch.x, dt);
      if (!model.slow) return;
      handheld.classList.remove("turning"); // too much for this device
    }
    handheld.style.transform = `perspective(${handheld.offsetWidth * 2.2}px) rotateX(${-lean(pitch.x, 0.35)}rad) rotateY(${lean(yaw.x, 0.5)}rad)`;
  }

  /* ---------- In pieces ---------- */
  const smooth = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
  function pieces(now, dt) {
    const { move } = apart;
    if (move) {
      const t = move.ms ? Math.min(Math.max((now - move.start) / move.ms, 0), 1) : 1;
      apart.t = move.from + (move.to - move.from) * t;
      if (!grab) {
        yaw.x = move.yaw + (yaw.to - move.yaw) * smooth(t);
        pitch.x = move.pitch + (pitch.to - move.pitch) * smooth(t);
      }
      if (t === 1) {
        apart.move = null;
        if (!apart.open) {
          apart = null;
          for (const name in lit) delete lit[name];
          model.light(lit, (dim = 0));
          model.spread(0);
          stop();
          return move.done();
        }
        move.done();
      }
    } else if (!grab) {
      // let go of, it runs on for a little and stays the way it's left
      yaw.x += yaw.v * dt;
      yaw.v *= Math.exp(-4.5 * dt);
    }
    const more = reach(dt) || !!apart.move || !!grab || Math.abs(yaw.v) > 0.03;
    model.spread(apart.t);
    model.render(yaw.x, pitch.x, more ? dt : 0);
    if (more) requestAnimationFrame(frame);
    else (running = false), (yaw.v = 0);
  }
  // moves the parts towards where they should be; true while there's more to do
  function reach(dt) {
    const step = reduced() ? 1 : dt / 0.3, to = part ? 1 : 0;
    const near = (from, to) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));
    if (part) lit[part] ??= 0;
    let more = dim !== to;
    dim = near(dim, to);
    for (const name in lit) {
      const goal = name === part ? 1 : 0;
      more ||= lit[name] !== goal;
      if (!(lit[name] = near(lit[name], goal)) && !goal) delete lit[name];
    }
    model.light(Object.fromEntries(Object.entries(lit).map(([name, t]) => [name, smooth(t)])), smooth(dim));
    return more;
  }
  function choose(name) {
    if (name === part || !apart) return;
    part = name;
    onPart(part && model.parts[part]);
    start();
  }
  function travel(open, ms) {
    apart.move?.done();
    if (!open) choose(null), document.documentElement.classList.remove("on-part");
    apart.open = open;
    const round = Math.round(yaw.x / TURN) * TURN;
    yaw.to = open ? round + VIEW.yaw : round;
    pitch.to = open ? VIEW.pitch : 0;
    yaw.v = 0;
    onApart(open);
    return new Promise((done) => {
      apart.move = { start: performance.now(), ms: reduced() ? 0 : ms, from: apart.t, to: open ? 1 : 0, yaw: yaw.x, pitch: pitch.x, done };
      start();
    });
  }
  async function takeApart() {
    await load();
    if (!model) return false;
    for (let i = 0; running && !grab && i < 60; i++) await new Promise((next) => setTimeout(next, 30)); // still turning
    if (!allowed() || apart?.open) return true;
    if (!apart) {
      if (running) stop();
      grab = null;
      model.dress(light());
      model.render(0, 0, 0);
      takeOver();
      apart = { open: true, t: 0, move: null };
    }
    await travel(true, 1500);
    return true;
  }
  const together = (ms = 1050) => (apart?.open ? travel(false, ms) : Promise.resolve());
  // drawn again where it stands: its colours, its screen or its size are different
  const redraw = () => {
    if (!apart) return;
    model.dress(light());
    model.spread(apart.t);
    model.render(yaw.x, pitch.x, 0);
  };
  let wasLight = light();
  new MutationObserver(() => {
    if (wasLight === light()) return;
    wasLight = light();
    if (!apart) return;
    redraw();
    if (!apart.open || reduced()) return;
    // the whole of it goes round once, as the console does when it's in one piece
    apart.move?.done();
    yaw.to = Math.round(yaw.x / TURN) * TURN + TURN + VIEW.yaw;
    pitch.to = VIEW.pitch;
    apart.move = { start: performance.now(), ms: 1100, from: apart.t, to: 1, yaw: yaw.x, pitch: pitch.x, done() {} };
    start();
  }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  new MutationObserver(redraw).observe(screen, { childList: true });
  new ResizeObserver(redraw).observe(handheld);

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
    // the model fades out over the picture, so that nothing about it seems to change (.landed)
    handheld.classList.add("landed");
    landing = setTimeout(() => handheld.classList.remove("landed"), 340);
  }
  // the model takes the picture's place
  function takeOver() {
    clearTimeout(landing);
    handheld.classList.remove("landed");
    handheld.classList.add("turning");
  }

  const desktop = matchMedia("(hover: hover) and (pointer: fine)");
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "touch" && !reduced() && !navigator.connection?.saveData) load();
  }, { once: true, passive: true });
  // what a change of theme has to wait for, if anything (app.js)
  handheld.ready = () => {
    if (failed || !desktop.matches || !allowed() || (model && !running)) return null;
    return load().then(async () => {
      while (running) await new Promise(requestAnimationFrame);
    });
  };
  for (const el of [handheld, document.getElementById("theme_btn")]) el?.addEventListener("pointerenter", (e) => e.pointerType !== "touch" && load());
  document.getElementById("theme_btn")?.addEventListener("focus", () => desktop.matches && !reduced() && load()); // by keyboard
  handheld.addEventListener("dragstart", (e) => e.preventDefault()); // grabbed by a picture on its screen, that would be dragged off instead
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
  let turned = 0; // when it was last let go of after being dragged: the click that follows isn't one
  const letGo = (e) => {
    if (grab?.id !== e.pointerId) return;
    const { live, time, v } = grab;
    grab = null;
    if (live) turned = e.timeStamp;
    handheld.classList.remove("held");
    if (!live) return;
    if (apart) return void (yaw.v = reduced() || e.timeStamp - time > 80 ? 0 : Math.min(Math.max(v, -9), 9));
    // a throw carries it all the way round, then it swings back to face you
    const speed = reduced() || e.timeStamp - time > 80 ? 0 : Math.min(Math.max(v, -16), 16);
    yaw.to = Math.round((yaw.x + speed * 0.3) / TURN) * TURN;
    yaw.v = speed;
    pitch.v = 0;
    if (!model || model.slow) yaw.x = lean(yaw.x, 0.5), (yaw.to = 0), (yaw.v = 0);
  };
  handheld.addEventListener("pointerup", letGo);
  handheld.addEventListener("pointercancel", letGo);

  // Parts stick out further than the console is large, so the whole page listens while it's open
  const reachable = (e) => apart?.open && !apart.move && !grab && !e.target.closest("a, button, input, .header");
  document.addEventListener("click", (e) => {
    if (!reachable(e) || e.timeStamp - turned < 80) return;
    const hit = model.at(e.clientX, e.clientY);
    choose(hit === part ? null : hit);
  });
  let looking = 0;
  document.addEventListener("pointermove", (e) => {
    if (!apart || e.pointerType !== "mouse" || looking) return;
    looking = requestAnimationFrame(() => {
      looking = 0;
      document.documentElement.classList.toggle("on-part", !!(reachable(e) && model.at(e.clientX, e.clientY, 0)));
    });
  }, { passive: true });

  // the console's picture in the other theme, fetched and unpacked for when the model makes way for it
  const pictures = {};
  function picture(isLight) {
    const [, start] = getComputedStyle(document.body).getPropertyValue("--img-console").match(/url\("?(.+)-(?:dark|light)\.webp/) ?? [];
    const image = (pictures[isLight] ??= Object.assign(new Image(), { src: `${start}-${isLight ? "light" : "dark"}.webp` }));
    return image.decode().catch(() => {});
  }

  /* The theme is changing: once round, with its shell changed while its back is turned.
     Called before the change. Returns what sets it off, or nothing if that's for the picture to do. */
  handheld.swap = () => {
    if (!model || model.slow || running || apart || grab || reduced() || !allowed()) return;
    let shell = light();
    const next = picture(!shell);
    running = true;
    model.dress(shell);
    model.render(0, 0, 0);
    takeOver();
    return () => {
      const start = performance.now();
      let frames = 0;
      requestAnimationFrame(function step(now) {
        const t = Math.min(Math.max((now - start) / 760, 0), 1);
        const y = TURN * (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
        if (y > TURN / 2 && shell !== light()) model.dress((shell = light()));
        model.render(y, Math.sin(Math.PI * t) * 0.16, 0);
        frames++;
        if (t < 1) return requestAnimationFrame(step);
        if (frames < 28) model.ease(); // too few to look smooth
        Promise.race([next, new Promise((go) => setTimeout(go, 3000))]).then(stop);
      });
    };
  };

  return {
    takeApart,
    together,
    get apart() {
      return !!apart?.open;
    },
    // looking round it with the keyboard
    look(way) {
      if (!apart?.open || apart.move) return;
      yaw.v = way * 3.2;
      start();
    },
    get part() {
      return part;
    },
    // the next one towards the back, or the front; nothing puts it back
    step(way) {
      if (!apart?.open || apart.move) return;
      const names = Object.keys(model.parts), i = names.indexOf(part);
      choose(way ? names[i < 0 ? (way > 0 ? 0 : names.length - 1) : (i + way + names.length) % names.length] : null);
    },
    // once all the way round; without the 3D version, a wobble
    async spin() {
      if (reduced() || !allowed() || apart) return;
      await Promise.race([load(), new Promise((next) => setTimeout(next, 1500))]);
      if (grab || running || apart || !allowed()) return;
      if (model && !model.slow) yaw.to = TURN;
      yaw.v = 9;
      start();
    },
    // face the front now, because a cartridge is on its way
    async settle() {
      grab = null;
      handheld.classList.remove("held");
      if (apart) return void (await (apart.open ? together(620) : new Promise((done) => {
        const { move } = apart, { done: before } = move;
        move.done = () => (before(), done());
      })));
      if (!running) return;
      yaw.to = Math.round(yaw.x / TURN) * TURN;
      const until = performance.now() + (reduced() ? 0 : 450);
      while (running && performance.now() < until) await new Promise((next) => setTimeout(next, 30));
      if (running) stop();
    },
  };
}

/* ---------- The 3D version ---------- */
// Making it takes a moment, so that's done bit by bit, and not while the theme is changing
async function pause() {
  do await new Promise((next) => setTimeout(next, 16));
  while (document.documentElement.classList.contains("vt-theme"));
}

async function build(handheld, screen) {
  const [T, { buildConsole, PARTS }] = await Promise.all([import("../vendor/three.min.js"), import("../console/model.js")]);
  await document.fonts.load("700 40px Geist").catch(() => {});
  await pause();

  const canvas = Object.assign(document.createElement("canvas"), { className: "handheld-3d" });
  // without a graphics card this throws, and the picture tilts instead
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const fov = 2 * Math.atan((FRAME.h * SPILL.h) / 2 / FRAME.far) * (180 / Math.PI);
  const camera = new T.PerspectiveCamera(fov, (FRAME.w * SPILL.w) / (FRAME.h * SPILL.h), 0.1, 100);
  camera.position.set(0, FRAME.y, FRAME.far);

  /* the room it reflects, one per theme */
  const ROOMS = {
    dark: [0x0a1550, [[0xffffff, 9, 7, 2.5, 1, 8, 4], [0x4d88ff, 12, 2, 9, -9, 1, 3], [0xc9d6ff, 5, 1.5, 7, 9, 2, 4], [0x2f5bff, 6, 9, 3, 0, -8, 3], [0xffffff, 3, 5, 4, -4, 4, -9]]],
    light: [0xd6e2ff, [[0xffffff, 9, 7, 2.5, 1, 8, 4], [0xffffff, 3, 2, 9, -9, 1, 3], [0x8fadff, 3, 1.5, 7, 9, 2, 4], [0x5f8aff, 1.6, 9, 3, 0, -8, 3], [0xffffff, 3, 5, 4, -4, 4, -9]]],
  };
  // the same dark room with its blue lamp turned down, for what's inside the shell: it would flash as it turned past
  ROOMS.inside = structuredClone(ROOMS.dark);
  ROOMS.inside[1][1][1] = 3;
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
  await pause();

  /* the cartridge slot: a collar round a dark opening in the top edge */
  const block = (w, h, d, r, y, z) => {
    const s = new T.Shape(), x = w / 2, t = h / 2;
    [[x - r, -t + r, -1], [x - r, t - r, 0], [-x + r, t - r, 1], [-x + r, -t + r, 2]].forEach(([cx, cy, q]) => s.absarc(cx, cy, r, (q * Math.PI) / 2, ((q + 1) * Math.PI) / 2));
    const g = new T.ExtrudeGeometry(s, { depth: d - 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelOffset: -0.03, bevelSegments: 6, curveSegments: 12 });
    const m = new T.Mesh(g, new T.MeshStandardMaterial());
    m.position.set(0, y, z - d / 2 + 0.03);
    m.renderOrder = 5;
    model.group.add(m);
    model.layer("slot", m);
    return m.material;
  };
  const opening = block(1.24, 0.3, 0.12, 0.05, 1.1, 0.08);
  const collar = block(1.42, 0.24, 0.16, 0.08, 1.07, 0.22);
  opening.roughness = 0.7;
  collar.roughness = 0.32;
  const numbers = model.sort();
  sun.layers.enableAll();

  // Laid over what's been drawn so far, and only over that, in the page's colour
  const veil = new T.Scene(), DstAlpha = 206, OneMinusSrcAlpha = 205; // the cut-down three.js doesn't name these
  const thin = new T.MeshBasicMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    blending: T.CustomBlending, blendSrc: DstAlpha, blendDst: OneMinusSrcAlpha, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
  });
  veil.add(new T.Mesh(new T.PlaneGeometry(100, 100), thin));

  let shown = {}, dim = 0; // the parts that have come out, and how far the others have stepped back
  // where the middle of a part is now
  function middle(name, to) {
    const all = model.members(name), one = new T.Vector3();
    model.group.updateMatrixWorld();
    to.set(0, 0, 0);
    for (const o of all) to.add(o.getWorldPosition(one));
    return to.multiplyScalar(1 / all.length);
  }
  // What's furthest back first: the rest, then each part that's out, nearer and brighter. The
  // others fade a little more every time, so that each ends up as faint as it should be
  function drawParts() {
    const { group } = model, out = Object.entries(shown).sort((a, b) => a[1] - b[1]);
    const strength = (w) => 1 - 0.72 * Math.max(0, dim - w);
    const scale = group.scale.x, sunny = sun.intensity;
    const { y } = group.position, settle = () => (group.position.set(0, y, 0), group.scale.setScalar(scale));
    let rest = 0;
    for (const name in numbers) if (!(name in shown)) rest |= 1 << numbers[name];
    renderer.autoClear = false;
    renderer.clear();
    camera.layers.mask = rest;
    renderer.render(scene, camera);
    camera.layers.mask = 1;
    out.forEach(([name, w], i) => {
      const veiled = (from, to) => {
        thin.opacity = 1 - from / to;
        if (thin.opacity > 0.002) renderer.render(veil, camera);
      };
      veiled(strength(i ? out[i - 1][1] : 0), strength(w));
      // nearer, without looking much larger for it, and still in the same place on the
      // screen, or a little further in: some stick out to the edge of it
      const near = 3.4 * w, before = middle(name, new T.Vector3()).project(camera);
      group.position.z = near;
      group.scale.setScalar(scale * (1 - near / FRAME.far) * (1 + 0.08 * w));
      const now = middle(name, new T.Vector3()), off = now.clone().project(camera);
      const high = Math.tan((fov * Math.PI) / 360) * (FRAME.far - now.z);
      group.position.x += (before.x * (1 - 0.07 * w) - off.x) * high * camera.aspect;
      group.position.y += (before.y - off.y) * high;
      sun.intensity = sunny * (1 + 0.9 * w);
      camera.layers.mask = 1 << numbers[name];
      renderer.render(scene, camera);
      camera.layers.mask = 1;
      if (i === out.length - 1) veiled(strength(w), 1);
      settle();
    });
    sun.intensity = sunny;
    renderer.autoClear = true;
  }
  const ray = new T.Raycaster(), point = new T.Vector2();

  // the page's own screen, copied on to the model's
  let repainted = () => {}; // told when something on it has only now been drawn
  function copyScreen(isLight) {
    // at its full size, not as it's still coming in
    for (const a of screen.firstElementChild?.getAnimations() ?? []) a.finish();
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
        if (!el.complete) {
          el.decode().then(() => el.isConnected && (copyScreen(document.body.classList.contains("light-theme")), repainted()), () => {});
          continue;
        }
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
        // exactly where the page has it: the letters' full height in the middle of the line
        const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = g.measureText(el.textContent);
        g.fillText(el.textContent, x + w / 2, y + (h + up - down) / 2);
      }
    }
    for (const el of screen.querySelectorAll("svg")) {
      const b = el.getBoundingClientRect(), copy = el.cloneNode(true), picture = new Image();
      const [x, y, w, h] = [b.left - box.left, b.top - box.top, b.width, b.height].map((n) => n * flat * k);
      copy.setAttribute("width", w);
      copy.setAttribute("height", h);
      copy.setAttribute("color", getComputedStyle(el).color);
      picture.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
      picture.decode().then(() => {
        if (!el.isConnected) return; // something else is on it by now
        g.drawImage(picture, x, y, w, h);
        model.screenTexture.needsUpdate = true;
        repainted();
      }, () => {});
    }
    model.screenTexture.needsUpdate = true;
  }

  function theme(isLight) {
    scene.environment = room(isLight ? "light" : "inside");
    for (const part in REFLECT) model.reflecting[part].envMap = room(isLight ? "light" : "dark"); // their own, to be turned down
    model.reflecting.printed.envMap = scene.environment;
    REFLECT.printed[1] = isLight ? 1 : 0.5; // the light board would turn grey
    sun.intensity = isLight ? 2 : 1.6;
    model.setLight(isLight);
    thin.color.setStyle(getComputedStyle(document.body).getPropertyValue("--page-bg").trim());
    opening.color.set(isLight ? 0x0a1f6e : 0x02030f);
    collar.color.set(isLight ? 0x0c50dc : 0x1b48d8);
  }

  let sharp = Math.min(devicePixelRatio, 2); // lowered if frames come too slowly
  let pace = 16, frames = 0;
  let size = "";
  const fit = () => {
    const w = Math.round(handheld.offsetWidth * SPILL.w), h = Math.round(handheld.offsetHeight * SPILL.h);
    if (size === (size = `${w} ${h} ${sharp}`)) return; // setting it again would empty the canvas
    renderer.setPixelRatio(sharp);
    renderer.setSize(w, h, false);
  };

  // both looks are made ready, so that changing the theme halfway round doesn't hold it up
  const isLight = document.body.classList.contains("light-theme");
  model.group.rotation.set(REST, 0, 0);
  camera.updateMatrixWorld();
  fit();
  for (const name in ROOMS) {
    room(name);
    await pause();
  }
  for (const look of [!isLight, isLight]) {
    theme(look);
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera); // the slow first one, while the picture is still showing
    await pause();
  }
  handheld.append(canvas);

  let spread = 0;
  return {
    onRepaint(tell) {
      repainted = tell;
    },
    slow: false,
    parts: PARTS,
    light(parts, rest) {
      shown = parts;
      dim = rest;
    },
    // the part at this place in the window, if there's one
    at(x, y, reach = 7) {
      const b = canvas.getBoundingClientRect();
      point.set(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2);
      if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return null;
      model.group.updateMatrixWorld();
      // small ones are easy to miss: around it as well
      for (const [dx, dy] of !reach ? [[0, 0]] : [[0, 0], [reach, 0], [-reach, 0], [0, reach], [0, -reach]]) {
        ray.setFromCamera(new T.Vector2(point.x + (dx / b.width) * 2, point.y + (dy / b.height) * 2), camera);
        const hits = ray.intersectObject(model.group, true).filter((h) => h.object.visible || h.object.userData.flat);
        // what's behind the clear shell can be reached through it
        const hit = hits.find((h) => !h.object.material.transparent || h.object.material.map) ?? hits[0];
        if (hit) return hit.object.userData.part;
      }
      return null;
    },
    spread(t) {
      model.spread((spread = t));
      // further back, and lower, so that all of it fits
      const far = Math.min(1, t * 1.4), away = far * far * (3 - 2 * far);
      model.group.scale.setScalar(1 - 0.28 * away);
      model.group.position.y = -0.04 * away;
    },
    // drawn with fewer pixels, for a computer that can't keep up
    ease() {
      sharp = Math.max(0.75, sharp * 0.7);
    },
    dress(isLight) {
      theme(isLight);
      copyScreen(isLight);
      fit();
      pace = 16;
      frames = 0;
    },
    render(y, x, dt) {
      model.group.rotation.set(REST + x, y, 0);
      model.stack(spread > 0.2 ? +(Math.cos(y) > 0) : undefined);
      const away = Math.cos(y) < 0 ? 1 : Math.min(1, Math.hypot(Math.sin(y), x) * 2.5);
      for (const part in REFLECT) {
        const [front, turned] = REFLECT[part];
        model.reflecting[part].envMapIntensity = front + (turned - front) * away;
      }
      if (dim || Object.keys(shown).length) drawParts();
      else renderer.render(scene, camera);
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
