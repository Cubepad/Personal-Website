// Project cartridges. Each project in project-data.js becomes one: plug it into the
// console and the console's screen grows until it is the page.
//
// Everything moves with transforms only, so it stays smooth without a graphics card.
// Cartridges are ordinary buttons: click, tap or Enter does the same as dragging.
import { createSections, icon } from "./sections.js";
import { travel } from "./travel.js";
import { turnable } from "./turn.js";
import { charge, feed, pulse } from "../console/traces.js";

/* ---------- Projects ----------
   A new project needs nothing here. These are optional extras, by title: a logo for
   the sticker (without one it shows the project's screenshot). `game: true` on Buckets puts
   its Play button back (game.js). */
const EXTRAS = {
  Buckets: { logo: "/images/cartridges/logo-buckets.webp" },
  Cubepad: { logo: "/images/cartridges/logo-cubepad.webp" },
  Neatly: { logo: "/images/cartridges/logo-neatly.webp" },
  Hammock: { logo: "/images/cartridges/logo-hammock.webp" },
  Pivot: { logo: "/images/cartridges/logo-pivot.webp" },
};
const projects = [...softwareProjects];

// Hardware projects (also in project-data.js) get a cartridge in the other colour.
// Until there is one to show, a single cartridge says they're on the way.
const hardware = Object.values(hardwareProjects).filter((p) => !p.hidden);
for (const p of hardware) projects.push({ ...p, image: p.images[0], hardware: true });
if (!hardware.length) projects.push({ title: "Hardware", heading: "Coming soon", hardware: true, soon: true });
// the plug drawing and the wording of "Coming soon" (project.js)
const soon = new DOMParser().parseFromString(comingSoon, "text/html");
const plugArt = () => document.importNode(soon.querySelector("svg"), true);

const $ = (id) => document.getElementById(id);
const hero = $("home"), handheld = $("handheld"), slot = $("slot"), screen = $("screen"), deck = $("deck"), world = $("world"), page = $("world-page"), glass = $("world-glass");
const root = document.documentElement, pageTitle = document.title;
const reduced = () => root.classList.contains("reduce-motion");
const wait = (ms) => new Promise((done) => setTimeout(done, reduced() ? 0 : ms));
const say = (text) => ($("console-status").textContent = text);
const slug = (p) => "play-" + p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
// small things to remember; private windows may refuse
const recall = (store, key) => { try { return store.getItem(key); } catch { return null; } };
const keep = (store, key, value) => { try { store.setItem(key, value); } catch {} };
const make = (tag, props = {}, ...children) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
};

// a spring as a CSS easing: overshoots a little, then settles
const SPRING = CSS.supports("transition-timing-function", "linear(0, 1)")
  ? `linear(${Array.from({ length: 31 }, (_, i) => (1 - Math.exp(-6.5 * (i / 30)) * Math.cos(9 * (i / 30))).toFixed(3))})`
  : "cubic-bezier(0.34, 1.56, 0.64, 1)";

/* ---------- Shelf ---------- */
// Half stand on each side of the console (on phones both halves sit under it).
const half = Math.ceil(projects.length / 2);
deck.style.setProperty("--per", half);
deck.classList.toggle("many", half > 4);

const carts = projects.map((project, i) => {
  let art = null, sticker;
  if (project.soon) sticker = plugArt();
  else {
    art = EXTRAS[project.title]?.logo || project.image.replace(/(-\d+)?\.webp$/, "-640.webp");
    sticker = make("img", { src: art, alt: "", width: 100, height: 100, draggable: false });
    sticker.addEventListener("error", () => (sticker.src = project.image), { once: true }); // no smaller copy
  }
  const label = make("span", { className: "cart-label" }, make("b", { textContent: project.title }), sticker);
  const el = make("button", { className: project.hardware ? "cart hardware" : "cart", type: "button" }, label);
  el.setAttribute("aria-label", `Plug in ${project.title}${project.soon ? ", coming soon" : ""}`);
  el.style.setProperty("--i", i);
  $(i < half ? "shelf-left" : "shelf-right").append(make("li", {}, el));
  // at: offset from its place on the shelf, turn in degrees, and scale
  return { el, project, art, at: { x: 0, y: 0, r: 0, s: 1 } };
});

// A light on the cartridges that have been opened before
const opened = new Set((recall(localStorage, "opened") || "").split("|"));
function tick(cart, now = true) {
  const name = slug(cart.project);
  if (now) keep(localStorage, "opened", [...opened.add(name)].filter(Boolean).join("|"));
  if (!opened.has(name) || cart.el.classList.contains("seen")) return;
  cart.el.classList.add("seen");
  cart.el.setAttribute("aria-label", `${cart.el.getAttribute("aria-label")}, opened before`);
}
carts.forEach((cart) => tick(cart, false));
// another of the same cartridge, to stand somewhere else
const copy = (cart) => make("button", { className: cart.el.className.replace(/ (away|picked|dragging)/g, ""), type: "button" }, cart.el.firstElementChild.cloneNode(true));

/* ---------- The console's own screen ---------- */
let shown = 0; // counts what has been on it
function show(...content) {
  shown++;
  handheld.classList.remove("waking", "asleep");
  screen.replaceChildren(make("div", {}, ...content));
}
// where on the page the console is, and what it does there (sections.js)
let mode = "home", sections = null;
const section = () => sections?.[mode];
const mark = () => make("img", { className: "mark", src: `/logo/logo-${document.body.classList.contains("light-theme") ? "black" : "white"}.svg`, alt: "" });
const idle = () => (section() ? section().enter() : show(mark()));
const art = (cart) => (cart.art ? make("img", { src: cart.art, alt: "" }) : plugArt());
// the cartridge that's still lifted off its shelf, or the logo
const rest = () => {
  const lifted = !section() && carts.find((c) => c.el.classList.contains("picked"));
  lifted ? preview(lifted) : idle();
};
const preview = (cart) => show(art(cart), make("span", { textContent: cart.project.title }));
// something to say for a moment, unless something else comes up
function flash(...content) {
  show(...content);
  const mine = shown;
  setTimeout(() => mine === shown && !busy && !current && rest(), 1400);
}
const boot = (cart) => show(art(cart), make("span", { className: "bar" }));

/* ---------- Moving a cartridge ---------- */
const css = ({ x, y, r, s }) => `translate(${x}px, ${y}px) rotate(${r}deg) scale(${s})`;
const HOME = { x: 0, y: 0, r: 0, s: 1 };

// where it has to go to hang above the slot, or to sit in it with its name still showing
function slotPlace(cart, seated) {
  const home = cart.el.parentElement.getBoundingClientRect(), hole = slot.getBoundingClientRect();
  const s = (hole.width * 0.9) / home.width, h = home.height * s;
  const top = seated ? hole.top - h * 0.42 : hole.top - h - 10;
  return { x: hole.left + hole.width / 2 - (home.left + home.width / 2), y: top + h / 2 - (home.top + home.height / 2), r: 0, s };
}

