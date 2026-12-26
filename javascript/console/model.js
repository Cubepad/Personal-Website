// The console itself: a handheld shaped like the D in the logo, with a see-through
// blue shell over its circuit board. Built from code, so there is no model to download.
import {
  BackSide, BoxGeometry, CanvasTexture, CustomBlending, CylinderGeometry, ExtrudeGeometry, Group,
  LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, Shape, ShapeGeometry, OneFactor, SRGBColorSpace, Vector2, ZeroFactor,
} from "../vendor/three.min.js";

const WIDTH = 4.5;
const HEIGHT = 2.3;
const FRONT = 0.3; // z of the front face
const BEVEL = 0.17;

// Wide screens hold it sideways, phones upright. It's the same body turned a
// quarter (round end down); only the screen and controls move.
export const LAYOUTS = {
  landscape: {
    size: [WIDTH, HEIGHT], turn: 0,
    screen: [0, 0, 1], dpad: [-1.64, 0.04, 1], a: [1.76, 0.22], b: [1.38, -0.25],
    grille: [-1.64, -0.78], led: [-1.86, 0.84],
  },
  portrait: {
    size: [HEIGHT, WIDTH], turn: -Math.PI / 2,
    screen: [0, 1.24, 0.9], dpad: [-0.54, -0.42, 1], a: [0.74, -0.2], b: [0.35, -0.64],
    grille: [0, -1.5], led: [0, 0.3],
  },
};

// The console's two finishes: see-through cobalt for the dark theme, and clear
// ice with a white circuit board and cobalt keys for the light one.
const FINISHES = {
  dark: {
    shellBack: 0x0a3fd0, shellFront: 0x1c62f5, seam: 0x2a6cff, board: ["#061445", "#3b7bff", "#c9d6ff"], edge: 0x061445,
    chip: 0x05070f, pale: 0xdfe6ff, battery: 0xaebcf0, side: 0x3b74ff, bezel: 0x04061a, well: 0x050a2c,
    key: 0xe6ebff, key2: 0x0a1140, inkA: 0x1746e6, inkB: 0xdfe6ff, arrow: 0x5f7be0,
    back: 0.35, front: 0.3,
  },
  light: {
    shellBack: 0x3450ff, shellFront: 0x9db0ff, seam: 0xffffff, board: ["#dfe5ff", "#3f6fff", "#1746e6"], edge: 0xc4d1ff,
    chip: 0x1a2766, pale: 0x3f74ff, battery: 0xb9c8fb, side: 0x2459f5, bezel: 0xffffff, well: 0xa3baff,
    key: 0x0050c8, key2: 0xffffff, inkA: 0xffffff, inkB: 0x1746e6, arrow: 0xc3d3ff,
    back: 0.53, front: 0.24,
  },
};

/* ---------- Shapes ---------- */
// the D: small corners on the left, almost a half circle on the right
function dShape(inset = 0, Kind = Shape) {
  const x = WIDTH / 2 - inset, y = HEIGHT / 2 - inset;
  const l = Math.max(0.42 - inset, 0.05), r = 1.06 - inset;
  const s = new Kind();
  s.moveTo(-x + l, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + l, y);
  s.absarc(-x + l, y - l, l, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + l);
  s.absarc(-x + l, -y + l, l, Math.PI, Math.PI * 1.5);
  return s;
}

