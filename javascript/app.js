/**
 * 1. THEME CONFIGURATION
 */
const theme = {
  btn: null,
  moonIcon: null,
  sunIcon: null,
  logo: null,
  logoEnlarged: null,
  themeColorMeta: null,

  toggle() {
    const isLight = document.body.classList.toggle("light-theme");
    this.updateUI(isLight);
    localStorage.setItem("theme", isLight ? "light" : "dark");
  },

  updateUI(isLight) {
    if (this.logo) this.logo.src = `logo/logo-${isLight ? "black" : "white"}.svg`;
    if (this.logoEnlarged) this.logoEnlarged.src = `logo/logo-${isLight ? "black" : "white"}-outline.svg`;
    
    if (this.moonIcon) this.moonIcon.style.display = isLight ? "block" : "none";
    if (this.sunIcon) this.sunIcon.style.display = isLight ? "none" : "block";

    if (this.themeColorMeta) {
      this.themeColorMeta.setAttribute("content", isLight ? "rgb(195, 202, 236)" : "rgb(8, 8, 16)");
    }
  },

  init() {
    this.btn = document.getElementById("theme_btn");
    this.moonIcon = document.getElementById("moon_icon");
    this.sunIcon = document.getElementById("sun_icon");
    this.logo = document.getElementById("logo");
    this.logoEnlarged = document.getElementById("logo_enlarged");
    this.themeColorMeta = document.getElementById("theme-color-meta");

    const stored = localStorage.getItem("theme");
    const isLight = stored ? stored === "light" : !matchMedia("(prefers-color-scheme: dark)").matches;

    if (isLight) document.body.classList.add("light-theme");
    this.updateUI(isLight);

    if (this.btn) this.btn.addEventListener("click", () => this.toggle());
  },
};

/**
 * 2. MAIN INITIALIZATION (Runs when DOM is ready)
 */
document.addEventListener("DOMContentLoaded", () => {
  
  // --- A. Initialize Theme ---
  theme.init();

  // --- B. Dynamic Content (Year & Experience) ---
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const expEl = document.getElementById("experience");
  if (expEl) {
    const startDate = new Date("2024-07-01");
    const today = new Date();
    const months = (today.getFullYear() - startDate.getFullYear()) * 12 + (today.getMonth() - startDate.getMonth());
    
    expEl.textContent = months < 12 
      ? `${months}+ month${months !== 1 ? "s" : ""}` 
      : `${Math.floor(months / 12)}+ year${Math.floor(months / 12) > 1 ? "s" : ""}`;
  }

  // --- C. Mobile Menu ---
  const menuBtn = document.querySelector(".menu-button");
  const dropdownContent = document.querySelector(".dropdown-content");
  const hamburgerIcon = document.getElementById("hamburger_icon");
  const closeIcon = document.getElementById("close_icon");

  if (menuBtn && dropdownContent) {
    menuBtn.addEventListener("click", () => {
      const isActive = dropdownContent.classList.toggle("active");
      hamburgerIcon.style.display = isActive ? "none" : "block";
      closeIcon.style.display = isActive ? "block" : "none";
    });

    document.addEventListener("click", (e) => {
      if ((!menuBtn.contains(e.target) && !dropdownContent.contains(e.target)) || e.target.closest("a")) {
        dropdownContent.classList.remove("active");
        hamburgerIcon.style.display = "block";
        closeIcon.style.display = "none";
      }
    });
  }

  // --- D. Intersection Observers ---
  const sections = document.querySelectorAll("section");
  const header = document.querySelector(".header");

  // 1. Scroll Reveal Observer
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("show");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -300px 0px", threshold: 0 });

  document.querySelectorAll(".hidden").forEach((el) => revealObserver.observe(el));

  // 2. Header Resizing Observer
  if (header) {
    const headerObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          header.style.maxWidth = entry.target.id === "home" ? "1280px" : "760px";
        }
      });
    }, { threshold: 0.4 });
    sections.forEach((section) => headerObserver.observe(section));
  }

  // 3. Nav Pill Indicator Observer
  const navLinks = document.querySelectorAll(".dropdown-content a");
  const indicator = document.querySelector(".nav-indicator");

  function updateIndicator(activeLink) {
    if (!activeLink || !indicator || !dropdownContent) return;
    const linkRect = activeLink.getBoundingClientRect();
    const parentRect = dropdownContent.getBoundingClientRect();
    
    if (parentRect.width === 0) return;

    indicator.style.transform = `translate3d(${linkRect.left - parentRect.left}px, ${linkRect.top - parentRect.top}px, 0)`;
    indicator.style.width = `${linkRect.width}px`;
    indicator.style.height = `${linkRect.height}px`;
    indicator.style.opacity = "1";
  }

  const navObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const link = document.querySelector(`.dropdown-content a[href="#${entry.target.id}"]`);
      if (entry.isIntersecting && link) {
        navLinks.forEach((a) => a.classList.remove("active"));
        link.classList.add("active");
        updateIndicator(link);
      }
    });
  }, { rootMargin: "-50% 0px -49% 0px", threshold: 0 });

  sections.forEach((section) => navObserver.observe(section));

  window.addEventListener("resize", () => {
    const currentActive = document.querySelector(".dropdown-content a.active");
    if (currentActive) updateIndicator(currentActive);
  });
});

/**
 * 3. GLOBAL WINDOW EVENTS
 */
function setViewportHeight() {
  document.documentElement.style.setProperty("--vh", `${window.innerHeight * 0.01}px`);
}
window.addEventListener("resize", setViewportHeight);
setViewportHeight();