async function move(cart, to, duration, easing, via) {
  const frames = [css(cart.at), via && css(via), css(to)].filter(Boolean).map((transform) => ({ transform }));
  cart.at = to;
  cart.el.style.transform = to === HOME ? "" : css(to);
  if (reduced()) return;
  await cart.el.animate(frames, { duration, easing }).finished.catch(() => {});
}
const layer = (cart, z) => (cart.el.style.zIndex = z ?? "");

// the console takes the push, then settles
function knock(cart, depth) {
  if (reduced()) return;
  const frames = [0, depth, -depth * 0.35, depth * 0.12, 0].map((y) => ({ transform: `translateY(${y}px)` }));
  for (const el of [handheld, cart.el]) el.animate(frames, { duration: 420, easing: "ease-out", composite: "add" });
}

// As it goes in, light in the project's own colour spreads from the slot through the shell
const spills = document.querySelectorAll(".spill, .spill-shell");
const colour = (cart) => handheld.parentElement.style.setProperty("--spill", cart.palette?.glow ?? "var(--slot-glow)");
function spill(cart) {
  if (reduced()) return;
  colour(cart);
  for (const el of spills) {
    const grow = el.className === "spill" ? { transform: ["scale(0.35)", "scale(1)", "scale(1.06)"] } : {};
    el.animate({ opacity: [0, 1, 0], ...grow }, { duration: 760, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" });
  }
}

// Then it runs through the circuits, away from the slot, and into the screen.
// Resolves as it gets there.
const circuits = make("div", { className: "circuits" }, make("i"));
handheld.querySelector(".spill-shell").after(circuits);
const prime = (cart) => reduced() || charge(handheld, cart?.palette?.glow ?? "var(--slot-glow)");
async function energize() {
  if (reduced()) return;
  const RUN = 400;
  circuits.classList.remove("aside");
  circuits.animate({ opacity: [0.99, 0.99, 0], offset: [0, 0.5, 1] }, { duration: RUN * 2 });
  pulse(RUN * 0.72, handheld.parentElement.style.getPropertyValue("--spill")); // out of the console and on along the page's traces
  circuits.firstChild.animate({ scale: [0.12, 1] }, { duration: RUN, easing: "cubic-bezier(0.35, 0.2, 0.6, 1)", fill: "forwards" });
  await wait(RUN * 0.85);
  screen.animate({ opacity: [0, 0.95, 0], offset: [0, 0.2, 1] }, { duration: 520, easing: "ease-out", pseudoElement: "::after" });
  await wait(70);
}

// And back the way it came when the cartridge is ejected: up the page's traces, through the
// circuits and out of the slot. Resolves as it gets to the slot.
async function drain(after) {
  if (reduced()) return;
  const RUN = 320, delay = after + 330;
  circuits.classList.remove("aside");
  pulse(after, handheld.parentElement.style.getPropertyValue("--spill"), true);
  circuits.animate({ opacity: [0, 0.99, 0.99, 0], offset: [0, 0.2, 0.8, 1] }, { duration: RUN, delay });
  circuits.firstChild.animate({ scale: [1, 0.12] }, { duration: RUN, delay, easing: "cubic-bezier(0.4, 0, 0.7, 0.8)", fill: "backwards" });
  await wait(delay + RUN * 0.75);
}

// A press on a skill runs through them from the side its key is on. True if it did.
let glimmers = [];
function glimmer(ahead) {
  if (reduced() || busy || current || turner.apart) return false;
  handheld.classList.add("spilling");
  handheld.parentElement.style.setProperty("--spill", "var(--slot-glow)");
  circuits.classList.add("aside");
  if (ahead) return false; // only drawn ahead of time
  glimmers.forEach((a) => a.cancel());
  glimmers = [
    circuits.animate({ opacity: [0.99, 0.99, 0], offset: [0, 0.5, 1] }, { duration: 640 }),
    circuits.firstChild.animate({ scale: [0.05, 1] }, { duration: 440, easing: "cubic-bezier(0.3, 0.3, 0.6, 1)", fill: "forwards" }),
    screen.animate({ opacity: [0, 0.6, 0], offset: [0, 0.25, 1] }, { duration: 400, delay: 130, easing: "ease-out", pseudoElement: "::after" }),
  ];
  return true;
}

// Into the hollow in the footer: it's pressed home, a light runs round it from the slot
// both ways, and where they meet the lit contact flashes. The glow stays while it's there.
// The power for that comes down the page's traces and in at the footer's edge.
const sheet = document.querySelector(".footer-sheet");
const edge = make("div", { className: "sheet-edge", ariaHidden: "true" }, make("i"));
sheet.append(edge);
let docking = 0;
function dock(down) {
  clearTimeout(docking);
  const power = () => [".rail-contact", ".contact-menu"].forEach((s) => document.querySelector(s).classList.toggle("docked", down));
  if (!down || reduced()) return power();
  const delay = feed();
  edge.animate({ opacity: [0, 0.99, 0.99, 0], offset: [0, 0.08, 0.5, 1] }, { duration: 1100, delay });
  edge.firstChild.animate({ scale: [0.02, 1] }, { duration: 1000, delay, easing: "cubic-bezier(0.2, 0.5, 0.5, 1)", fill: "backwards" });
  docking = setTimeout(power, delay + 90);
  const frames = [1, 0.965, 1.008, 1].map((s) => ({ transform: `scale(${s})` }));
  handheld.animate(frames, { duration: 460, easing: "cubic-bezier(0.3, 0, 0.3, 1)", composite: "add" });
}

/* ---------- Plugging in and ejecting ---------- */
let busy = false;
let current = null; // the cartridge in the console

// dragging the console itself turns it round
const turner = turnable({ handheld, screen, reduced, allowed: () => !busy && !current, onApart: apartNow, onPart: partNow });

/* ---------- Taking the console apart ---------- */
const splitter = $("take-apart");
function apartNow(open) {
  hero.classList.toggle("apart", open);
  splitter.querySelector("span").textContent = open ? "Put it together" : "Take it apart";
}
// the part that's been picked out, or nothing
const partHint = hero.querySelector(".for-apart"), anyPart = partHint.textContent;
function partNow(name) {
  partHint.textContent = name ?? anyPart;
  if (name) say(name);
}
async function takeApart() {
  if (busy || current) return;
  const slow = setTimeout(() => splitter.classList.add("loading"), 150); // the model may have to be downloaded first
  const could = await turner.takeApart();
  clearTimeout(slow);
  splitter.classList.remove("loading");
  if (turner.apart) say("The console is in pieces. The left and right arrow keys turn it, up and down pick out its parts.");
  if (could) return;
  splitter.hidden = true;
  say("This device can’t show the console in 3D.");
}
// clicked shut, and the power comes back on
async function putTogether() {
  await turner.together();
  if (busy || current || turner.apart || reduced()) return;
  say("The console is in one piece again.");
  if (matchMedia("(pointer: coarse)").matches) navigator.vibrate?.(12);
  handheld.parentElement.style.setProperty("--spill", "var(--slot-glow)");
  handheld.classList.add("spilling");
  prime();
  const frames = [1, 0.985, 1].map((s) => ({ transform: `scale(${s})` }));
  handheld.animate(frames, { duration: 260, easing: "ease-out", composite: "add" });
  await energize();
  setTimeout(() => busy || current || handheld.classList.remove("spilling"), 900);
}
splitter.addEventListener("click", () => (turner.apart ? putTogether() : takeApart()));
splitter.addEventListener("keydown", (e) => {
  if (!turner.apart) return;
  const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key], step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (way || step) e.preventDefault();
  if (way) turner.look(way);
  if (step) turner.step(step);
});
addEventListener("keydown", (e) => e.key === "Escape" && turner.apart && !menuOpen() && (turner.part ? turner.step(0) : putTogether()));

// scrolls by this much, and waits until the page has stopped
async function scrollAndWait(by) {
  if (Math.abs(by) < 2) return;
  scrollBy({ top: by, behavior: reduced() ? "instant" : "smooth" });
  for (let still = 0, y = scrollY, i = 0; still < 3 && i < 60; i++) {
    await new Promise((next) => setTimeout(next, 25));
    still = Math.abs(scrollY - y) < 1 ? still + 1 : 0;
    y = scrollY;
  }
}
// what's needed over the console: the header, and the cartridge standing up
const headroom = () => 70 + (handheld.getBoundingClientRect().width * 0.315 * 0.9 * 160) / 140 / 2;
// a cartridge can only go in while the console is back in the hero
function backHome() {
  const { top, bottom } = $("console-stage").getBoundingClientRect();
  const room = headroom();
  const by = top < room ? top - room : bottom > innerHeight ? bottom - innerHeight + 16 : 0;
  return scrollAndWait(Math.min(by, route.homeUntil - scrollY));
}

async function plug(cart, { push = true } = {}) {
  if (busy || current) return;
  busy = true;
  pick(carts.indexOf(cart));
  current = cart;
  palette(cart)?.catch(() => {});
  colour(cart); // so that its light can be drawn ahead of time (.circuits)
  handheld.classList.add("spilling");
  handheld.classList.remove("ready", "calling");
  cart.el.classList.add("away");
  await Promise.all([turner.settle(), backHome()]);
  prime(cart);
  layer(cart, 5); // in front of everything on the way there
  const above = slotPlace(cart), seated = slotPlace(cart, true);
  const { at } = cart;
  // lifts first, then swings over
  const via = { x: at.x + (above.x - at.x) * 0.45, y: above.y + 24, r: above.x > at.x ? 7 : -7, s: (at.s + above.s) / 2 };
  const near = Math.hypot(above.x - at.x, above.y - at.y) < 120;
  await move(cart, above, near ? 160 : 420, "cubic-bezier(0.45, 0, 0.2, 1)", near ? null : via);
  layer(cart, 1); // and now behind the console's front
  await wait(50);
  await move(cart, seated, 130, "cubic-bezier(0.5, 0, 0.9, 0.6)");
  knock(cart, 7);
  spill(cart);
  if (matchMedia("(pointer: coarse)").matches) navigator.vibrate?.(12);
  await start(cart, push);
}

// Opened from another section, where the console is without its cartridges.
// opener: what gets the focus back afterwards. source: a copy of the cartridge standing
// nearby (sections.js), if there is one: that goes into the slot, and back afterwards.
let opener = null, guest = null;
const mover = $("mover");
async function lend(cart, source) {
  // it moves along with the console, which is drawn at another size here
  const m = mover.getBoundingClientRect(), b = source.getBoundingClientRect(), k = m.width / mover.offsetWidth;
  const el = source.cloneNode(true), box = make("div", { className: "guest" }, el);
  const sides = { left: b.left - m.left, top: b.top - m.top, width: b.width, height: b.height };
  for (const side in sides) box.style[side] = `${sides[side] / k}px`;
  mover.append(box);
  source.style.visibility = "hidden";
  guest = { el, box, source, project: cart.project, at: { x: 0, y: 0, r: 0, s: 1 } };
  const above = guestPlace(guest);
  await move(guest, above, 420, "cubic-bezier(0.45, 0, 0.2, 1)", { x: above.x * 0.4, y: above.y + 24, r: above.x > 0 ? 7 : -7, s: (1 + above.s) / 2 });
  box.classList.add("behind");
  await wait(50);
  await move(guest, guestPlace(guest, true), 130, "cubic-bezier(0.5, 0, 0.9, 0.6)");
  knock(guest, 7);
  spill(cart);
}
function guestPlace(g, seated) {
  const to = slotPlace(g, seated), k = mover.getBoundingClientRect().width / mover.offsetWidth;
  return { ...to, x: to.x / k, y: to.y / k };
}
async function sendBack(g, now) {
  guest = null;
  if (!now) {
    const above = guestPlace(g);
    knock(g, -4);
    await move(g, { ...above, y: above.y - 14 }, 200, "cubic-bezier(0.2, 0.9, 0.4, 1)");
    g.box.classList.remove("behind");
    await move(g, HOME, 520, SPRING);
  }
  g.box.remove();
  g.source.style.visibility = "";
}

async function openHere(cart, from, source) {
  if (busy || current) return;
  busy = true;
  current = cart;
  opener = from;
  palette(cart)?.catch(() => {});
  colour(cart);
  handheld.classList.add("spilling");
  await turner.settle();
  const { top, bottom } = document.querySelector(`.rail-${mode}`)?.getBoundingClientRect() ?? handheld.getBoundingClientRect();
  const visible = handheld.getBoundingClientRect();
  // except on phones the console floats, so scrolling wouldn't make any more room
  const room = source && innerWidth < 700 ? headroom() + 8 : 90;
  if (visible.top < room - 20) await scrollAndWait(top - room);
  else if (visible.bottom > innerHeight) await scrollAndWait(bottom - innerHeight + 20);
  prime(cart);
  if (source && !reduced()) await lend(cart, source);
  await start(cart, true);
}

async function start(cart, push) {
  if (push) history.pushState({ cartridge: true }, "", `#${slug(cart.project)}`);
  await energize();
  boot(cart);
  const started = wait(330);
  // the page is laid out and its picture decoded behind the loading bar, so that
  // nothing but movement is left to do once the camera sets off
  const ready = fill(cart);
  await wait(130);
  open();
  await Promise.all([started, ready]);
  await zoom(true);
  busy = false;
  nudge();
  ahead();
}

// From one project straight to another, without leaving the screen.
// dx: how far a finger has already pushed the page aside
async function swap(cart, way, dx = 0) {
  if (busy || !current || cart === current) return;
  busy = true;
  closeGame();
  const old = current, side = way * 3;
  current = cart;
  history.replaceState(history.state, "", `#${slug(cart.project)}`);
  const W = world.offsetWidth;
  const out = dx ? [{ transform: `translateX(${dx}px)` }, { transform: `translateX(${-way * W}px)` }] : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-side}rem)` }];
  const gone = page.animate(out, { duration: reduced() ? 0 : dx ? 220 : 170, easing: dx ? "ease-out" : "ease-in", fill: "forwards" });
  if (dx) glance(way, -way * W, dx);
  page.style.transform = "";
  await gone.finished;
  if (guest) sendBack(guest, true);
  tick(old);
  if (!opener) {
    // behind the page, the cartridges trade places too
    old.el.classList.remove("away");
    old.el.style.transform = "";
    layer(old);
    old.at = HOME;
    cart.el.classList.add("away");
    layer(cart, 1);
    pick(carts.indexOf(cart));
    cart.at = slotPlace(cart, true);
    cart.el.style.transform = css(cart.at);
  }
  await fill(cart);
  page.scrollTop = 0;
  arrive();
  page.getAnimations().forEach((a) => a.cancel());
  if (dx) hide();
  if (!reduced()) page.animate([dx ? { transform: `translateX(${way * W}px)` } : { opacity: 0, transform: `translateX(${side}rem)` }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
  $("world-title").focus({ preventScroll: true });
  busy = false;
  ahead();
}

async function eject() {
  if (busy || !current) return;
  busy = true;
  closeGame();
  document.title = pageTitle;
  const cart = current;
  hide(true); // it may still have been hinting that the page can be swiped
  await covered(false);
  root.style.overflow = document.body.style.paddingRight = "";
  if (!opener) {
    Object.assign(cart, { at: slotPlace(cart, true) }); // the window may have been resized
    cart.el.style.transform = css(cart.at);
  }
  preview(cart);
  colour(cart);
  handheld.classList.add("spilling");
  prime(cart); // measured now, before the camera moves
  await Promise.all([zoom(false), drain(240)]);
  spill(cart);
  route.refresh();
  if (opener) {
    opener.focus({ preventScroll: true });
    opener = current = null;
    busy = false;
    idle();
    if (guest) await sendBack(guest);
    return tick(cart);
  }
  current = null;
  // pops out, then falls back to its place
  const above = slotPlace(cart);
  knock(cart, -4);
  await move(cart, { ...above, y: above.y - 14 }, 200, "cubic-bezier(0.2, 0.9, 0.4, 1)");
  layer(cart, 5);
  cart.el.focus({ preventScroll: true });
  busy = false; // another one can go in while this one flies home
  cart.el.classList.remove("away");
  await move(cart, HOME, 620, SPRING);
  tick(cart);
  if (current !== cart) layer(cart);
}

// Eject goes through the browser's history, so the Back button ejects as well.
// Pressed on the way in, it waits for that to finish.
let leaving = false;
async function finishThenEject() {
  while (current && busy) await new Promise((next) => setTimeout(next, 50));
  leaving = false;
  eject();
}
function leave() {
  if (leaving || !current || !world.open) return;
  leaving = true;
  if (history.state?.cartridge) return history.back(); // carries on in popstate
  history.replaceState(null, "", location.pathname + location.search);
  finishThenEject();
}
addEventListener("popstate", () => {
  if (current) return void finishThenEject();
  const cart = carts.find((c) => `#${slug(c.project)}` === location.hash);
  if (cart) plug(cart, { push: false });
});