function roundRect(w, h, r) {
  const x = w / 2, y = h / 2, s = new Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

function plus(reach, half, r) {
  const s = new Shape();
  // one arm at a time, turning a quarter each time
  const turn = (i, x, y) => [[x, y], [-y, x], [-x, -y], [y, -x]][i];
  for (let i = 0; i < 4; i++) {
    const p = (x, y) => turn(i, x, y);
    i ? s.lineTo(...p(half, -half)) : s.moveTo(...p(half, -half));
    s.lineTo(...p(reach - r, -half));
    s.quadraticCurveTo(...p(reach, -half), ...p(reach, -half + r));
    s.lineTo(...p(reach, half - r));
    s.quadraticCurveTo(...p(reach, half), ...p(reach - r, half));
  }
  s.closePath();
  return s;
}

const slab = (shape, depth, bevel = 0, segments = 5) => {
  const g = new ExtrudeGeometry(shape, {
    depth, curveSegments: 40, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel,
    bevelOffset: -bevel, bevelSegments: segments,
  });
  g.translate(0, 0, bevel);
  return g;
};

// One half of the shell: what crosses the seam ends there, and what's past it shrinks to nothing
function half(whole, front) {
  const g = whole.clone(), p = g.attributes.position, side = front ? 1 : -1;
  for (let i = 0; i < p.count; i += 3) {
    const corners = [i, i + 1, i + 2];
    if (corners.every((c) => p.getZ(c) * side <= 0)) corners.forEach((c) => p.setXYZ(c, 0, 0, 0));
    else corners.forEach((c) => p.setZ(c, side * Math.max(p.getZ(c) * side, 0)));
  }
  return g;
}

// flat shape whose texture covers its bounding box
function picture(shape, w, h) {
  const g = new ShapeGeometry(shape, 24);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}

function drawn(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ---------- Circuit board artwork ---------- */
const board = ([base, copper, pad]) => (g, w, h) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  g.lineJoin = "round";
  // a bundle of parallel traces: the same path stroked thinner and thinner,
  // alternating copper and board colour
  const bundle = (points, lines) => {
    for (let i = lines * 2 - 1; i > 0; i--) {
      g.beginPath();
      points.forEach(([x, y], n) => (n ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h)));
      g.lineWidth = i * 6 - 2;
      g.strokeStyle = i % 2 ? copper : base;
      g.stroke();
    }
  };
  bundle([[0.02, 0.16], [0.16, 0.16], [0.22, 0.28], [0.22, 0.7], [0.28, 0.82], [0.62, 0.82]], 4);
  bundle([[0.06, 0.95], [0.12, 0.84], [0.12, 0.55], [0.05, 0.42]], 3);
  bundle([[0.3, 0.09], [0.68, 0.09], [0.76, 0.24], [0.76, 0.42], [0.84, 0.58], [0.97, 0.58]], 5);
  bundle([[0.62, 0.93], [0.74, 0.93], [0.82, 0.78], [0.94, 0.78]], 3);
  bundle([[0.86, 0.08], [0.86, 0.3], [0.93, 0.44]], 3);
  // vias
  for (let i = 0; i < 70; i++) {
    const x = ((i * 0.618034) % 1) * w, y = ((i * 0.754878) % 1) * h;
    g.fillStyle = pad;
    g.beginPath();
    g.arc(x, y, 6, 0, 7);
    g.fill();
    g.fillStyle = base;
    g.beginPath();
    g.arc(x, y, 2.5, 0, 7);
    g.fill();
  }
};

/* ---------- Taking it apart ----------
   How far each layer comes out, towards the front (z) and up (y), and when: from and to are
   parts of the whole movement. What's on the outside leaves first, so nothing passes
   through anything else. */
