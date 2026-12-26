// Circuit traces behind the page: a bundle runs out from behind the console, down
// the margins, across the gaps between sections and on to the footer. They light up
// as far as the page has been scrolled.
// Colours come from styles/console-theme.css.
const main = document.getElementById("main");
const NS = "http://www.w3.org/2000/svg";
const svg = document.createElementNS(NS, "svg");
svg.setAttribute("class", "traces");
svg.setAttribute("aria-hidden", "true");
main.prepend(svg);

const reduced = () => document.documentElement.classList.contains("reduce-motion");

// cuts every corner at 45 degrees, the way circuit boards are routed
function route(points, cut) {
  let d = `M${points[0]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1], [x, y] = points[i], [nx, ny] = points[i + 1];
    const c = Math.min(cut, Math.hypot(x - px, y - py) / 2, Math.hypot(nx - x, ny - y) / 2);
    d += `L${x - Math.sign(x - px) * c} ${y - Math.sign(y - py) * c}L${x + Math.sign(nx - x) * c} ${y + Math.sign(ny - y) * c}`;
  }
  return `${d}L${points.at(-1)}`;
}

let power = null;
let lit = null; // what the light that runs along them needs (pulse): its lines and the size of the drawing

function draw() {
  const box = main.getBoundingClientRect();
  const width = box.width;
  const height = document.querySelector("footer").offsetTop - main.offsetTop; // not where it is while it scrolls in
  if (!width || height < 1) return;
  // layout position inside <main>, without the scroll-in scaling of the sections
  const place = (el) => {
    let x = 0, y = 0;
    for (let e = el; e && e !== main; e = e.offsetParent) (x += e.offsetLeft), (y += e.offsetTop);
    return { left: x, top: y, right: x + el.offsetWidth, middle: y + el.offsetHeight / 2, bottom: y + el.offsetHeight };
  };
  const sections = [...main.children].filter((el) => el.matches("section:not(#home)")).map(place);
  const stage = place(document.getElementById("console-stage"));

  const margin = place(document.querySelector(".hero-footer")).left;
  const wide = margin > 72;
  const lines = wide ? 5 : 2;
  const pitch = wide ? 8 : 5;
  const left = wide ? margin / 2 : 9;
  const right = width - left;
  const cut = wide ? 34 : 16;
  const centre = width / 2;

  // down one margin, across under each section, down the other, and in to the footer
  const points = [[centre, stage.middle], [left, stage.middle]];
  let side = left;
  for (const { bottom } of sections.slice(0, -1)) {
    points.push([side, bottom], [(side = side === left ? right : left), bottom]);
  }
  const end = sections.at(-1).bottom, last = end + (height - end) / 2;
  // straight down into the footer where it's wide enough to be under the margin
  if (wide && document.querySelector(".footer-sheet")) points.push([side, height]);
  else points.push([side, last], [centre, last], [centre, height]);
  const path = route(points, cut);
  // parallel lines from one path: stroked thinner and thinner, trace then board colour
  let art = "", shape = "";
  for (let offset = ((lines - 1) / 2) * pitch; offset >= 0; offset -= pitch) {
    art += `<path class="trace" d="${path}" stroke-width="${offset * 2 + 2}"/>`;
    shape += `<path d="${path}" stroke="#fff" stroke-width="${offset * 2 + 2}"/>`;
    if (!offset) continue;
    art += `<path class="gap" d="${path}" stroke-width="${offset * 2 - 2}"/>`;
    shape += `<path d="${path}" stroke="#000" stroke-width="${offset * 2 - 2}"/>`;
  }
  lit = { shape, width };

  const full = Math.round(Math.max(height, points.at(-1)[1] + 40));
  svg.setAttribute("viewBox", `0 0 ${width} ${full}`);
  svg.style.height = `${full}px`;
  // the traces are painted with a gradient that turns from lit to unlit where the power has got to
  svg.innerHTML = `<defs><linearGradient id="power" gradientUnits="userSpaceOnUse" x1="0" x2="0"><stop class="on" offset="0"/><stop class="off" offset="1"/></linearGradient></defs>${art}`;
  power = svg.querySelector("#power");
  light();
}

// everything above a line two thirds down the window is powered
let queued = false;
function light() {
  queued = false;
  if (!power) return;
  const y = reduced() ? 1e5 : innerHeight * 0.7 - main.getBoundingClientRect().top;
  power.setAttribute("y1", y - 140);
  power.setAttribute("y2", y);
}
const queue = () => {
  if (!queued) (queued = true), requestAnimationFrame(light);
};

let redraw = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(redraw);
  redraw = requestAnimationFrame(draw);
}).observe(main);
addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue);
document.addEventListener("motionchange", queue);

/* ---------- Light running along them ----------
   When a cartridge goes in, its light leaves the console and runs on along the traces: a
   ring grows out of the console, and a mask leaves it only where the traces are. */
const wires = document.createElement("div");
wires.className = "wires";
wires.append(document.createElement("i"));
svg.after(wires);

// Made ready ahead of time, for the part of the page that's on the screen.
// from: the element it comes out of
export function charge(from, colour) {
  if (!lit) return;
  const page = main.getBoundingClientRect(), box = from.getBoundingClientRect();
  const top = Math.max(0, -page.top), height = Math.min(innerHeight, page.height - top);
  if (height < 1) return;
  running?.cancel(); // or it would put this away as it ends
  const { shape, width } = lit;
  const image = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 ${top} ${width} ${height}"><mask id="m" maskUnits="userSpaceOnUse" x="0" y="${top}" width="${width}" height="${height}"><g fill="none">${shape}</g></mask><rect y="${top}" width="${width}" height="${height}" mask="url(#m)"/></svg>`;
  wires.style.cssText = `top: ${top}px; height: ${height}px`;
  wires.style.setProperty("--spill", colour);
  wires.style.setProperty("--wires", `url("data:image/svg+xml,${encodeURIComponent(image)}")`);
  const x = box.left + box.width / 2 - page.left, y = box.top + box.height * 0.18 - page.top - top;
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) / 0.8; // its front is at 80%
  Object.assign(wires.firstChild.style, { left: `${x}px`, top: `${y}px`, width: `${reach * 2}px` });
  wires.start = (box.width * 0.5) / reach / 0.8;
  wires.classList.add("ready");
}

let running = null;
/** back: from the page into the console, instead of out of it */
export function pulse(delay, colour, back) {
  if (!wires.classList.contains("ready")) return;
  wires.style.setProperty("--spill", colour);
  const run = back ? 400 : 620;
  const scale = back ? [1, wires.start] : [wires.start, 1], easing = back ? "cubic-bezier(0.4, 0, 0.7, 0.7)" : "cubic-bezier(0.3, 0.3, 0.6, 1)";
  wires.firstChild.animate({ scale }, { duration: run, delay, easing, fill: "both" });
  running = back
    ? wires.animate({ opacity: [0, 0.99, 0.99, 0], offset: [0, 0.2, 0.9, 1] }, { duration: run, delay })
    : wires.animate({ opacity: [0.99, 0.99, 0], offset: [0, 0.5, 1] }, { duration: run * 2, delay });
  running.finished.then(() => wires.classList.remove("ready"), () => {});
}