/* ---------- Into the screen and out again ----------
   Wide windows: the project page starts as a miniature on the console's screen, and
   it and the hero behind it grow by the same amount, like one move of a camera.
   Tall ones (phones): the page is a very different shape from the screen, so the
   empty screen grows to fill the window first and the page rises on to it. */
const tall = () => innerWidth / innerHeight < 0.85;
const RISE = [{ opacity: 0, transform: "translateY(2rem)" }, { opacity: 1, transform: "translateY(0)" }];

// opened but not seen yet
function open() {
  world.classList.add("waiting");
  hero.classList.add("still"); // keeps the hero as one picture for the graphics card to scale
  hide(true);
  world.showModal();
  world.scrollLeft = 0; // for browsers without overflow: clip
  fit();
  page.scrollTop = 0;
  $("world-title").focus({ preventScroll: true });
  // the page behind stays put, and doesn't shift when its scrollbar goes
  document.body.style.paddingRight = `${innerWidth - root.clientWidth}px`;
  root.style.overflow = "hidden";
}

// on phones the page goes before the screen shrinks, and comes after it has grown
async function covered(on) {
  if (!tall() || reduced()) return void (page.scrollTop = on ? page.scrollTop : 0);
  const a = page.animate(RISE, { duration: on ? 380 : 140, easing: on ? "cubic-bezier(0.2, 0.8, 0.3, 1)" : "ease-in", direction: on ? "normal" : "reverse", fill: "both" });
  await a.finished;
  if (on) return a.cancel();
  page.style.opacity = 0;
  a.cancel();
  page.scrollTop = 0;
}

