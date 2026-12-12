// Loaded with `defer`, so the DOM is ready when this runs. Wrapped to keep globals out.
(() => {
  const $ = (id) => document.getElementById(id);
  const show = (el, visible) => el && (el.style.display = visible ? "block" : "none");

  /* ---------- 1. Theme ---------- */
  // The inline script at the top of <body> applies the initial theme; logos and the
  // toggle icon switch via the .light-only / .dark-only CSS classes.
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const themeBtn = $("theme_btn");

  function toggleTheme() {
    const isLight = document.body.classList.toggle("light-theme");
    $("theme-color-meta")?.setAttribute("content", isLight ? "rgb(195, 202, 236)" : "rgb(8, 8, 16)");
    localStorage.setItem("theme", isLight ? "light" : "dark");
  }

  themeBtn?.addEventListener("click", () => {
    themeBtn.classList.add("spin"); // newly shown icon spins in (header.css)
    // Cross-fade the whole page where View Transitions are supported; otherwise switch instantly
    if (document.startViewTransition && !reduceMotion.matches) document.startViewTransition(toggleTheme);
    else toggleTheme();
  });

  /* ---------- Motion helpers ---------- */
  // Stagger index for the scroll-in cascade (main.css). Project cards get theirs in project.js.
  document
    .querySelectorAll(".about-facts, .skills-grid, .services-container, .not-found-section")
    .forEach((group) => [...group.children].forEach((el, i) => el.style.setProperty("--i", i)));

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
     Pressing anywhere on the page sends an invisible wave outward; each card it
     reaches stretches along the wave's direction. Holding keeps cards stretched;
     letting go releases them into a springy wobble. Cards farther away (and big
     ones) deform less. Uses `composite: "add"` so it layers on top of the cards'
     own transforms (hover lift, project stacking) instead of replacing them. */
  if (!reduceMotion.matches && Element.prototype.animate) {
    const CARDS = ".skill-card, .service-card, .project-card, .arduino-project-card";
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

  function updateIndicator() {
    if (!activeLink || !indicator || !dropdown) return;
    const parent = dropdown.getBoundingClientRect();
    if (parent.width === 0) return;
    const link = activeLink.getBoundingClientRect();

    Object.assign(indicator.style, {
      transform: `translate3d(${link.left - parent.left}px, ${link.top - parent.top}px, 0)`,
      width: `${link.width}px`,
      height: `${link.height}px`,
      opacity: "1",
    });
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
        updateIndicator();
      });
    });
  }
})();
