// Takes the console down the page. It is one element that lives in the hero; each
// section leaves room for it (a .rail) and it moves from one to the next as the page
// scrolls. The page itself scrolls normally: only the console's position follows it.
//
// Computers and tablets: it floats across, and stays beside a section that is taller than it.
// The browser holds it in place on the screen while the page scrolls (position: sticky, in a
// .track as long as the way it goes), so it can't shake. What's left to do here is to move it
// sideways and change its size.
// Phones: it would cover the text on the way, so it leaves with the section it
// was in and slides in from the side at the next one.
const SHAPE = 734 / 1305; // height / width of the console
const HEADER = 90;
const mix = (a, b, t) => a + (b - a) * t;
const AIR = 28; // left between it and a heading, px
const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
const ease = (t) => t * t * (3 - 2 * t);

/** mover: the element that moves. home: its own place in the hero. rails: the places
    after it, in order, as { name, el, title, past }: title is a heading that
    comes up the page and shouldn't be covered on the way, past what it lets go by first, if
    there's time before the title. inner: sections that share the rail before them.
    onArrive(name) is told which section the console is in, onDock(true or false) when it
    has come to rest in the last one, and when it lifts out again. */
export function travel({ mover, home, rails, inner, reduced, onArrive, onDock }) {
  const wide = matchMedia("(min-width: 700px)");
  let stops = [], legs = [], names = [], base = null, end = 0, now = null, docked = false, animation = null;
  let vh = 0, hold = 0, last = 0; // the window's height, where it's held in it, and where on the page that ends
  const track = mover.parentElement;
  let astray = 0, byHand = typeof ScrollTimeline === "undefined";

  // position on the page, without the scroll-in scaling of the sections
  const place = (el) => {
    let x = 0, y = 0;
    for (let e = el; e; e = e.offsetParent) (x += e.offsetLeft), (y += e.offsetTop);
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };

  function measure() {
    vh = innerHeight;
    end = Math.max(1, document.documentElement.scrollHeight - vh);
    const at = place(home);
    base = { x: at.x + (at.w - mover.offsetWidth) / 2, y: at.y, w: mover.offsetWidth };
    stops = [{ name: "home", ...base, h: base.w * SHAPE, room: 0 }];
    for (const { name, el, title, past } of rails) {
      if (!el.offsetWidth) continue; // not used at this window size
      const r = place(el), h = r.w * SHAPE;
      stops.push({ name, x: r.x, y: r.y, w: r.w, h, room: Math.max(0, r.h - h), title: title && place(title), past: past && place(past) });
    }
    legs = [];
    names = [[-1, "home"]];
    for (let i = 1; i < stops.length; i++) {
      const from = stops[i - 1], to = stops[i];
      let a, b;
      if (wide.matches) {
        a = Math.max(0, from.y + from.room - level(from));
        b = Math.min(end, to.y - level(to));
        a = Math.max(0, Math.min(a, b - 260));
        names.push([(a + b) / 2, to.name]);
      } else {
        a = Math.min(Math.max(from.y + from.h, to.y - vh), end - 1);
        b = Math.min(a + vh * 0.5, end);
        names.push([a, to.name]);
      }
      const beside = to.title && to.title.x > to.x + to.w; // the title comes up next to its place, not over it
      const pass = wide.matches && to.title && !beside && passing(to, a, b), side = [a, pass?.by ?? a + (b - a) / 1.7];
      if (wide.matches && to.past) {
        side[0] = clamp(to.past.y + to.past.h - level(to), a, b - 160);
        side[1] = clamp(side[1], side[0] + 160, b);
        if (beside) {
          side[1] = clamp(to.title.y - level(to) - to.h + AIR, a + 160, side[1]);
          side[0] = clamp(side[0], a, side[1] - 200);
        }
      }
      legs.push({ from, to, a, b, pass, side });
    }
    for (const { name, el, after } of inner) {
      const i = names.findIndex((n) => n[1] === after);
      if (i > 0 && !names.some((n) => n[1] === name)) names.splice(i + 1, 0, [place(el).y - vh * 0.6, name]);
    }
  }
  // how far down the window it floats while beside a section
  const level = (stop) => Math.max(HEADER, (vh - stop.h) / 2);

  // Past a heading in the middle of the page: it's over at the side before the heading gets up
  // to it, and small enough to leave it uncovered until it has gone by
  function passing(to, a, b) {
    const { title } = to, top = level(to);
    const by = Math.max(a + 160, title.y - top - to.h - AIR);
    const w = Math.min(to.w, to.x + to.w - (title.x + title.w + AIR));
    if (title.y > to.y || w < to.w * 0.6) return null; // it's under it, or there's no room beside it
    const gone = title.y + title.h - top - (to.h - w * SHAPE) / 2 + AIR / 2;
    return { w, by, gone, until: Math.max(b, gone + 120) };
  }

  // Holds it at the same height as it floats at, from the hero to the last place on its way
  function anchor() {
    const h = base.w * SHAPE, to = stops.at(-1), floats = wide.matches && stops.length > 1;
    hold = Math.min(level(stops[0]), base.y);
    last = floats ? Math.max(base.y, to.y + (to.h - h) / 2) : base.y;
    track.style.height = floats ? `${last - base.y + h}px` : "";
    track.style.marginBottom = floats ? `${base.y - last}px` : "";
    mover.style.position = floats ? "sticky" : "";
    mover.style.top = floats ? `${hold}px` : "";
  }
  // where on the page that leaves it
  const held = (s) => clamp(s + hold, base.y, last);

  const rest = (stop, s) => ({ x: stop.x, y: stop.room ? clamp(s + level(stop), stop.y, stop.y + stop.room) : stop.y, w: stop.w, r: 0 });
  function where(s) {
    let at = stops[0];
    for (const { from, to, a, b, pass, side: [go, by] } of legs) {
      if (s <= a) return rest(from, s);
      if (s < b || s < pass?.until) {
        const p = rest(from, s), q = rest(to, s), t = Math.min(1, (s - a) / (b - a));
        if (reduced()) return wide.matches && (pass ? s < pass.gone : t < 0.5) ? p : q;
        if (!wide.matches) return { ...q, x: q.x + (1 - t) ** 2 * q.w * 0.75, r: (1 - t) ** 2 * 9 };
        // sideways first, so it's out of the way of what's in the middle of the page. On the
        // screen its middle goes straight from one height to the other
        const e = ease(t), side = ease(clamp((s - go) / (by - go), 0, 1));
        const goal = pass ? mix(pass.w, q.w, ease(clamp((s - pass.gone) / (pass.until - pass.gone || 1), 0, 1))) : q.w, w = mix(p.w, goal, side);
        const middle = (stop, s) => rest(stop, s).y + stop.h / 2 - s;
        return { x: mix(p.x, q.x + q.w - goal, side), y: s + mix(middle(from, a), middle(to, b), e) - (w * SHAPE) / 2, w, r: Math.sin(Math.PI * t) * (q.x + q.w / 2 > p.x + p.w / 2 ? 5 : -5) };
      }
      at = to;
    }
    return rest(at, s);
  }
  // from its middle, so that leaning and shrinking don't shift it
  const css = ({ x, y, w, r }, s) => `translate(${(x + w / 2 - base.x - base.w / 2).toFixed(1)}px, ${(y - held(s) + ((w - base.w) * SHAPE) / 2).toFixed(1)}px) scale(${(w / base.w).toFixed(4)}) rotate(${r.toFixed(2)}deg)`;

  /* The whole route is worked out once and handed to the browser as an animation driven
     by scrolling, so it keeps up even while the page is busy. Browsers without those
     get the same route, moved by hand. */
  function lay() {
    measure();
    anchor();
    animation?.cancel();
    animation = null;
    if (byHand) return follow();
    const at = new Set([0, end]);
    for (const { from, to, a, b, pass, side } of legs) {
      for (let i = 0; i <= 8; i++) at.add(mix(...side, i / 8));
      if (pass) for (let i = 0; i <= 8; i++) at.add(mix(pass.gone, pass.until, i / 8));
      for (let i = 0; i <= 24; i++) at.add(mix(a, b, i / 24));
      at.add(a + 0.01);
      for (const s of [from, to]) if (s.room) for (const y of [s.y, s.y + s.room]) at.add(y - level(s));
    }
    for (const y of [base.y, last]) at.add(y - hold);
    const points = [...at].filter((s) => s >= 0 && s <= end).sort((a, b) => a - b);
    animation = mover.animate(points.map((s) => ({ offset: s / end, transform: css(where(s), s) })), {
      timeline: new ScrollTimeline({ source: document.documentElement }), rangeStart: "0px", rangeEnd: `${end}px`, fill: "both",
    });
  }

  // Not every browser's scroll animations take it to the right place. If this one's keep
  // it somewhere else, it's moved by hand from then on
  function check() {
    const is = new DOMMatrixReadOnly(getComputedStyle(mover).transform), should = new DOMMatrixReadOnly(css(where(scrollY), scrollY));
    astray = Math.hypot(is.e - should.e, is.f - should.f) > 40 ? astray + 1 : 0;
    if (astray < 4) return;
    byHand = true;
    animation.cancel();
    animation = null;
  }

  function follow() {
    if (animation && base) check();
    if (!animation && base) mover.style.transform = css(where(scrollY), scrollY);
    let name = "home";
    for (const [s, n] of names) if (scrollY > s) name = n;
    if (name !== now) onArrive((now = name));
    // it has to leave by a little more than it takes to arrive, so it can't flicker
    const leg = legs.at(-1), down = !!leg && scrollY > leg.b - (docked ? 60 : 3);
    if (down !== docked) onDock((docked = down));
  }

  let queued = 0;
  const queue = () => (queued ||= requestAnimationFrame(() => ((queued = 0), follow())));
  addEventListener("scroll", queue, { passive: true });
  let relay = 0;
  const again = () => {
    cancelAnimationFrame(relay);
    relay = requestAnimationFrame(() => {
      // the page is only pretending to be a different size while a project is open
      if (document.documentElement.style.overflow === "hidden") return void (stale = true);
      lay();
      follow();
    });
  };
  let stale = false;
  const sizes = new ResizeObserver(again);
  for (const el of [document.body, home, ...rails.map((r) => r.el)]) sizes.observe(el);
  document.addEventListener("motionchange", again);
  lay();
  follow();

  return {
    // the furthest the page can be scrolled with the console still in the hero
    get homeUntil() {
      return legs.length ? legs[0].a : Infinity;
    },
    refresh() {
      if (stale) (stale = false), again();
    },
  };
}