async function zoom(into) {
  hero.classList.add("still");
  const W = world.offsetWidth, H = world.offsetHeight;
  const from = screen.getBoundingClientRect(), h = hero.getBoundingClientRect();
  const cx = from.left + from.width / 2, cy = from.top + from.height / 2;
  const dx = cx - W / 2, dy = cy - H / 2;
  if (reduced()) {
    world.classList.remove("waiting");
    await world.animate({ opacity: into ? [0, 1] : [1, 0] }, { duration: 150 }).finished;
    if (!into) world.close();
  } else {
    const narrow = tall();
    const k = narrow ? from.width / W : Math.min(from.width / W, from.height / H);
    const timing = {
      duration: into ? (narrow ? 520 : 660) : narrow ? 440 : 520,
      easing: "cubic-bezier(0.7, 0, 0.2, 1)", direction: into ? "normal" : "reverse", fill: "both",
    };
    hero.style.transformOrigin = `${cx - h.left}px ${cy - h.top}px`;
    root.classList.add("diving");
    const small = `translate(${dx}px, ${dy}px) scale(${k}${narrow ? `, ${from.height / H}` : ""})`;
    const moves = [
      (narrow ? glass : world).animate([{ transform: small }, { transform: "translate(0, 0) scale(1)" }], timing),
      hero.animate([{ transform: "translate(0, 0) scale(1)" }, { transform: `translate(${-dx}px, ${-dy}px) scale(${1 / k})` }], timing),
    ];
    if (into) (narrow ? glass : world).animate({ opacity: [0, 1] }, { duration: 140 });
    // from the screen's blue to the project's own colours
    moves.push(air.animate({ opacity: [0, 1] }, { ...timing, easing: "cubic-bezier(0.3, 0, 0.3, 1)" }));
    if (into && narrow) page.style.opacity = 0;
    world.classList.remove("waiting");
    if (into && !narrow) arrive(260);
    if (into && narrow) {
      await wait(330); // the screen has all but arrived
      page.style.opacity = "";
      arrive();
      await covered(true);
    }
    await Promise.all(moves.map((m) => m.finished)).catch(() => {});
    if (!into) world.close();
    moves.forEach((m) => m.cancel());
    root.classList.remove("diving");
  }
  page.style.opacity = "";
  hero.classList.remove("still");
}

/* ---------- The project page ----------
   Everything on it comes from the project's entry. Its colours are taken from the
   corners of its picture, so the picture has no edges: the whole page is its backdrop. */
const air = $("world-air");
// Phone apps have their phones in the picture already. Everything else that runs on a
// screen (websites, desktop apps) is shown running on a laptop.
const PHONE_APP = /android|\bios\b|iphone|jetpack compose|react native|swiftui|flutter/i;
const onLaptop = ({ project }) => !project.hardware && !project.soon && !PHONE_APP.test([project.description, ...(project.tech ?? [])].join(" "));

