// Loaded with `defer`, so the DOM is ready when this runs. Wrapped to keep globals out.
(() => {
  const $ = (id) => document.getElementById(id);
  const show = (el, visible) => el && (el.style.display = visible ? "block" : "none");

  /* ---------- 1. Theme ---------- */
  // The inline script at the top of <body> applies the initial theme; logos and the
  // toggle icon switch via the .light-only / .dark-only CSS classes.
  $("theme_btn")?.addEventListener("click", () => {
    const isLight = document.body.classList.toggle("light-theme");
    $("theme-color-meta")?.setAttribute("content", isLight ? "rgb(195, 202, 236)" : "rgb(8, 8, 16)");
    localStorage.setItem("theme", isLight ? "light" : "dark");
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

  /* ---------- 4. Intersection observers ---------- */
  const sections = document.querySelectorAll("section");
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
