// Loaded with `defer` and `blocking="render"`: it runs once the DOM is parsed,
// before the page is first drawn. Wrapped to keep globals out.
(() => {
  const $ = (id) => document.getElementById(id);
  const show = (el, visible) => el && (el.style.display = visible ? "block" : "none");
  const root = document.documentElement;
  const header = document.querySelector(".header");

  /* ---------- Motion setting ----------
     <html class="reduce-motion"> comes from the footer's "Reduce motion"
     switch, or from the device setting until the switch is used (inline
     script in each page). CSS uses it to stop animations; the effects below
     check it every time they run, so flipping the switch applies at once. */
  const motionReduced = () => root.classList.contains("reduce-motion");

  // Anchor links from other pages (/#skills) land on their section instantly
  // instead of smooth-scrolling down from the top (main.css, html.loading)
  addEventListener("load", () => requestAnimationFrame(() => root.classList.remove("loading")), { once: true });

  /* ---------- 1. Theme ---------- */
  // The inline script at the top of <body> applies the initial theme; logos and the
  // toggle icon switch via the .light-only / .dark-only CSS classes.
  const themeBtn = $("theme_btn");
  let themeSwitch = null; // the latest theme view transition

  function toggleTheme() {
    const isLight = document.body.classList.toggle("light-theme");
    $("theme-color-meta")?.setAttribute("content", isLight ? "rgb(221, 228, 252)" : "rgb(4, 8, 32)");
    localStorage.setItem("theme", isLight ? "light" : "dark");
  }

  let waiting = false;
  themeBtn?.addEventListener("click", async () => {
    if (waiting) return;
    themeBtn.classList.add("spin"); // newly shown icon spins in (header.css)
    // the header squashes and wobbles like jelly
    if (!motionReduced()) {
      header?.animate(
        [1, [1.025, 0.88], [0.99, 1.05], [1.005, 0.985], 1].map((s) => ({
          transform: s === 1 ? "scale(1)" : `scale(${s[0]}, ${s[1]})`,
        })),
        { duration: 650, easing: "ease-out", composite: "add" }
      );
    }
    // The page fades to the new theme while the console turns over, and lands with its
    // shell in the new colour. Where View Transitions aren't supported it switches at once
    if (!document.startViewTransition || motionReduced()) return toggleTheme();
    // with a mouse it's always the 3D model that turns, so if that's still loading, or
    // still turning from the last time, it gets a moment
    const ready = consoleInView() && handheld.ready?.();
    if (ready) {
      waiting = true;
      await Promise.race([ready, new Promise((go) => setTimeout(go, 1500))]);
      waiting = false;
    }
    const names = flipNames();
    const turn3d = names.has("console") && handheld.swap?.(); // turn.js, once the model is there
    root.classList.add("vt-theme");
    for (const [name, el] of names) el.style.viewTransitionName = name;
    const t = (themeSwitch = document.startViewTransition(toggleTheme));
    let sides = [];
    t.ready
      .then(() => {
        if (!names.has("console")) return;
        sides = turnOver(turn3d);
        burst();
      })
      .catch(() => {})
      .then(() => turn3d && turn3d());
    // a quick second click starts a new transition; only the latest cleans up
    t.finished.finally(() => {
      for (const side of sides) side.cancel();
      if (t !== themeSwitch) return;
      root.classList.remove("vt-theme");
      for (const el of [handheld, header]) if (el) el.style.viewTransitionName = "";
    });
  });

  // What moves apart from the page: the console, if it's in view and not being turned
  // by hand, and the header when the console is passing under it, to stay on top
  const handheld = $("handheld");
  function consoleInView() {
    const b = handheld?.getBoundingClientRect();
    return !!b && b.bottom > 0 && b.top < innerHeight;
  }
  function flipNames() {
    const names = new Map();
    for (const el of [handheld, header]) if (el) el.style.viewTransitionName = "";
    if (!consoleInView() || handheld.matches(".turning, .held") || document.querySelector("dialog[open]")) return names;
    const b = handheld.getBoundingClientRect();
    names.set("console", handheld);
    // it's lifted as it turns, so a little before they touch
    if (header && b.top - b.height * 0.12 < header.getBoundingClientRect().bottom) names.set("header", header);
    return names;
  }

  // It's lifted off the page, turned and set down again. With the 3D model the turning is
  // left to that; otherwise the picture of the old side turns away, into the shade, until
  // it's edge-on, and the new one carries on from there
  function turnOver(turn3d) {
    const play = (part, frames, options) =>
      root.animate(frames, { fill: "both", pseudoElement: `::view-transition-${part}(console)`, ...options });
    const lift = play(
      "image-pair",
      [
        { transform: "none", easing: "cubic-bezier(0.3, 0, 0.3, 1)" },
        { transform: "translateY(-6%) scale(1.09)", offset: 0.42, easing: "cubic-bezier(0.5, 0, 0.6, 1)" },
        { transform: "translateY(0.8%) scale(0.98)", offset: 0.8, easing: "ease-out" },
        { transform: "none" },
      ],
      { duration: LANDS / 0.8 }
    );
    if (turn3d) return [lift, play("old", { opacity: [0, 0] }, { duration: 1 })];
    const depth = handheld.offsetWidth * 2.2;
    const turn = (part, [from, dim], [to, lit], options) =>
      play(part, { transform: [from, to].map((deg) => `perspective(${depth}px) rotateY(${deg}deg)`), filter: [`brightness(${dim})`, `brightness(${lit})`] }, options);
    return [
      lift,
      turn("old", [0, 1], [90, 0.45], { duration: LANDS * 0.42, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" }),
      turn("new", [-90, 0.55], [0, 1], { duration: LANDS * 0.62, delay: LANDS * 0.42, easing: "cubic-bezier(0.2, 0.7, 0.3, 1.2)" }),
    ];
  }
  const LANDS = 680; // ms from the click until it's back on the page

  // As its new side comes round, energy bursts out from behind it and runs across the
  // whole screen. Whatever it reaches is knocked away from the console, lights up and
  // swings back
  const HIT = `.deck .cart, .hero-eyebrow, .console-hint, .hero-line, .hero-intro, .hero-button,
    .subheading > span, .word, .about-facts > div, .skill-note, .skill-group h3, .skill-key,
    .footer-ask, .message-text, .contact-row, .footer-bottom > *, .not-found-section > :not(.stand)`;
  const SLOWS = 1.5; // it starts fast and loses speed on the way out
  const FROM = 0.55; // its size to begin with, hidden behind the console
  let struck = []; // what the last one set moving
  function burst() {
    for (const old of struck) old.cancel();
    document.querySelectorAll(".burst, .wave").forEach((el) => el.remove());
    const b = handheld.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    // It keeps the console's shape, so how far out something is is counted in consoles:
    // at 1 it's on the edge of it, at 2 on the edge of one twice the size
    const consoles = (dx, dy) => (Math.abs((dx * 2) / b.width) ** 2.6 + Math.abs((dy * 2) / b.height) ** 2.6) ** (1 / 2.6);
    const reach = consoles(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.12; // past the furthest corner
    const start = LANDS * 0.3, duration = 620 + Math.max(innerWidth, innerHeight) * 0.26;

    const flash = Object.assign(document.createElement("div"), { className: "burst" });
    handheld.before(flash);
    flash.animate(
      { opacity: [0, 1, 0.75, 0], scale: [0.45, 1, 1.08, 1.15], offset: [0, 0.25, 0.5, 1] },
      { duration: 1050, delay: start, easing: "cubic-bezier(0.15, 0.7, 0.3, 1)", fill: "both" }
    ).onfinish = () => flash.remove();

    const wave = Object.assign(document.createElement("div"), { className: "wave" });
    const front = wave.appendChild(document.createElement("i"));
    Object.assign(front.style, { left: `${x}px`, top: `${y}px`, width: `${b.width}px`, height: `${b.height}px` });
    document.body.append(wave);
    const steps = Array.from({ length: 17 }, (_, i) => i / 16);
    front.animate(
      { scale: steps.map((t) => FROM + (reach - FROM) * (1 - (1 - t) ** SLOWS)), opacity: steps.map((t) => Math.min(1, t * 8, (1 - t) * 2.2)) },
      { duration, delay: start, fill: "both" }
    ).onfinish = () => wave.remove();

    // all the measuring first, then all the moving
    const hits = [];
    for (const el of document.querySelectorAll(HIT)) {
      const c = el.getBoundingClientRect();
      if (!c.width || c.bottom < 0 || c.top > innerHeight || c.right < 0 || c.left > innerWidth) continue;
      const dx = c.left + c.width / 2 - x, dy = c.top + c.height / 2 - y;
      hits.push([el, dx, dy, Math.hypot(dx, dy) || 1, Math.min(1, Math.max(0, (consoles(dx, dy) - FROM) / (reach - FROM)))]);
    }
    struck = hits.map(([el, dx, dy, far, out]) => {
      const force = 1 - 0.55 * out;
      const push = (el.matches(".cart") ? 22 : 13) * force;
      const at = (k) => `${((dx / far) * push * k).toFixed(1)}px ${((dy / far) * push * k).toFixed(1)}px`;
      const tilt = el.matches(".cart, .skill-key, .hero-button") ? Math.sign(dx) * 5 * force : 0;
      const lit = el.matches(".cart, .skill-key, .hero-button, .contact-row") ? { filter: "brightness(1.45)" } : { color: "var(--flash)" };
      return el.animate(
        [
          { translate: at(0), rotate: "0deg", easing: "cubic-bezier(0.1, 0.7, 0.3, 1)" },
          { translate: at(1), rotate: `${tilt}deg`, ...lit, offset: 0.2, easing: "cubic-bezier(0.4, 0, 0.4, 1)" },
          { translate: at(-0.28), rotate: `${tilt * -0.35}deg`, offset: 0.55, easing: "ease-in-out" },
          { translate: at(0.08), rotate: "0deg", offset: 0.8, easing: "ease-in-out" },
          { translate: at(0), rotate: "0deg" },
        ],
        { duration: 680, delay: start + duration * (1 - (1 - out) ** (1 / SLOWS)), composite: "add" }
      );
    });
  }

  /* ---------- Motion helpers ---------- */
  // Stagger index for the scroll-in cascade (main.css)
  document
    .querySelectorAll(".about-facts, .skills-grid, .not-found-section")
    .forEach((group) => [...group.children].forEach((el, i) => el.style.setProperty("--i", i)));

  // Skill icons draw themselves (skills.css): every line gets pathLength 1 so a
  // dash of length 1 is exactly the whole line
  for (const grid of document.querySelectorAll(".skills-grid")) {
    grid.querySelectorAll('.skill-icon svg path:not([stroke="none"])').forEach((p) => p.setAttribute("pathLength", "1"));
    grid.classList.add("draw-icons");
  }

  // About statement: split into words that light up as it scrolls through the
  // viewport (with reduced motion it's simply all lit; content.css)
  const statement = document.querySelector(".about-statement");
  if (statement) {
    statement.innerHTML = statement.textContent
      .trim()
      .split(/\s+/)
      .map((w) => `<span class="word">${w}</span>`)
      .join(" ");
    const words = statement.children;
    let lit = 0;
    let queued = false;

    const update = () => {
      queued = false;
      const { top, height } = statement.getBoundingClientRect();
      const vh = innerHeight;
      // 0 when the top reaches 85% down the screen, 1 when the bottom reaches 55%
      const progress = Math.min(Math.max((vh * 0.85 - top) / (height + vh * 0.3), 0), 1);
      const target = Math.round(progress * words.length);
      while (lit < target) words[lit++].classList.add("lit");
      while (lit > target) words[--lit].classList.remove("lit");
    };
    const queue = () => {
      if (!queued) (queued = true), requestAnimationFrame(update);
    };
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    update();
  }

  /* ---------- Jelly shockwave ----------
     Pressing anywhere on the page sends an invisible wave outward; each line of the
     name in the hero stretches along the wave's direction as it arrives. Holding keeps it
     stretched; letting go releases it into a springy wobble. Uses `composite: "add"` so it
     layers on top of other transforms instead of replacing them. */
  if (Element.prototype.animate) {
    const LINES = ".hero-line";
    const SPEED = 1.6; // px the wave travels per ms
    const STRETCH = [0.12, -0.08]; // held pose: stretch along the wave, squash across
    const WOBBLE = [[-0.06, 0.05], [0.025, -0.02]]; // after release
    let wave = null;

    const pose = (c, sx, sy) =>
      `rotate(${c.a}deg) scale(${1 + sx * c.k}, ${1 + sy * c.k}) rotate(${-c.a}deg)`;

    function press(x, y) {
      const vh = innerHeight;
      const lines = [];
      for (const el of document.querySelectorAll(LINES)) {
        const b = el.getBoundingClientRect();
        if (b.bottom < -100 || b.top > vh + 100 || !b.width) continue; // only what's on screen
        const dx = b.left + b.width / 2 - x;
        const dy = b.top + b.height / 2 - y;
        const d = Math.hypot(dx, dy);
        const k = Math.max(0.25, 1 - d / 1300) * Math.min(1, Math.max(0.35, 380 / Math.max(b.width, b.height)));
        const c = { el, k, a: (Math.atan2(dy, dx) * 180) / Math.PI, delay: d / SPEED };
        c.anim = el.animate([{ transform: pose(c, 0, 0) }, { transform: pose(c, ...STRETCH) }], {
          duration: 220,
          delay: c.delay,
          easing: "ease-out",
          fill: "forwards",
          composite: "add",
        });
        lines.push(c);
      }
      wave = { start: performance.now(), lines };
    }

    function release() {
      if (!wave) return;
      const elapsed = performance.now() - wave.start;
      for (const c of wave.lines) {
        // how far into the stretch this line got (0 if the wave hasn't reached it yet)
        const f = c.anim.effect.getComputedTiming().progress ?? (elapsed >= c.delay ? 1 : 0);
        c.anim.cancel();
        const wait = Math.max(0, c.delay - elapsed);
        // carry on from where it is: finish the stretch if it wasn't full, then wobble
        const frames = [pose(c, f * STRETCH[0], f * STRETCH[1])];
        const full = f > 0.95;
        if (!full) frames.push(pose(c, ...STRETCH));
        frames.push(pose(c, ...WOBBLE[0]), pose(c, ...WOBBLE[1]), pose(c, 0, 0));
        c.el.animate(
          frames.map((transform) => ({ transform })),
          { duration: full ? 620 : 750, delay: wait, easing: "ease-out", composite: "add" }
        );
      }
      wave = null;
    }

    const ignore = (t) =>
      motionReduced() || t.closest(".header");

    // Mouse / pen: hold to keep the stretch, release to wobble
    document.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch" || e.button !== 0 || ignore(e.target)) return;
      release();
      press(e.clientX, e.clientY);
    });
    addEventListener("pointerup", release);
    addEventListener("pointercancel", release);
    addEventListener("blur", release);

    // Touch: a tap plays the whole thing (a held finger is usually a scroll)
    document.addEventListener("click", (e) => {
      if (e.pointerType !== "touch" || ignore(e.target)) return;
      press(e.clientX, e.clientY);
      release();
    });
  }

  /* ---------- Mouse-only touches (desktop) ---------- */
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

  if (finePointer.matches) {
    // Hero name: letters near the cursor lift in a wave (content.css .hero-char)
    const title = document.querySelector(".hero-title");
    if (title) {
      title.setAttribute("aria-label", title.textContent.replace(/\s+/g, " ").trim());
      for (const word of title.querySelectorAll(".hero-line > span")) {
        word.setAttribute("aria-hidden", "true");
        word.innerHTML = [...word.textContent].map((c) => `<span class="hero-char">${c}</span>`).join("");
      }
      const chars = [...title.querySelectorAll(".hero-char")];
      let px = 0, py = 0, queued = false;

      const lift = () => {
        queued = false;
        const still = motionReduced();
        const reach = parseFloat(getComputedStyle(title).fontSize) * 0.9; // ~one letter either side
        for (const c of chars) {
          const b = c.getBoundingClientRect();
          const d = Math.hypot(px - (b.left + b.width / 2), py - (b.top + b.height / 2));
          const f = still ? 0 : Math.max(0, 1 - d / reach);
          c.style.setProperty("--lift", (f * f).toFixed(3));
        }
      };
      title.addEventListener("pointermove", (e) => {
        px = e.clientX;
        py = e.clientY;
        if (!queued) (queued = true), requestAnimationFrame(lift);
      });
      title.addEventListener("pointerleave", () => {
        // settle back one after another, left to right
        chars.forEach((c, i) => setTimeout(() => c.style.setProperty("--lift", 0), i * 25));
      });
    }
  }

  // iOS Safari only applies :active (press feedback) when a touch listener exists
  document.addEventListener("touchstart", () => {}, { passive: true });

  /* ---------- Copy email / phone ----------
     Clicking copies the address or number instead of opening whatever mail or
     phone app happens to be set up: the button squishes, its icon redraws
     into a tick and the label rolls over to "Copied" (footer.css), and
     screen readers hear the new name. If copying isn't allowed, the link opens as before. */
  if (navigator.clipboard) {
    const SQUISH = [1, [1.06, 0.88], [0.97, 1.05], [1.01, 0.98], 1].map((s) => ({
      transform: s === 1 ? "scale(1)" : `scale(${s[0]}, ${s[1]})`,
    }));
    for (const btn of document.querySelectorAll("[data-copy]")) {
      btn.setAttribute("aria-label", btn.dataset.label);
      let reset = 0;
      btn.addEventListener("click", async (e) => {
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        try {
          await navigator.clipboard.writeText(btn.dataset.copy);
        } catch {
          location.href = btn.href; // copying blocked: open the mail / phone app instead
          return;
        }
        btn.classList.add("copied");
        btn.setAttribute("aria-label", btn.dataset.copied);
        clearTimeout(reset);
        reset = setTimeout(() => {
          btn.classList.remove("copied");
          btn.setAttribute("aria-label", btn.dataset.label);
        }, 2000);
        if (!motionReduced()) btn.animate(SQUISH, { duration: 500, easing: "ease-out", composite: "add" });
      });
    }
  }

  /* ---------- Reduce motion switch (footer) ---------- */
  const motionSwitch = document.querySelector(".motion-toggle");

  function setMotion(reduce, remember) {
    root.classList.toggle("reduce-motion", reduce);
    motionSwitch?.setAttribute("aria-checked", String(reduce));
    if (remember) localStorage.setItem("motion", reduce ? "reduce" : "full");
    document.dispatchEvent(new Event("motionchange")); // the console and its traces listen for this
  }

  if (motionSwitch) {
    motionSwitch.hidden = false;
    motionSwitch.setAttribute("aria-checked", String(motionReduced()));
    motionSwitch.addEventListener("click", () => setMotion(!motionReduced(), true));
  }
  // follow the device setting until the visitor makes their own choice here
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) => {
    if (!localStorage.getItem("motion")) setMotion(e.matches, false);
  });

  /* ---------- 2. Dynamic content (year & experience) ---------- */
  const yearEl = $("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const expEl = $("experience");
  if (expEl) {
    const start = new Date("2024-07-01");
    const now = new Date();
    const months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
    const [n, unit] = months < 12 ? [months, "month"] : [Math.floor(months / 12), "year"];
    expEl.textContent = `${n}+ ${unit}${n !== 1 ? "s" : ""}`;
  }

  /* ---------- 3. Mobile menu ---------- */
  const menuBtn = document.querySelector(".menu-button");
  const dropdown = document.querySelector(".dropdown-content");

  if (menuBtn && dropdown) {
    const hamburgerIcon = $("hamburger_icon");
    const closeIcon = $("close_icon");

    const setMenu = (open) => {
      dropdown.classList.toggle("active", open);
      show(hamburgerIcon, !open);
      show(closeIcon, open);
    };

    menuBtn.addEventListener("click", () => setMenu(!dropdown.classList.contains("active")));

    document.addEventListener("click", (e) => {
      if (e.target.closest("a") || !(menuBtn.contains(e.target) || dropdown.contains(e.target))) {
        setMenu(false);
      }
    });
  }

  /* ---------- 4. Scroll position: reveal, header width, nav pill ---------- */
  const sections = [...document.querySelectorAll("section, footer")]; // footer is #contact

  // While a page transition is bringing this page in, header and nav updates
  // wait until it has finished, so nothing jumps mid-fade (section 5)
  let arrival = null;
  const settle = (fn) => (arrival ? arrival.then(fn) : fn());

  // Scroll reveal
  const revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("show");
        revealObserver.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -300px 0px" }
  );
  document.querySelectorAll(".hidden").forEach((el) => revealObserver.observe(el));

  // Header width follows the section in view
  if (header) {
    const headerObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const width = entry.target.id === "home" ? "1280px" : "760px";
          settle(() => (header.style.maxWidth = width));
        }
      },
      { threshold: 0.4 }
    );
    sections.forEach((s) => headerObserver.observe(s));
  }

  // Nav pill: sits behind the link of the section in the middle of the screen
  const indicator = document.querySelector(".nav-indicator");
  const navLinks = new Map(
    [...document.querySelectorAll('.dropdown-content a[href^="#"]')].map((a) => [a.getAttribute("href").slice(1), a])
  );
  // Each section belongs to its own link, or else to the nearest linked section
  // above it (so the parts of a section count as that section). The hero belongs to
  // none, so the pill tucks away there.
  const owner = new Map();
  {
    let current = null;
    for (const s of sections) owner.set(s, (current = navLinks.get(s.id) || current));
  }
  // owner of the last section whose top has passed the middle of the screen
  const LINE = 0.51; // the lower edge of the strip navObserver watches, or arrivals are missed
  const currentOwner = () => {
    let hit = null;
    for (const s of sections) if (s.getBoundingClientRect().top <= innerHeight * LINE) hit = s;
    return hit ? owner.get(hit) : null;
  };

  let activeLink = null;
  let placed = false;
  const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)"; // --ease-spring

  const boxStyle = (b) => ({
    transform: `translate3d(${b.x}px, ${b.y}px, 0)`,
    width: `${b.w}px`,
    height: `${b.h}px`,
  });

  // Moves between links like liquid: the leading edge shoots ahead so the pill
  // stretches (and thins) across both links, then the trailing edge catches up
  // with a springy settle. Resizes just snap.
  function updateIndicator(animate = true) {
    if (!activeLink || !indicator || !dropdown) return;
    const parent = dropdown.getBoundingClientRect();
    if (parent.width === 0) return;
    const link = activeLink.getBoundingClientRect();
    const to = { x: link.left - parent.left, y: link.top - parent.top, w: link.width, h: link.height };

    // where the pill is right now (mid-animation if a move is still running)
    const m = new DOMMatrixReadOnly(getComputedStyle(indicator).transform);
    const from = { x: m.m41, y: m.m42, w: indicator.offsetWidth, h: indicator.offsetHeight };
    indicator.getAnimations().forEach((a) => a.cancel());
    Object.assign(indicator.style, boxStyle(to), { opacity: "1" });

    const moved = Math.abs(from.x - to.x) > 1 || Math.abs(from.y - to.y) > 1;
    if (animate && placed && moved && !motionReduced() && indicator.animate) {
      const x = Math.min(from.x, to.x);
      const y = Math.min(from.y, to.y);
      const mid = { x, y, w: Math.max(from.x + from.w, to.x + to.w) - x, h: Math.max(from.y + from.h, to.y + to.h) - y };
      // thin out across the direction of travel, like a stretched droplet
      if (Math.abs(from.x - to.x) > Math.abs(from.y - to.y)) (mid.y += mid.h * 0.08), (mid.h *= 0.84);
      else (mid.x += mid.w * 0.05), (mid.w *= 0.9);
      indicator.animate(
        [
          { ...boxStyle(from), easing: "cubic-bezier(0.3, 0, 0.2, 1)" },
          { ...boxStyle(mid), offset: 0.4, easing: SPRING },
          boxStyle(to),
        ],
        { duration: 600 }
      );
    }
    placed = true;
  }

  function setActive(link) {
    if (link === activeLink) return;
    activeLink?.classList.remove("active");
    activeLink = link;
    if (!indicator) return;
    if (link) {
      link.classList.add("active");
      updateIndicator();
    } else {
      indicator.style.opacity = "0"; // no link for this part of the page
      placed = false;
    }
  }

  if (navLinks.size && indicator) {
    // fires whenever a section enters or leaves the middle of the screen
    const navObserver = new IntersectionObserver(() => settle(() => setActive(currentOwner())), {
      rootMargin: "-50% 0px -49% 0px",
    });
    sections.forEach((s) => navObserver.observe(s));

    // Re-measure at most once per frame while resizing
    let resizeQueued = false;
    window.addEventListener("resize", () => {
      if (resizeQueued) return;
      resizeQueued = true;
      requestAnimationFrame(() => {
        resizeQueued = false;
        updateIndicator(false);
      });
    });
  }

  /* ---------- 5. Page transitions ----------
     Going from one page to another cross-fades (main.css). So that it feels
     like one site rather than two pages, the page being left notes its header width and active nav link; the
     new page starts from exactly that state, so the header and pill sit
     perfectly still while the content changes. Once the fade is
     done the pill glides to its new link and the header resizes. */
  const NOTE = "page-handoff";
  let restored = false; // shown again from the back/forward cache

  addEventListener("pageswap", (e) => {
    const vt = e.viewTransition;
    if (!vt) return;
    if (motionReduced()) return vt.skipTransition();
    sessionStorage.setItem(
      NOTE,
      JSON.stringify({
        header: header?.style.maxWidth || "",
        nav: activeLink?.hash || "",
      })
    );
  });

  addEventListener("pageshow", (e) => {
    restored = e.persisted;
  });

  addEventListener("pagereveal", (e) => {
    let note = null;
    try {
      note = JSON.parse(sessionStorage.getItem(NOTE));
    } catch {}
    sessionStorage.removeItem(NOTE);
    const vt = e.viewTransition;
    if (!vt) return;
    if (motionReduced()) return vt.skipTransition();
    if (!note) return;
    // Start the header and nav pill exactly where the last page left them
    // (a page restored from the back/forward cache already is)
    if (!restored) {
      if (header && note.header) {
        header.style.transition = "none";
        header.style.maxWidth = note.header;
      }
      const link = note.nav && [...(dropdown?.querySelectorAll("a") || [])].find((a) => a.hash === note.nav);
      if (link && indicator) {
        indicator.classList.add("instant");
        setActive(link);
      }
      root.getBoundingClientRect(); // apply all of that now, without animating
      if (header) header.style.transition = "";
      indicator?.classList.remove("instant");
    }

    arrival = vt.finished.catch(() => {}).then(() => (arrival = null));
  });
})();