// Where the devices are in a picture, from side to side: they have sharp edges and the
// backdrop doesn't. Phones zoom in to exactly that much, so nothing is cut off.
function extent(img) {
  const W = 160, H = 90, c = make("canvas", { width: W, height: H }), g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, columns = [];
  for (let x = 1; x < W; x++) {
    let edges = 0;
    for (let y = 1; y < H; y++) {
      const i = (y * W + x) * 4;
      if ([0, 1, 2].some((k) => Math.abs(d[i + k] - d[i + k - 4]) > 22 || Math.abs(d[i + k] - d[i + k - W * 4]) > 22)) edges++;
    }
    if (edges > 1) columns.push(x);
  }
  const from = Math.max(0, (columns[0] ?? 0) / W - 0.03), to = Math.min(1, ((columns.at(-1) ?? W) + 1) / W + 0.03);
  return { mid: (from + to) / 2, span: to - from };
}

const palette = (cart) => (cart.project.soon ? null : (cart.colours ??= mix(cart).catch((e) => ((cart.colours = null), Promise.reject(e)))));
async function mix(cart) {
  const img = new Image();
  img.src = cart.project.image.replace(/(-\d+)?\.webp$/, "-640.webp");
  await img.decode().catch(() => ((img.src = cart.project.image), img.decode()));
  const c = make("canvas", { width: 32, height: 18 }), g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0, 32, 18);
  const at = (x, y) => {
    const d = g.getImageData(x, y, 2, 2).data;
    return [0, 1, 2].map((i) => (d[i] + d[i + 4] + d[i + 8] + d[i + 12]) / 4);
  };
  let corners = [at(0, 0), at(30, 0), at(0, 16), at(30, 16)];
  // the liveliest of them, made as bright as a light would be
  const spread = (rgb) => Math.max(...rgb) - Math.min(...rgb);
  const lively = corners.reduce((a, b) => (spread(b) > spread(a) ? b : a));
  const glow = spread(lively) < 20 ? null : `rgb(${lively.map((v) => Math.round(70 + ((v - Math.min(...lively)) / spread(lively)) * 185))})`;
  // dark or light text, whichever is easier to read on the least friendly corner;
  // the colours give way a little if neither would be easy enough
  const light = (rgb) => rgb.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const onDark = () => 1.05 / (Math.max(...corners.map(light)) + 0.05), onLight = () => (Math.min(...corners.map(light)) + 0.05) / 0.06;
  const dark = onDark() > onLight();
  for (let i = 0; i < 20 && (dark ? onDark() : onLight()) < 7; i++) corners = corners.map((rgb) => rgb.map((v) => v + ((dark ? 0 : 255) - v) * 0.06));
  // blended across the page from a tiny picture the browser stretches
  c.width = 48;
  c.height = 27;
  const px = g.createImageData(48, 27);
  for (let y = 0; y < 27; y++) for (let x = 0; x < 48; x++) {
    const u = x / 47, v = y / 26, i = (y * 48 + x) * 4;
    for (let k = 0; k < 3; k++) px.data[i + k] = (corners[0][k] * (1 - u) + corners[1][k] * u) * (1 - v) + (corners[2][k] * (1 - u) + corners[3][k] * u) * v;
    px.data[i + 3] = 255;
  }
  g.putImageData(px, 0, 0);
  return (cart.palette = { dark, glow, keys: glow && (await tints(glow)), ...extent(img), picture: `url(${c.toDataURL()})` });
}

// The page's keys in the project's colour: the plain ones' pictures, tinted. The dark key
// takes on its hue and some of its light, the white one just a breath of it
const PLAIN = ["dark", "white"].map((name) => `/images/parts/gkey-${name}.webp`);
async function tints(colour) {
  const made = await Promise.all(PLAIN.map(async (src, i) => {
    const img = Object.assign(new Image(), { src });
    await img.decode();
    const c = make("canvas", { width: img.naturalWidth, height: img.naturalHeight }), g = c.getContext("2d");
    const wash = (mode, alpha) => {
      g.globalCompositeOperation = mode;
      g.globalAlpha = alpha;
      g.fillStyle = colour;
      g.fillRect(0, 0, c.width, c.height);
    };
    g.drawImage(img, 0, 0);
    if (i) wash("multiply", 0.16);
    else wash("color", 0.85), wash("screen", 0.16);
    // only where the key is
    g.globalCompositeOperation = "destination-in";
    g.globalAlpha = 1;
    g.drawImage(img, 0, 0);
    const url = c.toDataURL("image/webp", 0.92);
    await Object.assign(new Image(), { src: url }).decode();
    return `url(${url})`;
  })).catch(() => null);
  return made && { "--tint-dark": made[0], "--tint-white": made[1] };
}

// the title is as wide as the window, whatever its length
function fit() {
  const title = $("world-title").firstElementChild;
  title.style.fontSize = "100px";
  title.style.display = "inline-block";
  $("world-title").parentElement.style.setProperty("--wide", (title.offsetWidth / 100).toFixed(3));
  title.style.fontSize = title.style.display = "";
  window.litTitles?.placeHalos();
}
document.fonts.ready.then(() => world.open && fit());

function arrive(delay = 0) {
  world.style.setProperty("--wait", `${delay}ms`);
  world.classList.remove("arriving");
  world.offsetWidth; // start the entrance over
  world.classList.add("arriving");
}

// The pictures on its page, and what resolves once they can be shown
function view(cart) {
  if (cart.view) return cart.view;
  const { title, image, images = [image], imageAlt, soon } = cart.project;
  if (soon) return (cart.view = { nodes: [plugArt()], ready: async () => {} });
  const pictures = [...new Set(images)].map((src) => {
    const img = make("img", { alt: imageAlt || title, src });
    // srcset() is project.js's: smaller copies for smaller screens
    if (srcset(src)) Object.assign(img, { sizes: "(max-width: 900px) 130vw, 62vw", srcset: srcset(src) });
    return img;
  });
  let nodes = pictures, first = [pictures[0]];
  if (onLaptop(cart)) {
    pictures.forEach((img) => img.srcset && (img.sizes = "(max-width: 900px) 80vw, 45vw"));
    nodes = pictures.map((img) => {
      const body = make("img", { className: "laptop-body", alt: "", sizes: "(max-width: 900px) 100vw, 56vw", srcset: "/images/cartridges/laptop-800.webp 800w, /images/cartridges/laptop.webp 1600w", src: "/images/cartridges/laptop.webp" });
      return make("div", { className: "laptop" }, body, img);
    });
    first = [...nodes[0].querySelectorAll("img")];
  }
  return (cart.view = { nodes, ready: () => Promise.all(first.map((img) => img.decode().catch(() => {}))) });
}
// The ones on either side of it are made ready while it's being looked at, unless
// that's data somebody would rather not spend
const thrifty = () => {
  const net = navigator.connection;
  return !!net?.saveData || /2g/.test(net?.effectiveType) || matchMedia("(prefers-reduced-data: reduce)").matches;
};
function ahead() {
  if (thrifty()) return;
  const here = current;
  setTimeout(async () => {
    for (const way of [1, -1]) {
      if (!here || current !== here || thrifty()) return;
      const next = beside(way);
      await Promise.all([palette(next)?.catch(() => null), view(next).ready()]);
    }
  }, 300);
}

