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

  /* ---------- Island ----------
     A small capsule that drops out of the header with a short confirmation
     ("Email copied", "Light mode on"). It's also a live region, so screen
     readers hear the same message. */
  const island = document.querySelector(".island");
  const icon = (paths) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const ICONS = {
    check: icon('<path d="M5 12l5 5l10 -10" />'),
    sun: icon('<path d="M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0" /><path d="M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7" />'),
    moon: icon('<path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z" />'),
  };
  // springs out of the header (stretched wide, then settling), and tucks back in
  const POP = [
    { opacity: 0, transform: "translateY(-0.6rem) scale(0.45, 0.3)" },
    { opacity: 1, transform: "translateY(0) scale(1.08, 0.9)", offset: 0.45 },
    { transform: "scale(0.97, 1.04)", offset: 0.7 },
    { transform: "none" },
  ];
  const TUCK = [{ opacity: 1 }, { opacity: 0, transform: "translateY(-0.5rem) scale(0.6, 0.4)" }];
  let islandTimer = 0;

  function notify(text, glyph = "check") {
    if (!island) return;
    clearTimeout(islandTimer);
    island.getAnimations().forEach((a) => a.cancel());
    island.innerHTML = `${ICONS[glyph]}<span>${text}</span>`;
    island.classList.add("open");
    if (!motionReduced() && island.animate) island.animate(POP, { duration: 600, easing: "ease-out" });
    islandTimer = setTimeout(() => {
      const close = () => {
        island.classList.remove("open");
        island.textContent = "";
      };
      if (motionReduced() || !island.animate) return close();
      island.animate(TUCK, { duration: 260, easing: "ease-in", fill: "forwards" }).finished.then(close, () => {});
    }, 1800);
  }

  /* ---------- 1. Theme ---------- */
  // The inline script at the top of <body> applies the initial theme; logos and the
  // toggle icon switch via the .light-only / .dark-only CSS classes.
  const themeBtn = $("theme_btn");
  let themeSwitch = null; // the latest theme view transition

  function toggleTheme() {
    const isLight = document.body.classList.toggle("light-theme");
    $("theme-color-meta")?.setAttribute("content", isLight ? "rgb(195, 202, 236)" : "rgb(8, 8, 16)");
    localStorage.setItem("theme", isLight ? "light" : "dark");
    notify(isLight ? "Light mode on" : "Dark mode on", isLight ? "sun" : "moon");
  }

  themeBtn?.addEventListener("click", () => {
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
    // The new theme grows in a circle from the toggle where View Transitions are
    // supported (main.css turns off the default cross-fade); otherwise switch instantly
    if (!document.startViewTransition || motionReduced()) return toggleTheme();
    const b = themeBtn.getBoundingClientRect();
    const x = b.left + b.width / 2;
    const y = b.top + b.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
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
     Pressing anywhere on the page sends an invisible wave outward; each card (and
     the hero name) it reaches stretches along the wave's direction. Holding keeps cards stretched;
     letting go releases them into a springy wobble. Cards farther away (and big
     ones) deform less. Uses `composite: "add"` so it layers on top of the cards'
     own transforms (hover lift, project stacking) instead of replacing them. */
  if (Element.prototype.animate) {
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

    const ignore = (t) =>
      motionReduced() || t.closest(".header, #project-modal") || document.querySelector("#project-modal.active");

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
     into a tick and the label rolls over to "Copied" (footer.css), and the
     island confirms it. If copying isn't allowed, the link opens as before. */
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
        clearTimeout(reset);
        reset = setTimeout(() => btn.classList.remove("copied"), 2000);
        if (!motionReduced()) btn.animate(SQUISH, { duration: 500, easing: "ease-out", composite: "add" });
        notify(btn.dataset.copied);
      });
    }
  }

  /* ---------- Reduce motion switch (footer) ---------- */
  const motionSwitch = document.querySelector(".motion-toggle");

  function setMotion(reduce, remember) {
    root.classList.toggle("reduce-motion", reduce);
    motionSwitch?.setAttribute("aria-checked", String(reduce));
    if (remember) localStorage.setItem("motion", reduce ? "reduce" : "full");
    document.dispatchEvent(new Event("motionchange")); // project.js re-checks the stacking cards
  }

  if (motionSwitch) {
    motionSwitch.hidden = false;
    motionSwitch.setAttribute("aria-checked", String(motionReduced()));
    motionSwitch.addEventListener("click", () => {
      setMotion(!motionReduced(), true);
      notify(motionReduced() ? "Reduced motion on" : "Reduced motion off");
    });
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
  // above it (so the hardware projects count as Projects). The hero belongs to
  // none, so the pill tucks away there.
  const owner = new Map();
  {
    let current = null;
    for (const s of sections) owner.set(s, (current = navLinks.get(s.id) || current));
  }
  // owner of the last section whose top has passed the middle of the screen
  const currentOwner = () => {
    let hit = null;
    for (const s of sections) if (s.getBoundingClientRect().top <= innerHeight / 2) hit = s;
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
     like one site rather than two pages:
     - the page being left notes its header width and active nav link; the
       new page starts from exactly that state, so the header and pill sit
       perfectly still while the content changes. Once the fade is
       done the pill glides to its new link and the header resizes.
     - between the home and projects pages, the project cards on screen get
       matching names (project-card-0, -1, ...), so the browser flies each
       card from its old spot to its new one. */
  const NOTE = "page-handoff";
  const named = [];
  let restored = false; // shown again from the back/forward cache

  // While named, a card's frosted-glass blur is switched off: the browser would
  // carry it over to the flying copy, and it would keep blurring the page
  // underneath after the card itself has faded (the card is near-opaque anyway)
  function nameCards(cards) {
    for (const card of cards) {
      card.style.viewTransitionName = `project-card-${[...card.parentElement.children].indexOf(card)}`;
      card.style.viewTransitionClass = "project-card";
      card.style.backdropFilter = card.style.webkitBackdropFilter = "none";
      named.push(card);
    }
    return cards.length;
  }
  const clearNames = () => {
    for (const el of named.splice(0)) {
      el.style.viewTransitionName = el.style.viewTransitionClass = "";
      el.style.backdropFilter = el.style.webkitBackdropFilter = "";
    }
  };
  const headerBottom = () => (header ? header.getBoundingClientRect().bottom : 0);
  const projectCards = () => [...document.querySelectorAll(".projects-grid > .project-card")];
  // A card that starts under the header would be drawn over it while flying,
  // so only cards fully below it take part
  const belowHeader = (cards) => cards.filter((c) => c.getBoundingClientRect().top >= headerBottom());

  addEventListener("pageswap", (e) => {
    const vt = e.viewTransition;
    if (!vt) return;
    if (motionReduced()) return vt.skipTransition();
    // Cards only fly where the next page will show them: the projects page, or
    // going back/forward (which may return to the cards). Links into the home
    // page land on the hero or on other sections.
    const { entry, navigationType } = e.activation || {};
    const toCards =
      !entry || navigationType === "traverse" || /^\/projects(\.html)?$/.test(new URL(entry.url).pathname);
    const cards = toCards ? belowHeader(projectCards()) : [];
    sessionStorage.setItem(
      NOTE,
      JSON.stringify({
        header: header?.style.maxWidth || "",
        nav: activeLink?.hash || "",
        cards: nameCards(cards),
      })
    );
  });

  addEventListener("pageshow", (e) => {
    restored = e.persisted;
    if (restored) clearNames(); // still set from when this page was left
  });

  addEventListener("pagereveal", (e) => {
    let note = null;
    try {
      note = JSON.parse(sessionStorage.getItem(NOTE));
    } catch {}
    sessionStorage.removeItem(NOTE);
    clearNames();
    const vt = e.viewTransition;
    if (!vt) return;
    if (motionReduced()) return vt.skipTransition();
    if (!note) return;
    const undo = [];

    // Cards flying in from the last page: if ours are on screen, name them and
    // show their section right away instead of running its usual reveal
    const cards = note.cards ? projectCards() : [];
    const onScreen = (c) => {
      const b = c.getBoundingClientRect();
      return b.bottom > headerBottom() && b.top < innerHeight;
    };
    if (cards.some(onScreen)) {
      nameCards(belowHeader(cards));
      cards[0].closest(".hidden")?.classList.add("show", "arrived");
      for (const card of cards) {
        // no loading shimmer or fade-in: the screenshot should land as it left
        const img = card.querySelector(".project-image");
        img?.closest(".project-image-container").classList.remove("is-loading");
        if (img) (img.style.transition = "none"), undo.push(() => (img.style.transition = ""));
      }
      // fan out one after another
      vt.ready
        .then(() => {
          for (const a of document.getAnimations()) {
            const n = /project-card-(\d+)/.exec(a.effect?.pseudoElement || "");
            if (n) a.effect.updateTiming({ delay: n[1] * 45 });
          }
        })
        .catch(() => {});
    }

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

    arrival = vt.finished
      .catch(() => {})
      .then(() => {
        arrival = null;
        clearNames();
        undo.forEach((f) => f());
      });
  });
})();
