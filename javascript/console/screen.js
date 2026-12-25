// What the console's screen shows: start-up, the project menu, a preview page for
// each project, and a small basketball game that keeps score like Buckets does.
// Everything is drawn on a 640 x 480 grid.
import { drawBall, drawTile } from "./logos.js";

const W = 640;
const H = 480;
const SCALE = 1.5; // sharper than the grid, for large screens

const BLUE = "#2f6bff", INDIGO = "#120fa3", WHITE = "#ffffff";

// the screen follows the site's theme, like the console around it
const THEMES = {
  dark: {
    back: ["#0a1a6b", "#050a2c"], base: "#050a2c", clear: "rgba(5,10,44,0)", scrim: "rgba(5,10,44,0.86)",
    ink: WHITE, soft: "#c6d3ff", keyA: [WHITE, "#1746e6"], keyB: ["rgba(255,255,255,0.18)", WHITE],
    floor: "#122a9c", line: "#5b86ff", ball: "#e4eaff", seam: "#2450e8",
    pole: "#1b3bc2", board: WHITE, rim: "#7fa2ff", net: "rgba(255,255,255,0.75)",
  },
  light: {
    back: ["#f8faff", "#d5dfff"], base: "#eef2ff", clear: "rgba(238,242,255,0)", scrim: "rgba(238,242,255,0.92)",
    ink: "#0b1a5c", soft: "#3b4d99", keyA: ["#2459f5", WHITE], keyB: [WHITE, "#1746e6"],
    floor: "#b3c5ff", line: "#2f6bff", ball: "#2459f5", seam: "#dfe7ff",
    pole: "#8aa5ff", board: "#1b43d1", rim: "#0b1a5c", net: "rgba(11,26,92,0.6)",
  },
};
let C = THEMES.dark;

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

const LOGO = new Path2D(
  "M164.51,26.48c-10.96-14.06-28.97-24.92-47.03-25.34-2.63-.06-5.26-.12-7.89-.16-12.35-.22-24.7-.09-37.05-.2-2.36-.02-4.71-.07-7.07,0-1.99.06-3.82.03-5.49,1.24-2.86,2.08-3.02,5.25-1.9,8.17.16.4.34.8.54,1.19,1.14,2.23,2.29,4.46,3.44,6.69,3.88,7.53,7.76,15.06,11.65,22.58,1.34,2.6,3.17,4.7,6.35,4.7,10.02,0,20.16-.47,30.16.01,5.15.25,10.43,1.27,14.7,4.16,5.58,3.78,8.8,10.47,9.2,17.19.15,2.57-.07,5.18-.9,7.62-.79,2.34-2.12,4.47-3.64,6.42-1.87,2.39-4.1,4.47-6.78,5.92-2.63,1.43-5.65,1.99-8.61,2.18-4.48.29-8.97.14-13.46.13l-13.85-.03c-8.31-.02-16.62,0-24.93-.01-.11,0-.21-.02-.32-.02h-4.68c-4.24,0-7.7,3.47-7.7,7.7v28.87c0,4.24,3.47,7.7,7.7,7.7h4.68s.09,0,.14,0h3.06c8.13-.02,16.25-.04,24.38-.06,2.54,0,5.08,0,7.62,0,8.81,0,17.98.84,26.72-.35,8.22-1.12,16.16-4.06,23.23-8.4,9.5-5.83,18.07-14.31,23.34-24.14,2.53-4.71,4.23-9.89,6.02-14.91,6.88-19.29.64-43.13-11.64-58.88ZM65.69,81.21h13.16c3.51,0,5.7-3.8,3.95-6.84l-9.51-17.37h0c-6.2-12.3-15.1-29.93-21.69-42.97-2.21-4.37-8.8-2.8-8.8,2.1v31.68c0,4.17-4.1,4.93-6.2,5h-.65s0,0,0,0l-30.29.07c-3.47,0-5.71,3.67-4.13,6.76l31.01,60.77c2.21,4.33,8.74,2.8,8.79-2.06l.38-32.52c.03-2.55,2.1-4.6,4.65-4.6h19.12c.08,0,.14-.02.22-.02Z"
);