// Resolves once the picture can be shown (or has taken too long)
async function fill(cart) {
  const { project } = cart;
  const { title, heading = title, description = soon.querySelector("p").textContent, url, tech = [] } = project;
  const i = carts.indexOf(cart);
  document.title = `${heading} - David Olaniyan`;
  $("world-count").textContent = `${i + 1} of ${carts.length}`;
  for (const [id, step] of [["world-prev", -1], ["world-next", 1]]) {
    const to = carts[(i + step + carts.length) % carts.length];
    $(id).setAttribute("aria-label", `${step < 0 ? "Previous" : "Next"} project: ${to.project.title}`);
  }
  $("world-play").textContent = "Play";
  $("world-text").textContent = description;
  $("world-tech").replaceChildren(...tech.map((t) => make("li", { textContent: t })));
  const link = $("world-link");
  link.hidden = !url;
  link.href = url || "#";
  link.textContent = url?.includes("github.com") ? "View on GitHub" : "Visit site";
  $("world-play").hidden = !EXTRAS[title]?.game;
  $("world-shelf").replaceChildren(
    ...carts.filter((c) => c !== cart).map((c) => {
      const el = copy(c);
      el.setAttribute("aria-label", `Swap to ${c.project.title}`);
      el.addEventListener("click", () => swap(c, carts.indexOf(c) > i ? 1 : -1));
      return make("li", {}, el);
    })
  );
  const place = $("world-picture"), { nodes, ready } = view(cart);
  place.replaceChildren(...nodes);
  $("world-title").replaceChildren(make("span", { textContent: heading }));
  window.litTitles?.split($("world-title"));
  if (world.open) fit();
  const [colours] = await Promise.race([
    Promise.all([palette(cart)?.catch(() => null), ready()]),
    new Promise((done) => setTimeout(() => done([cart.palette]), 1500)),
  ]);
  if (current !== cart) return;
  if (colours?.glow) world.style.setProperty("--flash", colours.glow);
  else world.style.removeProperty("--flash");
  for (const key of ["--tint-dark", "--tint-white"]) world.style.setProperty(key, colours?.keys?.[key] ?? "");
  world.classList.toggle("soon", !!project.soon);
  world.classList.toggle("on-laptop", onLaptop(cart));
  place.style.setProperty("--mid", colours?.mid ?? 0.5);
  place.style.setProperty("--span", colours?.span ?? 1);
  world.classList.toggle("bright", colours ? !colours.dark : document.body.classList.contains("light-theme"));
  blend(colours?.picture ?? "none");
}
// The colours of the project before melt into this one's. Pressing on while they do
// puts the next ones underneath, so nothing jumps
function blend(picture) {
  const last = air.style.backgroundImage;
  const old = air.cloneNode();
  air.style.backgroundImage = picture;
  if (!world.open || !last || air.style.backgroundImage === last || reduced()) return;
  const timing = { duration: 480, easing: "cubic-bezier(0.2, 0.5, 0.4, 1)" };
  if (last === "none") return void air.animate({ opacity: [0, 1] }, timing);
  old.removeAttribute("id");
  air.after(old);
  old.animate({ opacity: [1, 0] }, { ...timing, fill: "forwards" }).finished.finally(() => old.remove());
}

/* ---------- The game: only downloaded when someone presses Play ---------- */
let game = null;
function closeGame() {
  game?.stop();
  game = null;
}
$("world-play").addEventListener("click", async () => {
  const cart = current;
  if (!cart) return;
  if (game) return closeGame(), fill(cart);
  const { startGame } = await import("./game.js");
  if (current !== cart || game) return;
  game = startGame({ project: cart.project, reduced, say, light: world.classList.contains("bright") });
  $("world-picture").replaceChildren(game.canvas);
  $("world-play").textContent = "Stop";
  game.canvas.focus();
  game.canvas.scrollIntoView({ block: "nearest" });
});