const LAYERS = {
  screws: { z: -2.15, from: 0, to: 0.5 },
  back: { z: -1.45, from: 0.16, to: 0.72 },
  battery: { z: -0.72, from: 0.36, to: 0.9 },
  keys: { z: 2.5, from: 0.1, to: 0.6 },
  screen: { z: 1.85, from: 0.2, to: 0.76 },
  front: { z: 1.1, from: 0.32, to: 0.9 },
  slot: { y: 0.42, from: 0.44, to: 1 },
  power: { y: 0.34, from: 0.5, to: 1 },
};
// What can be picked out of it, front to back, and what it's called. The board is all that
// stays where it is
export const PARTS = {
  keys: "Buttons", screen: "Screen", front: "Front shell", slot: "Cartridge slot", power: "Power button",
  board: "Circuit board", battery: "Battery", back: "Back shell", screws: "Screws",
};
const glide = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/* ---------- Assembly ---------- */
export function buildConsole(layoutName, screenCanvas, maxAnisotropy) {
  const L = LAYOUTS[layoutName];
  const group = new Group();
  const chassis = new Group(); // everything that turns with the body
  chassis.rotation.z = L.turn;
  group.add(chassis);

  // materials whose colour depends on the finish: [material, name in FINISHES]
  const painted = [];
  const paint = (name, material) => (painted.push([material, name]), material);
  const F = FINISHES.dark;
  let finish = F;

  const std = (color, roughness = 0.4, metalness = 0, more = {}) =>
    new MeshStandardMaterial({ color, roughness, metalness, ...more });
  const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const m = new Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  // which layer something belongs to; what's in none stays where it is, like the board
  const layers = Object.fromEntries(Object.keys(LAYERS).map((name) => [name, []]));
  const layer = (name, ...objects) => {
    for (const o of objects) layers[name].push({ o, y: o.position.y, z: o.position.z });
    return objects[0];
  };

  // --- shell: back faces first, then the tinted front, then its reflections
  const shellShape = slab(dShape(), FRONT * 2 - BEVEL * 2, BEVEL, 10);
  shellShape.translate(0, 0, -FRONT);
  const clear = { transparent: true, depthWrite: false };
  const shellBack = paint("shellBack", std(F.shellBack, 0.5, 0, { ...clear, side: BackSide }));
  const shellFront = paint("shellFront", std(F.shellFront, 0.18, 0, clear));
  // Reflections only add light: they never make the shell itself less see-through. They're
  // weaker where it's more see-through, because the picture of it can't hold more there
  const DstAlphaFactor = 206; // three.js has it, but the cut-down copy here doesn't name it
  const gloss = { ...clear, blending: CustomBlending, blendSrc: DstAlphaFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor };
  const shellShine = std(0x000000, 0.12, 0, gloss);
  const halves = [half(shellShape, false), half(shellShape, true)].map((g) => [shellBack, shellFront, shellShine].map((m) => add(chassis, g, m)));
  shellShape.dispose();
  layer("back", ...halves[0]);
  layer("front", ...halves[1]);
  // Finding what the pointer is on would take long with all of the shell's corners, so a flat
  // piece of the same outline stands in for each half
  halves.flat().forEach((m) => (m.raycast = () => {}));
  [["back", -0.2], ["front", 0.2]].forEach(([name, z]) => {
    const flat = add(chassis, new ShapeGeometry(dShape(), 8), new MeshBasicMaterial({ side: 2, transparent: true }), 0, 0, z); // from both sides
    flat.visible = false;
    flat.userData.flat = true;
    layer(name, flat);
  });
  const body = halves[1][1];
  // Closed, it's drawn as one shell. In two, the half that's further away has to come first
  const stack = (nearest) =>
    halves.forEach((parts, h) => parts.forEach((m, i) => (m.renderOrder = 1 + i + (nearest === undefined ? 0 : h === nearest ? 0.5 : -3))));
  stack();

  // seam where the two halves meet
  const ring = dShape(-0.012);
  ring.holes.push(dShape(0.03, Path));
  layer("back", add(chassis, slab(ring, 0.03), paint("seam", std(F.seam, 0.4)), 0, 0, -0.015));

  // --- circuit board and parts
  const art = { dark: drawn(1536, 785, board(FINISHES.dark.board)), light: drawn(1536, 785, board(FINISHES.light.board)) };
  const printed = std(0xffffff, 0.45, 0, { map: art.dark, emissive: 0xffffff, emissiveMap: art.dark, emissiveIntensity: 0 });
  const pcbShape = dShape(0.22);
  const pcbArt = picture(pcbShape, WIDTH, HEIGHT);
  add(chassis, slab(pcbShape, 0.05), paint("edge", std(F.edge, 0.6)), 0, 0, -0.03);
  add(chassis, pcbArt, printed, 0, 0, 0.022);
  const underside = add(chassis, pcbArt, printed, 0, 0, -0.032);
  underside.rotation.x = Math.PI;

  const chip = paint("chip", std(F.chip, 0.5)), steel = std(0xc8d2f5, 0.28, 0.9), pale = paint("pale", std(F.pale, 0.5));
  const part = (w, h, d, material, x, y, back) =>
    add(chassis, new BoxGeometry(w, h, d), material, x, y, back ? -0.03 - d / 2 : 0.02 + d / 2);
  part(0.34, 0.24, 0.07, chip, -1.2, 0.86);
  part(0.2, 0.2, 0.06, chip, -1.3, -0.82);
  part(0.3, 0.16, 0.08, steel, 1.16, 0.84);
  part(0.26, 0.26, 0.07, chip, 1.24, -0.76);
  for (let i = 0; i < 9; i++) part(0.06, 0.1, 0.05, i % 3 ? pale : steel, -0.95 + i * 0.16, i % 2 ? 0.94 : 0.9);
  for (let i = 0; i < 7; i++) part(0.1, 0.06, 0.05, i % 2 ? pale : steel, -0.7 + i * 0.2, -0.93);
  for (let i = 0; i < 5; i++) part(0.06, 0.1, 0.05, pale, 1.95, -0.36 + i * 0.16);

  // under the screen, for when it's taken apart: the processor and its memory
  part(0.62, 0.62, 0.08, chip, -0.25, 0.05);
  part(0.44, 0.44, 0.1, steel, -0.25, 0.05);
  for (let i = 0; i < 2; i++) part(0.3, 0.42, 0.06, chip, 0.42, 0.33 - i * 0.56);
  for (let i = 0; i < 5; i++) part(0.09, 0.06, 0.05, i % 2 ? pale : steel, -0.55 + i * 0.15, -0.42);

  // the back shows the battery, the ESP32 module and the screws
  const battery = add(chassis, slab(roundRect(1.7, 1.25, 0.08), 0.1, 0.03), paint("battery", std(F.battery, 0.35, 0.55)), -0.85, 0, -0.21);
  layer("battery", battery);
  part(0.95, 0.74, 0.05, chip, 1.0, 0.24, true);
  part(0.66, 0.6, 0.11, steel, 0.9, 0.24, true);
  for (let i = 0; i < 6; i++) part(0.09, 0.06, 0.05, i % 2 ? pale : steel, 0.5 + i * 0.2, -0.45, true);
  const threads = []; // only there once they're on their way out
  for (const [x, y] of [[-1.98, 0.88], [-1.98, -0.88], [1.42, 0.86], [1.42, -0.86]]) {
    const screw = add(chassis, new CylinderGeometry(0.065, 0.065, 0.03, 24), steel, x, y, -FRONT);
    screw.rotation.x = Math.PI / 2;
    const thread = add(chassis, new CylinderGeometry(0.03, 0.03, 0.3, 12), steel, x, y, -FRONT + 0.15);
    thread.rotation.x = Math.PI / 2;
    thread.visible = false;
    layer("screws", screw, thread);
    threads.push(thread);
  }

  // power button on the edge, USB port on the other
  layer("power", add(chassis, slab(roundRect(0.4, 0.14, 0.07), 0.05, 0.02), paint("side", std(F.side, 0.35)), -1.2, HEIGHT / 2 - 0.03, 0)).rotation.x = -Math.PI / 2;
  add(chassis, new BoxGeometry(0.34, 0.05, 0.12), chip, 0, -HEIGHT / 2 + 0.01, 0);

  // --- screen
  const [sx, sy, ss] = L.screen;
  const face = new Group();
  face.position.set(sx, sy, FRONT);
  face.scale.setScalar(ss);
  group.add(face);
  layer("screen", face);
  add(face, slab(roundRect(2.12, 1.66, 0.17), 0.01, 0.025), paint("bezel", std(F.bezel, 0.22)), 0, 0, -0.01);

  const screenTexture = new CanvasTexture(screenCanvas);
  screenTexture.colorSpace = SRGBColorSpace;
  screenTexture.anisotropy = maxAnisotropy;
  const glass = roundRect(1.92, 1.44, 0.08);
  const screen = add(face, picture(glass, 1.92, 1.44), new MeshBasicMaterial({ map: screenTexture, toneMapped: false }), 0, 0, 0.055);
  const glare = std(0x000000, 0.2, 0, gloss);
  add(face, new ShapeGeometry(glass, 12), glare, 0, 0, 0.058).renderOrder = 4;

  // --- controls
  const well = paint("well", std(F.well, 0.7));
  const main = paint("key", std(F.key, 0.28)), second = paint("key2", std(F.key2, 0.28));
  const letter = (text, name) =>
    paint(name, new MeshBasicMaterial({
      color: F[name], transparent: true, depthWrite: false,
      map: drawn(128, 128, (g) => {
        g.fillStyle = "#ffffff";
        g.font = "700 92px Geist, Arial, sans-serif";
        g.textAlign = "center";
        g.textBaseline = "alphabetic";
        g.fillText(text, 64, 97);
      }),
    }));

  // a round button: flat top with a soft edge
  const profile = [[0, 0.1], [0.17, 0.1], [0.2, 0.09], [0.222, 0.068], [0.23, 0.035], [0.23, -0.16]].reverse().map(([x, y]) => new Vector2(x, y));
  const puck = new LatheGeometry(profile, 48);
  puck.rotateX(Math.PI / 2);
  // where the screen was: hidden behind it until it comes out
  const frame = roundRect(2.08, 1.62, 0.16);
  frame.holes.push(roundRect(1.96, 1.5, 0.12));
  layer("front", add(group, slab(frame, 0.004), well, sx, sy, FRONT - 0.002));

  const hits = [];
  const target = (name, geometry, parent, x, y) => {
    const m = add(parent, geometry, new MeshBasicMaterial(), x, y, FRONT + 0.06);
    m.visible = false; // only there to be hit by the pointer, a bit larger than it looks
    m.name = name;
    hits.push(m);
  };
  const round = (name, [x, y], material, ink) => {
    layer("front", add(group, new CylinderGeometry(0.262, 0.262, 0.012, 48), well, x, y, FRONT)).rotation.x = Math.PI / 2;
    const key = new Group();
    key.position.set(x, y, FRONT);
    group.add(key);
    layer("keys", key);
    add(key, puck, material);
    add(key, new ShapeGeometry(roundRect(0.26, 0.26, 0.02)), letter(name.toUpperCase(), ink), 0, 0, 0.103).geometry =
      picture(roundRect(0.26, 0.26, 0.02), 0.26, 0.26);
    const pad = new CylinderGeometry(0.31, 0.31, 0.1, 20);
    pad.rotateX(Math.PI / 2);
    target(name, pad, group, x, y);
    return key;
  };
  const a = round("a", L.a, main, "inkA");
  const b = round("b", L.b, second, "inkB");

  const [dx, dy, ds] = L.dpad;
  layer("front", add(group, slab(plus(0.455, 0.175, 0.09), 0.008), well, dx, dy, FRONT - 0.002));
  const dpad = new Group();
  dpad.position.set(dx, dy, FRONT);
  dpad.scale.setScalar(ds);
  group.add(dpad);
  layer("keys", dpad);
  add(dpad, slab(plus(0.42, 0.14, 0.07), 0.12, 0.035), main, 0, 0, -0.1);
  const arrow = new Shape();
  arrow.moveTo(0.055, 0);
  arrow.lineTo(-0.025, 0.05);
  arrow.lineTo(-0.025, -0.05);
  const arrowInk = paint("arrow", new MeshBasicMaterial({ color: F.arrow }));
  for (let i = 0; i < 4; i++) {
    const t = (i * Math.PI) / 2;
    add(dpad, new ShapeGeometry(arrow), arrowInk, Math.cos(t) * 0.29, Math.sin(t) * 0.29, 0.093).rotation.z = t;
  }
  target("dpad", new BoxGeometry(1.04, 1.04, 0.1), group, dx, dy);

  // speaker slots and power light
  for (let i = -1; i <= 1; i++) {
    layer("front", add(group, slab(roundRect(0.05, 0.2, 0.025), 0.006), well, L.grille[0] + i * 0.13, L.grille[1], FRONT));
  }
  const led = new MeshBasicMaterial({ color: 0x9fc0ff });
  const lamp = add(group, new CylinderGeometry(0.032, 0.032, 0.02, 20), led, L.led[0], L.led[1], FRONT);
  lamp.rotation.x = Math.PI / 2;
  layer("front", lamp);

  screen.name = "screen";
  body.name = "body";

  return {
    group, layout: L, a, b, dpad, led, screenTexture, reflecting: { glare, shellShine, shellFront, printed },
    targets: [...hits, screen, body],
    layer,
    members: (name) => layers[name]?.map(({ o }) => o) ?? [chassis],
    // Marks everything with the part it belongs to, once it's all there: each is on a drawing
    // layer of its own as well, so that it can be drawn by itself. Returns their numbers
    sort() {
      const names = Object.keys(PARTS);
      for (const name in layers) for (const { o } of layers[name]) o.traverse((m) => (m.userData.part = name));
      group.traverse((m) => m.layers.enable(names.indexOf((m.userData.part ??= "board")) + 1));
      return Object.fromEntries(names.map((name, i) => [name, i + 1]));
    },
    // how far apart it is: 0 is closed, 1 all the way
    spread(t) {
      for (const name in LAYERS) {
        const { y = 0, z = 0, from, to } = LAYERS[name];
        const out = glide(Math.min(Math.max((t - from) / (to - from), 0), 1));
        for (const part of layers[name]) {
          part.o.position.y = part.y + y * out;
          part.o.position.z = part.z + z * out;
        }
      }
      for (const thread of threads) thread.visible = t > 0;
      // clearer once it's open, to see what's behind it
      const open = glide(t);
      shellBack.opacity = finish.back * (1 - 0.35 * open);
      shellFront.opacity = finish.front * (1 - 0.2 * open);
      // the front half gets its blue from the back one, and has to have some of its own without it
      shellFront.color.set(finish.shellFront).lerp(shellBack.color, 0.75 * open);
      printed.emissiveIntensity = finish === FINISHES.light ? 0 : 0.75 * open; // its circuits light up in the dark
    },
    // which half of the shell is nearer: 1 the front, 0 the back, undefined while it's closed
    stack,
    setLight(isLight) {
      finish = isLight ? FINISHES.light : FINISHES.dark;
      for (const [material, name] of painted) material.color.set(finish[name]);
      printed.map = printed.emissiveMap = isLight ? art.light : art.dark;
      shellBack.opacity = finish.back;
      shellFront.opacity = finish.front;
    },
    dispose() {
      art.dark.dispose();
      art.light.dispose();
      group.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
    },
  };
}