/** `keys: false` leaves out the A and B hints, for when there are no such buttons around it. */
export function createScreen({ projects, reduced, on, keys = true }) {
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const g = canvas.getContext("2d", { alpha: false });

  const text = (s, x, y, size, color = C.ink, align = "center", weight = 700) => {
    g.font = `${weight} ${size}px Geist, Arial, sans-serif`;
    g.letterSpacing = `${-0.03 * size}px`;
    g.textAlign = align;
    g.textBaseline = "alphabetic";
    g.fillStyle = color;
    g.fillText(s, x, y);
  };
  const box = (x, y, w, h, r, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  // "A  Open": the button's letter in a circle, then what it does
  const keyHint = (key, label, x, y, align = "center") => {
    g.font = "500 32px Geist, Arial, sans-serif";
    g.letterSpacing = "-1px";
    const w = g.measureText(label).width + 50;
    const left = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
    const [cap, ink] = key === "A" ? C.keyA : C.keyB;
    g.fillStyle = cap;
    g.beginPath();
    g.arc(left + 18, y - 11, 19, 0, 7);
    g.fill();
    text(key, left + 17.5, y - 2, 26, ink);
    text(label, left + 48, y, 32, C.soft, "left", 500);
  };
  const clear = () => {
    const c = g.createLinearGradient(0, 0, W * 0.5, H);
    c.addColorStop(0, C.back[0]);
    c.addColorStop(1, C.back[1]);
    g.fillStyle = c;
    g.fillRect(0, 0, W, H);
  };

  /* ---------- Views ---------- */
  let index = 0;
  const project = () => projects[index];

  const boot = {
    t: 0,
    enter() { this.t = 0; },
    update(dt) {
      this.t += dt;
      if (this.t > 1.5) go(home, 320, 240);
      return true;
    },
    draw() {
      clear();
      // pops in past its size, then settles
      const t = clamp((this.t - 0.35) / 0.6, 0, 1);
      const s = reduced() ? 1 : t <= 0 ? 0 : 1 + 2 ** (-9 * t) * Math.sin((t * 8 - 0.75) * 2.1);
      g.save();
      g.translate(W / 2, H / 2);
      g.scale(1.25 * s, 1.25 * s);
      g.translate(-90, -67);
      g.fillStyle = C.ink;
      g.fill(LOGO);
      g.restore();
    },
  };

  const home = {
    pos: 0, vel: 0,
    enter() { on.status(`${project().title} selected, ${index + 1} of ${projects.length}`); },
    move(step) {
      const next = clamp(index + step, 0, projects.length - 1);
      if (next === index) return void (this.vel += step * 5); // bump against the end
      index = next;
      on.select(project());
      on.status(`${project().title} selected, ${index + 1} of ${projects.length}`);
    },
    open() { go(project().title === "Buckets" ? buckets : detail, W / 2, 215); },
    press(key) {
      if (key === "left" || key === "up") this.move(-1);
      if (key === "right" || key === "down") this.move(1);
      if (key === "a") this.open();
      if (key === "b") on.leave();
    },
    tap(x) {
      if (x < 210) this.move(-1);
      else if (x > 430) this.move(1);
      else this.open();
    },
    update(dt) {
      if (reduced()) {
        const moved = this.pos !== index;
        this.pos = index;
        this.vel = 0;
        return moved;
      }
      if (Math.abs(this.pos - index) < 0.001 && Math.abs(this.vel) < 0.01) return false;
      this.vel += ((index - this.pos) * 190 - this.vel * 17) * dt;
      this.pos += this.vel * dt;
      return true;
    },
    draw() {
      clear();
      g.save();
      g.translate(36, 30);
      g.scale(0.29, 0.29);
      g.fillStyle = C.ink;
      g.fill(LOGO);
      g.restore();
      // battery
      g.strokeStyle = C.soft;
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(552, 36, 46, 24, 8);
      g.stroke();
      box(557, 41, 30, 14, 4, C.soft);

      const stretch = clamp(Math.abs(this.vel) * 0.022, 0, 0.2); // jelly while moving
      projects.forEach((p, i) => {
        const d = i - this.pos;
        if (Math.abs(d) > 2.4) return;
        const s = 1 - 0.32 * Math.min(Math.abs(d), 1);
        g.save();
        g.translate(W / 2 + d * 205, 215);
        g.scale(s * (1 + stretch), s * (1 - stretch * 0.8));
        g.globalAlpha = 1 - 0.45 * Math.min(Math.abs(d), 1);
        drawTile(g, p.title);
        g.restore();
      });
      text(project().title, W / 2, 393, 58);
      keyHint("A", project().title === "Buckets" ? "Play" : "Open", W / 2, 446);
    },
  };

  const pictures = new Map(); // screenshots, loaded the first time they're needed
  const detail = {
    stale: false,
    enter() {
      const p = project();
      on.status(`${p.title}. ${p.description}`);
      if (!pictures.has(p)) {
        const img = new Image();
        pictures.set(p, img);
        img.onload = () => (this.stale = true);
        img.src = p.image.replace(".webp", "-960.webp");
      }
    },
    press(key) {
      if (key === "b") go(home, W / 2, 215);
      const step = key === "left" ? -1 : key === "right" ? 1 : 0;
      const next = projects[index + step];
      if (!step || !next || next.title === "Buckets") return;
      index += step;
      on.select(next);
      go(detail, step > 0 ? W : 0, 200);
    },
    tap() { this.press("b"); },
    update() {
      const was = this.stale;
      this.stale = false;
      return was;
    },
    draw() {
      clear();
      const img = pictures.get(project());
      if (img?.complete && img.naturalWidth) g.drawImage(img, 0, 0, W, (W * img.naturalHeight) / img.naturalWidth);
      const fade = g.createLinearGradient(0, 270, 0, 372);
      fade.addColorStop(0, C.clear);
      fade.addColorStop(1, C.base);
      g.fillStyle = fade;
      g.fillRect(0, 270, W, 102);
      g.fillStyle = C.base;
      g.fillRect(0, 371, W, H);
      text(project().title, 36, 436, 58, C.ink, "left");
      keyHint("B", "Back", W - 36, 432, "right");
    },
  };

  /* ---------- Buckets: hold A to aim, let go to shoot ---------- */
  const FLOOR = 440, R = 21, GRAVITY = 1100;
  const HOOP = { x: 528, y: 238, left: 492, right: 564, board: 578 };
  const SPOTS = [250, 120, 300, 190, 90, 270, 150]; // left of LINE is worth 3
  const LINE = 205;
  // Every shot peaks at the same height above the hoop, so it always drops in
  // steeply. From x, that gives one launch angle and one speed that goes in.
  const RISE = Math.sqrt(2 * GRAVITY * (FLOOR - R - HOOP.y + 95));
  const FLIGHT = RISE / GRAVITY + Math.sqrt((2 * 95) / GRAVITY);
  const aim = (x) => {
    const run = (HOOP.x - x) / FLIGHT, speed = Math.hypot(run, RISE);
    return { speed, cos: run / speed, sin: RISE / speed };
  };
  const WEAK = 660, STRONG = 1060;

  const buckets = {
    best: 0,
    enter() {
      Object.assign(this, {
        score: 0, time: 30, state: "ready", spot: 0, balls: [], charge: null, wait: 0,
        net: 0, netV: 0, pop: 0, points: 0, squash: 0, squashV: 0, still: 0,
      });
      on.status("Buckets. Hold A to aim, let go to shoot. 30 seconds.");
    },
    get x() { return SPOTS[this.spot % SPOTS.length]; },
    power() {
      // climbs to full, then back down, for as long as A is held
      const t = (this.charge / 1.3) % 2;
      return WEAK + (STRONG - WEAK) * (t > 1 ? 2 - t : t);
    },
    onTarget() { return Math.abs(this.power() - aim(this.x).speed) < 25; },
    press(key) {
      if (key === "b") return go(home, W / 2, 215);
      if (key !== "a") return;
      if (this.state === "over") {
        if (this.still > 0.6) this.enter();
      } else if (this.wait <= 0) this.charge = 0;
    },
    release(key) {
      if (key !== "a" || this.charge === null) return;
      const { speed, cos, sin } = aim(this.x);
      const v = this.onTarget() ? speed : this.power();
      this.balls.push({
        x: this.x, y: FLOOR - R, vx: v * cos, vy: -v * sin, spin: 0, worth: this.x < LINE ? 3 : 2, age: 0, scored: false,
      });
      this.charge = null;
      this.wait = 0.45;
      this.spot++;
      this.squashV = 7;
      if (this.state === "ready") this.state = "playing";
    },
    hold: true, // touching the screen works like holding A
    update(dt) {
      this.still += dt;
      this.wait -= dt;
      this.pop = Math.max(0, this.pop - dt * 1.4);
      if (this.charge !== null) this.charge += dt;
      // springs: the net's swing and the waiting ball's squash
      this.netV += (-this.net * 260 - this.netV * 9) * dt;
      this.net += this.netV * dt;
      const flat = this.charge === null ? 0 : 0.2 + 0.12 * ((this.power() - WEAK) / (STRONG - WEAK));
      this.squashV += ((flat - this.squash) * 420 - this.squashV * 16) * dt;
      this.squash += this.squashV * dt;

      for (const b of this.balls) this.fly(b, dt);
      this.balls = this.balls.filter((b) => b.age < 3 && b.x > -40 && b.x < W + 40);

      if (this.state === "playing") {
        this.time = Math.max(0, this.time - dt);
        if (this.time === 0 && !this.balls.some((b) => !b.landed)) {
          this.state = "over";
          this.still = 0;
          this.charge = null;
          this.best = Math.max(this.best, this.score);
          on.status(`Time. You scored ${this.score}. Best ${this.best}.`);
        } else if (this.time === 0) this.charge = null;
      }
      return true;
    },
    fly(b, dt) {
      b.age += dt;
      b.vy += GRAVITY * dt;
      const before = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += b.vx * dt * 0.02;
      // through the hoop
      if (!b.scored && b.vy > 0 && before < HOOP.y && b.y >= HOOP.y && b.x > HOOP.left + 4 && b.x < HOOP.right - 4) {
        b.scored = true;
        b.vx *= 0.25;
        b.vy *= 0.55;
        b.x = clamp(b.x, HOOP.x - 14, HOOP.x + 14);
        this.netV = 9;
        this.pop = 1;
        this.points = b.worth;
        this.score += b.worth;
        on.score(b.worth);
        on.status(`${b.worth} points. Score ${this.score}.`);
      }
      // rim (its two ends) and backboard
      if (!b.scored) {
        for (const ex of [HOOP.left, HOOP.right]) {
          const nx = b.x - ex, ny = b.y - HOOP.y, d = Math.hypot(nx, ny);
          const hit = b.vx * nx + b.vy * ny;
          if (d < R + 3 && hit < 0) {
            const k = (1.6 * hit) / (d * d);
            b.vx -= k * nx;
            b.vy -= k * ny;
            this.netV += 2;
          }
        }
        if (b.x + R > HOOP.board && b.x < HOOP.board && b.y > HOOP.y - 105 && b.y < HOOP.y + 14) {
          b.x = HOOP.board - R;
          b.vx = -Math.abs(b.vx) * 0.6;
        }
      }
      if (b.y > FLOOR - R && b.vy > 0) {
        b.y = FLOOR - R;
        b.vy *= -0.62;
        b.vx *= 0.8;
        b.landed = true;
      }
    },
    ball(x, y, spin, squash = 0) {
      g.save();
      g.translate(x, y + R * squash);
      g.scale(1 + squash * 0.7, 1 - squash);
      g.rotate(spin);
      g.fillStyle = C.seam;
      g.beginPath();
      g.arc(0, 0, R - 1, 0, 7);
      g.fill();
      drawBall(g, R, C.ball);
      g.restore();
    },
    draw() {
      clear();
      // floor and three-point line
      g.fillStyle = C.floor;
      g.fillRect(0, FLOOR, W, H - FLOOR);
      g.fillStyle = C.line;
      g.fillRect(LINE - 3, FLOOR, 6, H - FLOOR);

      // scoreboard, in the app's colours
      const panel = (x, label, value, color, bump) => {
        box(x, 18, 176, 96, 26, color);
        text(label, x + 20, 76, 30, "rgba(255,255,255,0.8)", "left", 500);
        text(value, x + 156, 87, 62 * (1 + bump * 0.18), WHITE, "right");
      };
      panel(18, "You", this.score, BLUE, reduced() ? 0 : this.pop);
      panel(W - 194, "Best", Math.max(this.best, this.score), INDIGO, 0);
      text(`0:${String(Math.ceil(this.time)).padStart(2, "0")}`, W / 2, 87, 62);

      // backboard and pole
      box(HOOP.board + 4, HOOP.y - 40, 12, FLOOR - HOOP.y + 40, 4, C.pole);
      box(HOOP.board, HOOP.y - 104, 12, 118, 6, C.board);

      const showBall = this.state !== "over" && this.wait <= 0 && this.time > 0;
      if (this.charge !== null) {
        // the first part of the shot's path; it brightens when the power is right
        const v = this.power(), good = this.onTarget(), { cos, sin } = aim(this.x);
        g.fillStyle = good ? C.ink : C.line;
        for (let i = 1; i <= 9; i++) {
          const t = i * 0.052;
          g.beginPath();
          g.arc(this.x + v * cos * t, FLOOR - R - v * sin * t + (GRAVITY * t * t) / 2, (good ? 7.5 : 6) - i * 0.35, 0, 7);
          g.fill();
        }
      }
      for (const b of this.balls) {
        g.globalAlpha = clamp((3 - b.age) * 2, 0, 1);
        this.ball(b.x, b.y, b.spin);
      }
      g.globalAlpha = 1;
      if (showBall) this.ball(this.x, FLOOR - R, 0, reduced() ? 0 : clamp(this.squash, -0.2, 0.4));

      // net and rim, in front of the ball
      const sway = reduced() ? 0 : this.net * 60;
      g.strokeStyle = C.net;
      g.lineWidth = 3;
      g.beginPath();
      for (let i = 0; i <= 4; i++) {
        const top = HOOP.left + 4 + i * 16, low = HOOP.x + (i - 2) * 10 + sway * 0.4;
        g.moveTo(top, HOOP.y);
        g.lineTo(low + (i < 4 ? 6 : 0), HOOP.y + 50 + Math.abs(sway) * 0.3);
        g.moveTo(top, HOOP.y);
        g.lineTo(low - (i ? 6 : 0), HOOP.y + 50 + Math.abs(sway) * 0.3);
      }
      g.stroke();
      box(HOOP.left - 4, HOOP.y - 4, HOOP.board - HOOP.left + 4, 8, 4, C.rim);

      if (this.pop > 0) {
        g.globalAlpha = clamp(this.pop * 2, 0, 1);
        text(`+${this.points}`, HOOP.x, HOOP.y - 30 - (1 - this.pop) * 50, 56);
        g.globalAlpha = 1;
      }
      if (this.state === "ready" && this.charge === null) text(keys ? "Hold A, then let go" : "Hold, then let go", 260, 270, 42);
      if (this.state === "over") {
        g.fillStyle = C.scrim;
        g.fillRect(0, 128, W, H);
        text(this.score && this.score >= this.best ? "New best!" : "Time!", W / 2, 225, 50, C.soft);
        text(`${this.score} points`, W / 2, 312, 84);
        if (keys) keyHint("A", "Again", W / 2 - 24, 400, "right"), keyHint("B", "Menu", W / 2 + 24, 400, "left");
        else text("Press to play again", W / 2, 400, 32, C.soft, "center", 500);
      }
    },
  };

  /* ---------- Switching views: the next one grows in a circle, like the theme switch ---------- */
  let view = boot, last = null, wipe = 1, from = [0, 0], dirty = true;
  function go(next, x, y) {
    last = view;
    view = next;
    from = [x, y];
    wipe = reduced() || last === next ? 1 : 0;
    dirty = true;
    view.enter();
    on.view(view === boot ? "boot" : view === home ? "home" : "app");
  }

  function paint() {
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    if (wipe >= 1) return view.draw();
    last.draw();
    const e = 1 - (1 - wipe) ** 3;
    g.save();
    g.beginPath();
    g.arc(from[0], from[1], e * 480, 0, 7);
    g.clip();
    view.draw();
    g.restore();
  }

  return {
    canvas,
    width: W,
    height: H,
    /** Moves everything on by dt seconds; true if the picture changed. */
    update(dt) {
      if (view.update(dt)) dirty = true;
      if (wipe < 1) (wipe = Math.min(1, wipe + dt / 0.45)), (dirty = true);
      if (!dirty) return false;
      dirty = false;
      paint();
      return true;
    },
    press(key) { view.press?.(key), (dirty = true); },
    release(key) { view.release?.(key), (dirty = true); },
    /** True if touching the screen should act as holding A (in the game). */
    get touchIsA() { return !!view.hold; },
    tap(x, y) { view.tap?.(x, y), (dirty = true); },
    redraw() { dirty = true; },
    setLight(isLight) { (C = isLight ? THEMES.light : THEMES.dark), (dirty = true); },
  };
}