page.addEventListener("scroll", () => page.classList.toggle("moved", page.scrollTop > 24), { passive: true });
$("eject").addEventListener("click", leave);
const step = (way) => current && swap(carts[(carts.indexOf(current) + way + carts.length) % carts.length], way);
$("world-prev").addEventListener("click", () => step(-1));
$("world-next").addEventListener("click", () => step(1));
world.addEventListener("keydown", (e) => {
  if (game || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault(), step(e.key === "ArrowLeft" ? -1 : 1);
});
world.addEventListener("cancel", (e) => (e.preventDefault(), leave()));
world.addEventListener("keydown", (e) => e.key === "Escape" && (e.preventDefault(), leave()));

/* ---------- Swiping to the next project (touch screens) ----------
   The page follows the finger, and the cartridge that's next comes in beside it. */
const peek = $("peek");
peek.inert = true; // only a picture: opening the page mustn't put the focus on it
let swipe = null;
const beside = (way) => carts[(carts.indexOf(current) + way + carts.length) % carts.length];
// where the next cartridge is once the page has been pushed dx to the side: just past the
// page's edge, until there's room for it to stand in the middle of the gap
function peekAt(way, dx) {
  const W = world.offsetWidth, w = peek.offsetWidth, far = Math.abs(dx);
  const from = Math.max(W - far / 2, W - far + w / 2 + 16) - W / 2;
  return `translate(-50%, -50%) translateX(${(from * way).toFixed(1)}px) scale(${(0.8 + 0.2 * Math.min(1, far / W)).toFixed(3)})`;
}
function bring(way) {
  const cart = beside(way);
  if (peek.cart !== cart) peek.replaceChildren(copy(cart)), (peek.cart = cart);
  peek.classList.add("on");
}
function hide(now) {
  peek.classList.remove("on");
  peek.getAnimations().forEach((a) => (now || a.playState === "finished") && a.cancel());
}
function glance(way, to, from) {
  peek.style.transform = peekAt(way, to);
  if (!reduced()) peek.animate({ transform: [peekAt(way, from), peekAt(way, to)] }, { duration: 220, easing: "ease-out" });
}

page.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse" || !e.isPrimary || busy || game) return;
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, v: 0, dx: 0, live: false };
});
page.addEventListener("pointermove", (e) => {
  if (swipe?.id !== e.pointerId) return;
  const x = e.clientX - swipe.x, y = e.clientY - swipe.y;
  if (!swipe.live) {
    if (Math.abs(y) > 10 && Math.abs(y) > Math.abs(x)) return void (swipe = null); // that's scrolling
    if (Math.abs(x) < 10) return;
    page.getAnimations().forEach((a) => a.cancel());
    Object.assign(swipe, { live: true, x: swipe.x + Math.sign(x) * 10 });
    page.setPointerCapture(e.pointerId);
    for (const way of [1, -1]) palette(beside(way))?.catch(() => {}); // so that it's ready in time
  }
  const dx = e.clientX - swipe.x, way = dx < 0 ? 1 : -1;
  swipe.v = swipe.v * 0.5 + ((dx - swipe.dx) / Math.max(e.timeStamp - swipe.at, 1)) * 0.5;
  Object.assign(swipe, { dx, at: e.timeStamp });
  bring(way);
  page.style.transform = `translateX(${dx}px)`;
  peek.style.transform = peekAt(way, dx);
});
const lift = (e) => {
  if (swipe?.id !== e.pointerId) return;
  const { live, dx, v } = swipe, way = dx < 0 ? 1 : -1;
  swipe = null;
  if (!live) return;
  // whatever is under the finger wasn't being tapped
  const stop = (c) => (c.preventDefault(), c.stopPropagation());
  page.addEventListener("click", stop, { capture: true, once: true });
  setTimeout(() => page.removeEventListener("click", stop, { capture: true }), 60);
  const far = Math.abs(dx) > world.offsetWidth * 0.28, thrown = Math.abs(v) > 0.45 && v * dx > 0;
  if (e.type === "pointerup" && dx && (far || thrown) && !busy) return void swap(beside(way), way, dx);
  page.style.transform = "";
  if (!reduced()) page.animate({ transform: [`translateX(${dx}px)`, "none"] }, { duration: 380, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.1)" });
  glance(way, 0, dx);
  setTimeout(() => !swipe && !busy && hide(), 220);
};
page.addEventListener("pointerup", lift);
page.addEventListener("pointercancel", lift);

// The first project opened on a touch screen leans aside once, to show that it can
function nudge() {
  if (reduced() || !matchMedia("(pointer: coarse)").matches || recall(localStorage, "swiped")) return;
  setTimeout(() => {
    if (!current || busy || swipe || page.scrollTop > 40) return;
    keep(localStorage, "swiped", 1);
    bring(1);
    peek.style.transform = peekAt(1, 0);
    const timing = { duration: 1000, easing: "ease-in-out" };
    page.animate({ transform: ["none", "translateX(-5rem)", "none"] }, timing);
    peek.animate({ transform: [peekAt(1, 0), peekAt(1, -80), peekAt(1, 0)] }, timing).finished.then(() => !swipe && !busy && hide(), () => {});
  }, 1100);
}

/* ---------- Choosing ---------- */
let picked = -1;
function pick(i) {
  picked = i;
  carts.forEach((c, n) => c.el.classList.toggle("picked", n === i));
}

carts.forEach((cart, i) => {
  const { el } = cart;
  const look = () => {
    if (busy || current || section()) return;
    preview(cart);
    handheld.classList.add("calling");
    palette(cart)?.catch(() => {}); // its colours are wanted as soon as it goes in
  };
  const away = () => {
    if (busy || current || drag) return;
    handheld.classList.remove("calling");
    rest();
  };
  el.addEventListener("pointerenter", (e) => e.pointerType !== "touch" && look());
  el.addEventListener("pointerleave", away);
  el.addEventListener("focus", () => el.matches(":focus-visible") && (pick(i), look()));
  el.addEventListener("blur", () => (picked === i && pick(-1), away()));
  el.addEventListener("keydown", (e) => {
    const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!way || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    carts[(i + way + carts.length) % carts.length].el.focus();
  });
  // a drag ends in a click too; one from the keyboard (detail 0) always counts
  el.addEventListener("click", (e) => (!dragged || !e.detail) && plug(cart));

  /* dragging, with a mouse or pen; on touch screens a swipe has to scroll the page */
  el.addEventListener("pointerdown", (e) => {
    dragged = false;
    if (e.pointerType === "touch" || e.button || busy || current) return;
    el.setPointerCapture(e.pointerId); // a quick flick would otherwise get away
    drag = { cart, id: e.pointerId, x: e.clientX, y: e.clientY, tilt: 0, lastX: e.clientX, live: false };
  });
  el.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const x = e.clientX - drag.x, y = e.clientY - drag.y;
    if (!drag.live) {
      if (Math.hypot(x, y) < 5) return;
      drag.live = dragged = true;
      el.getAnimations().forEach((a) => a.cancel());
      el.classList.add("dragging", "away");
      layer(cart, 5);
      handheld.classList.add("calling");
    }
    // hangs from the pointer: leans the way it's being pulled
    drag.tilt += (Math.max(-14, Math.min(14, (e.clientX - drag.lastX) * 1.4)) - drag.tilt) * 0.25;
    drag.lastX = e.clientX;
    cart.at = { x, y, r: reduced() ? 0 : drag.tilt, s: 1.06 };
    el.style.transform = css(cart.at);
    handheld.classList.toggle("ready", overConsole(e));
  });
  const drop = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const { live } = drag;
    drag = null;
    if (!live) return;
    el.classList.remove("dragging");
    const hit = e.type === "pointerup" && overConsole(e);
    handheld.classList.remove("ready", "calling");
    if (hit) return void plug(cart);
    el.classList.remove("away");
    idle();
    move(cart, HOME, 560, SPRING).then(() => !drag && current !== cart && layer(cart));
  };
  el.addEventListener("pointerup", drop);
  el.addEventListener("pointercancel", drop);
});
let drag = null;
let dragged = false; // the last press was a drag

// generous: anywhere over the console, or just above it, will do
function overConsole(e) {
  const b = handheld.getBoundingClientRect();
  return e.clientX > b.left && e.clientX < b.right && e.clientY > b.top - 90 && e.clientY < b.bottom;
}

/* ---------- The console's keys ---------- */
const pad = document.querySelector(".key-pad");
pad.addEventListener("pointerdown", (e) => {
  if (busy || current) return;
  const b = pad.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
  const step = (Math.abs(x) > Math.abs(y) ? x : y) > 0 ? 1 : -1;
  const side = Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up";
  pad.dataset.side = side;
  secret(side);
  setTimeout(() => delete pad.dataset.side, 140);
  if (section()) return section().choose(step);
  pick(picked < 0 ? 0 : (picked + step + carts.length) % carts.length);
  preview(carts[picked]);
  say(`${carts[picked].project.title} picked`);
});
document.querySelector(".key-a").addEventListener("click", () => busy || current || secret("a") || (section() ? section().go?.() : plug(carts[Math.max(picked, 0)])));
document.querySelector(".key-b").addEventListener("click", () => busy || current || secret("b") || (section() ? section().back?.() : (pick(-1), idle())));

