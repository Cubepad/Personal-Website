// Loaded with `defer`, so the DOM is ready when this runs. Wrapped to keep globals out.
(() => {
  const $ = (id) => document.getElementById(id);
  const show = (el, visible) => el && (el.style.display = visible ? "block" : "none");

  /* ---------- 1. Theme ---------- */
  // The inline script at the top of <body> applies the initial theme; logos and the
  // toggle icon switch via the .light-only / .dark-only CSS classes.
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const themeBtn = $("theme_btn");
  let themeSwitch = null; // the latest theme view transition

  function toggleTheme() {
    const isLight = document.body.classList.toggle("light-theme");
    $("theme-color-meta")?.setAttribute("content", isLight ? "rgb(195, 202, 236)" : "rgb(8, 8, 16)");
    localStorage.setItem("theme", isLight ? "light" : "dark");
  }

  themeBtn?.addEventListener("click", () => {
    themeBtn.classList.add("spin"); // newly shown icon spins in (header.css)
    // the header squashes and wobbles like jelly
    if (!reduceMotion.matches) {
      document.querySelector(".header")?.animate(
        [1, [1.025, 0.88], [0.99, 1.05], [1.005, 0.985], 1].map((s) => ({
          transform: s === 1 ? "scale(1)" : `scale(${s[0]}, ${s[1]})`,
        })),
        { duration: 650, easing: "ease-out", composite: "add" }
      );
    }
    // The new theme grows in a circle from the toggle where View Transitions are
    // supported (main.css turns off the default cross-fade); otherwise switch instantly
    if (!document.startViewTransition || reduceMotion.matches) return toggleTheme();
    const b = themeBtn.getBoundingClientRect();
    const x = b.left + b.width / 2;
    const y = b.top + b.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const root = document.documentElement;
    root.classList.add("vt-theme");
    const t = (themeSwitch = document.startViewTransition(toggleTheme));
    t.ready
      .then(() =>
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          { duration: 650, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" }
        )
      )
      .catch(() => {});
    // a quick second click starts a new transition; only the latest cleans up
    t.finished.finally(() => t === themeSwitch && root.classList.remove("vt-theme"));
  });

  /* ---------- Motion helpers ---------- */
  // Stagger index for the scroll-in cascade (main.css). Project cards get theirs in project.js.
  document
    .querySelectorAll(".about-facts, .skills-grid, .services-container, .not-found-section")
    .forEach((group) => [...group.children].forEach((el, i) => el.style.setProperty("--i", i)));

  // Skill icons draw themselves (skills.css): every line gets pathLength 1 so a
  // dash of length 1 is exactly the whole line
  if (!reduceMotion.matches) {
    for (const grid of document.querySelectorAll(".skills-grid")) {
      grid.querySelectorAll('.skill-icon svg path:not([stroke="none"])').forEach((p) => p.setAttribute("pathLength", "1"));
      grid.classList.add("draw-icons");
    }
  }

  // About statement: split into words that light up as it scrolls through the viewport
  const statement = document.querySelector(".about-statement");
  if (statement && !reduceMotion.matches) {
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
     Pressing anywhere on the page sends an invisible wave outward; each card (and
     the hero name) it reaches stretches along the wave's direction. Holding keeps cards stretched;
     letting go releases them into a springy wobble. Cards farther away (and big
     ones) deform less. Uses `composite: "add"` so it layers on top of the cards'
     own transforms (hover lift, project stacking) instead of replacing them. */
  if (!reduceMotion.matches && Element.prototype.animate) {
    // .hero-line: each line of the name in the hero wobbles too
    const CARDS = ".hero-line, .skill-card, .service-card, .project-card, .arduino-project-card";
    const SPEED = 1.6; // px the wave travels per ms
    const STRETCH = [0.12, -0.08]; // held pose: stretch along the wave, squash across
    const WOBBLE = [[-0.06, 0.05], [0.025, -0.02]]; // after release
    let wave = null;

    const pose = (c, sx, sy) =>
      `rotate(${c.a}deg) scale(${1 + sx * c.k}, ${1 + sy * c.k}) rotate(${-c.a}deg)`;

    function press(x, y) {
      const vh = innerHeight;
      const cards = [];
      for (const el of document.querySelectorAll(CARDS)) {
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
        cards.push(c);
      }
      wave = { start: performance.now(), cards };
    }

    function release() {
      if (!wave) return;
      const elapsed = performance.now() - wave.start;
      for (const c of wave.cards) {
        // how far into the stretch this card got (0 if the wave hasn't reached it yet)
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

    const ignore = (t) => t.closest(".header, #project-modal") || document.querySelector("#project-modal.active");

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

  if (finePointer.matches && !reduceMotion.matches) {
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
        const reach = parseFloat(getComputedStyle(title).fontSize) * 0.9; // ~one letter either side
        for (const c of chars) {
          const b = c.getBoundingClientRect();
          const d = Math.hypot(px - (b.left + b.width / 2), py - (b.top + b.height / 2));
          const f = Math.max(0, 1 - d / reach);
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

  /* ---------- 4. Intersection observers ---------- */
  const sections = document.querySelectorAll("section, footer"); // footer is #contact
  const header = document.querySelector(".header");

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
          if (entry.isIntersecting) header.style.maxWidth = entry.target.id === "home" ? "1280px" : "760px";
        }
      },
      { threshold: 0.4 }
    );
    sections.forEach((s) => headerObserver.observe(s));
  }

  // Nav pill indicator follows the section crossing the middle of the viewport
  const indicator = document.querySelector(".nav-indicator");
  const navLinks = new Map(
    [...document.querySelectorAll('.dropdown-content a[href^="#"]')].map((a) => [a.getAttribute("href").slice(1), a])
  );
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
    if (animate && placed && moved && !reduceMotion.matches && indicator.animate) {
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

  if (navLinks.size) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const link = navLinks.get(entry.target.id);
          if (!entry.isIntersecting || !link) continue;
          activeLink?.classList.remove("active");
          link.classList.add("active");
          activeLink = link;
          updateIndicator();
        }
      },
      { rootMargin: "-50% 0px -49% 0px" }
    );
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
})();