// The oldest cheat code there is turns the console purple, and entering it again turns it
// back. On the console's own keys, or a keyboard.
const CODE = ["up", "up", "down", "down", "left", "right", "left", "right", "b", "a"];
let entered = [];
function secret(key) {
  entered = [...entered, key].slice(-CODE.length);
  if (entered.join() !== CODE.join()) return false;
  entered = [];
  const rare = !root.classList.contains("rare");
  pick(-1);
  flash(icon("M16 18a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2z", "M16 6a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2z", "M9 18a6 6 0 0 1 6 -6a6 6 0 0 1 -6 -6a6 6 0 0 1 -6 6a6 6 0 0 1 6 6z"), make("span", { textContent: rare ? "You found it!" : "Back to blue" }));
  say(rare ? "Secret colour unlocked: the console is purple" : "The console is blue again");
  turner.spin().then(() => setTimeout(() => {
    root.classList.toggle("rare", rare);
    keep(sessionStorage, "rare", rare ? 1 : "");
  }, reduced() ? 0 : 220));
  return true;
}
root.classList.toggle("rare", !!recall(sessionStorage, "rare"));
addEventListener("keydown", (e) => {
  if (current || busy || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  const key = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", a: "a", b: "b", A: "a", B: "b" }[e.key];
  if (key) secret(key);
});

/* ---------- Start ---------- */
sections = createSections({ show, make, carts, copy, mover, open: openHere, say, glimmer });
const route = travel({
  mover, home: $("console-stage"), reduced,
  rails: ["about", "skills", "contact"].map((name) => ({ name, el: document.querySelector(`.rail-${name}`), title: document.querySelector({ about: "#about-me .letters-of", contact: ".footer-say" }[name] ?? null), past: name === "contact" && $("skills").lastElementChild })),
  inner: [{ name: "skills", el: $("skills"), after: "about" }],
  onArrive(name) {
    if (name !== "home") turner.together(500);
    section()?.leave();
    mode = name;
    if (!busy && !current) rest();
  },
  onDock: dock,
});
idle();
// Switched on: the first time in a visit, the screen lights up and power runs out along the
// traces (.woke). Nothing waits for it, and anything shown on the screen cuts it short.
if (!reduced() && !location.hash && !recall(sessionStorage, "woke")) {
  const stage = $("console-stage");
  root.style.setProperty("--wake-y", `${stage.getBoundingClientRect().top - $("main").getBoundingClientRect().top + stage.offsetHeight / 2}px`);
  root.classList.add("woke");
  handheld.classList.add("waking");
  setTimeout(() => handheld.classList.remove("waking"), 1600);
}
keep(sessionStorage, "woke", 1);
/* ---------- Asleep, and switched off ----------
   Left alone for a while, the console dims its screen and dreams of its cartridges: their
   logos circle the site's own. Anything the visitor does wakes it up. While the page is in
   a tab nobody is looking at it's switched off, and comes back on when they return. */
const SLEEPY = 30000; // ms without anything happening
let stirred = performance.now();
const asleep = () => handheld.classList.contains("asleep");
const free = () => !busy && !current && !handheld.matches(".turning, .held") && !document.querySelector("dialog[open]");
function dream() {
  const planets = carts.map((cart, i) => {
    const el = make("i", { className: "planet" }, art(cart));
    el.style.setProperty("--i", i);
    if (reduced()) return el; // not shown (cartridges.css)
    // once round a tilted circle: small and faint at the back, larger as it comes past the front
    const steps = Array.from({ length: 41 }, (_, k) => {
      const a = (k / 40 + i / carts.length) * Math.PI * 2, tilt = -0.2;
      const x = Math.cos(a) * 35, y = Math.sin(a) * 19, near = (Math.sin(a) + 1) / 2;
      return {
        transform: `translate(${(x * Math.cos(tilt) - y * Math.sin(tilt)).toFixed(2)}cqw, ${(x * Math.sin(tilt) + y * Math.cos(tilt)).toFixed(2)}cqw) scale(${(0.5 + near * 0.5).toFixed(3)})`,
        opacity: (0.3 + near * 0.7).toFixed(3),
      };
    });
    el.animate(steps, { duration: 24000, iterations: Infinity });
    return el;
  });
  show(make("i", { className: "orbit" }), mark(), ...planets);
  handheld.classList.add("asleep");
}
function stir(e) {
  // the browser reports the mouse again when something moves under it
  if (e.type === "pointermove" && !e.movementX && !e.movementY) return;
  stirred = performance.now();
  if (asleep()) rest();
}
for (const type of ["pointermove", "pointerdown", "keydown", "scroll", "wheel", "focusin"]) addEventListener(type, stir, { passive: true, capture: true });
(function doze() {
  const left = SLEEPY - (performance.now() - stirred);
  if (left <= 0 && !asleep() && !document.hidden && free()) dream();
  setTimeout(doze, left > 0 ? left : 5000);
})();

let power = 0; // the timer that ends switching on
document.addEventListener("visibilitychange", () => {
  clearTimeout(power);
  if (document.hidden) {
    if (free()) handheld.classList.add("off");
    return;
  }
  stirred = performance.now();
  if (!handheld.classList.contains("off")) return;
  handheld.classList.remove("off");
  if (!free()) return;
  if (asleep()) rest();
  if (reduced()) return;
  handheld.classList.add("waking");
  power = setTimeout(() => handheld.classList.remove("waking"), 1600);
});

// a change of theme shows on the console as well
const isLight = () => document.body.classList.contains("light-theme");
let wasLight = isLight();
new MutationObserver(() => {
  if (current || busy || wasLight === isLight()) return;
  wasLight = isLight();
  flash(
    wasLight
      ? icon("M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0", "M3 12h1", "M12 3v1", "M20 12h1", "M12 20v1", "M5.600 5.600l.700 .700", "M18.400 5.600l-.700 .700", "M17.700 17.700l.700 .700", "M6.300 17.700l-.700 .700")
      : icon("M12 3c.132 0 .263 0 .393 0a7.500 7.500 0 0 0 7.920 12.446a9 9 0 1 1 -8.313 -12.454z"),
    make("span", { textContent: wasLight ? "Light" : "Dark" })
  );
}).observe(document.body, { attributes: true, attributeFilter: ["class"] });

// The phone menu tells screen readers whether it's open, and Escape closes it
const menuButton = document.querySelector(".menu-button"), menu = document.querySelector(".dropdown-content");
const menuOpen = () => menu.classList.contains("active");
const announce = () => menuButton.setAttribute("aria-expanded", menuOpen());
new MutationObserver(announce).observe(menu, { attributes: true, attributeFilter: ["class"] });
announce();
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !menuOpen()) return;
  menuButton.click();
  menuButton.focus();
});

// The other theme's pictures, once everything else is done: switching would otherwise
// leave holes where the console and cartridges are until they had loaded
const later = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1500));
const other = () => {
  if (navigator.connection?.saveData) return;
  const swapped = { dark: "light", light: "dark", navy: "white", white: "navy" };
  for (const { name } of performance.getEntriesByType("resource")) {
    const [, start, look] = name.match(/^(.*\/images\/(?:cartridges|parts)\/.*-)(dark|light|navy|white)\.webp$/) ?? [];
    // the project page's own dark and white keys are the same in both themes
    if (!look || (look === "dark" && start.endsWith("gkey-"))) continue;
    Object.assign(new Image(), { fetchPriority: "low", src: `${start}${swapped[look]}.webp` });
  }
};
document.readyState === "complete" ? later(other) : addEventListener("load", () => later(other), { once: true });

// a link straight to a project opens it without the ceremony
const linked = carts.find((c) => `#${slug(c.project)}` === location.hash);
if (linked) {
  current = linked;
  linked.el.classList.add("away");
  await fill(linked);
  open();
  air.style.opacity = 1;
  world.classList.remove("waiting");
  hero.classList.remove("still");
  ahead();
}
