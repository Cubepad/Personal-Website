const arrowSVG = `
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
    stroke-linejoin="round" class="icon icon-tabler icons-tabler-outline icon-tabler-arrow-narrow-right">
    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
    <path d="M5 12l14 0" />
    <path d="M15 16l4 -4" />
    <path d="M15 8l4 4" />
  </svg>`;

const infoSVG = `
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
    stroke-linejoin="round" class="icon icon-tabler icons-tabler-outline icon-tabler-info-circle">
    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
    <path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0" />
    <path d="M12 9h.01" />
    <path d="M11 12h1v4h1" />
  </svg>`;

const techStack = (tech = []) => tech.map((t) => `<span>${t}</span>`).join("");

// The footer's "Reduce motion" switch (or the device setting) sets this class
const motionReduced = () => document.documentElement.classList.contains("reduce-motion");

// Smaller copies of the screenshots, so phones and small screens download and
// decode a fraction of the pixels (the Cubepad original alone is 2851px wide).
// Each image listed here, with its original width, has copies in /images named
// <name>-640.webp, -960, -1280 and -1920 for every size below the original.
// Images that aren't listed are simply used as they are.
const IMAGE_WIDTHS = {
  "/images/buckets.webp": 1920,
  "/images/cubepad2.webp": 2851,
  "/images/neatly.webp": 2000,
  "/images/hammock.webp": 2000,
  "/images/pivot.webp": 2000,
};
const COPY_WIDTHS = [640, 960, 1280, 1920];

function srcset(src) {
  const full = IMAGE_WIDTHS[src];
  if (!full) return "";
  const copies = COPY_WIDTHS.filter((w) => w < full).map((w) => `${src.replace(/\.webp$/, `-${w}.webp`)} ${w}w`);
  if (full <= 1920) copies.push(`${src} ${full}w`); // the original is small enough to be the largest size
  return copies.join(", ");
}

// How wide each kind of image is drawn (the card and modal layouts in
// projects.css), so the browser can pick the right copy
const SIZES = {
  software: "(max-width: 768px) calc(96vw - 3.5rem), (max-width: 900px) calc(88vw - 1.6rem), (max-width: 1024px) calc(52.8vw - 1.4rem), (max-width: 1240px) calc(48vw - 1.4rem), min(calc(57.1vw - 1.7rem), 890px)",
  hardware: "(max-width: 768px) calc(96vw - 3.5rem), (max-width: 1024px) calc(44vw - 2.75rem), min(calc(40vw - 2.75rem), 600px)",
  gallery: "(max-width: 860px) calc(100vw - 3rem), (min-width: 1600px) 860px, 720px",
};

function imageSource(src, sizes) {
  const set = srcset(src);
  return set ? `src="${src}" srcset="${set}" sizes="${sizes}"` : `src="${src}"`;
}

// An optional `data-limit` on the container caps how many cards are shown.
function renderSoftwareProjects(list, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const limit = Number(container.dataset.limit) || list.length;
  const items = list.slice(0, limit);

  container.innerHTML = items.map((p, i) => {
    // the first card on the full projects page is on screen at load; everything else waits
    const lazy = i > 0 || container.dataset.limit ? 'loading="lazy"' : 'fetchpriority="high"';
    const image = `<img ${imageSource(p.image, SIZES.software)} class="project-image" alt="${p.imageAlt}" ${lazy} decoding="async" />`;

    const imageBlock = p.url
      ? `<a href="${p.url}" target="_blank" rel="noopener" aria-label="Check out the ${p.title} Website">${image}</a>`
      : image;

    const linkBlock = p.url
      ? `<a href="${p.url}" target="_blank" rel="noopener" aria-label="Check out the ${p.title} Website" class="visit-button">
           Visit Site
           ${arrowSVG}
         </a>`
      : "";

    return `
      <div class="project-card" style="--i:${i}">
        <div class="project-image-container">${imageBlock}</div>
        <div class="project-info">
          <div class="project-text">
            <span class="project-index" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
            <h3 class="project-title">${p.title}</h3>
            <p>${p.description}</p>
            <div class="tech-stack" translate="no">
              ${techStack(p.tech)}
            </div>
          </div>
          ${linkBlock}
        </div>
      </div>`;
  }).join("");
}


// Shown while there are no hardware projects to list: two plugs that draw
// themselves in, cords first, then the plugs, then the prongs that join them
// (--d is the order; the animation is in projects.css)
const comingSoonCard = `
  <div class="arduino-project-card coming-soon">
    <div class="coming-soon-art" aria-hidden="true">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"
        class="icon icon-tabler icons-tabler-outline icon-tabler-plug-connected">
        <g style="--d:0">
          <path pathLength="1" d="M3 21l2.5 -2.5" />
          <path pathLength="1" d="M21 3l-2.5 2.5" />
        </g>
        <g style="--d:1">
          <path pathLength="1" d="M7 12l5 5l-1.5 1.5a3.536 3.536 0 1 1 -5 -5l1.5 -1.5" />
          <path pathLength="1" d="M17 12l-5 -5l1.5 -1.5a3.536 3.536 0 1 1 5 5l-1.5 1.5" />
        </g>
        <g style="--d:3">
          <path pathLength="1" d="M10 11l-2 2" />
          <path pathLength="1" d="M13 14l-2 2" />
        </g>
      </svg>
    </div>
    <div class="coming-soon-text">
      <h3>Coming soon</h3>
      <p>Hardware projects are on the way. They’ll show up here once they’re ready.</p>
    </div>
  </div>`;

function renderHardwareProjects(data, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const visible = Object.entries(data).filter(([, p]) => !p.hidden);
  if (!visible.length) {
    container.innerHTML = comingSoonCard;
    return;
  }

  container.innerHTML = visible.map(([key, p], i) => `
    <div class="arduino-project-card" style="--i:${i}">
      <div class="project-image-container">
        <img ${imageSource(p.images[0], SIZES.hardware)} class="project-image" alt="${p.title} thumbnail" loading="lazy" decoding="async" />
      </div>
      <div class="project-info">
        <div class="project-text">
          <h3 class="project-title">${p.title}</h3>
          <p>${p.description}</p>
          <div class="tech-stack" translate="no">
            ${techStack(p.tech)}
          </div>
        </div>
        <button type="button" class="details-button" data-project="${key}">
          View Details
          ${infoSVG}
        </button>
      </div>
    </div>`).join("");
}


function initProjectModal(data) {
  const modal = document.getElementById("project-modal");
  if (!modal) return;

  const modalImage = modal.querySelector(".gallery-main-image");
  const modalTitle = modal.querySelector(".modal-title");
  const modalDesc = modal.querySelector(".modal-description");
  const modalTech = modal.querySelector(".modal-tech");
  const prevBtn = modal.querySelector(".gallery-prev");
  const nextBtn = modal.querySelector(".gallery-next");
  const closeBtn = modal.querySelector(".modal-close");
  const modalDots = modal.querySelector(".gallery-dots");

  let currentImages = [];
  let currentIndex = 0;
  let transitionTimeout = null;
  let returnFocus = null;
  const isOpen = () => modal.classList.contains("active");

  const gallery = modal.querySelector(".modal-gallery");
  let loadToken = 0;
  let cardShot = null; // the opened card's screenshot frame (morph target on close)

  // Card screenshot <-> gallery image morph (View Transitions; styles in main.css).
  // `from` carries the shared name in the old state, `to` in the new one.
  // The morph is drawn on a layer above the whole page, so it must never start
  // or end partly under the fixed header (it would show on top of it).
  const header = document.querySelector(".header");
  const headerBottom = () => (header ? header.getBoundingClientRect().bottom : 0);
  let morphId = 0;

  function morph(from, to, update, clipTop = 0) {
    if (!document.startViewTransition || motionReduced() || !from || !to) return update();
    const root = document.documentElement;
    const id = ++morphId;
    root.classList.add("vt-modal");
    // hide the slice of the starting snapshot that sits behind the header
    root.style.setProperty("--shot-clip-top", `${clipTop}%`);
    from.style.viewTransitionName = "project-shot";
    const t = document.startViewTransition(async () => {
      from.style.viewTransitionName = "";
      await update();
      to.style.viewTransitionName = "project-shot";
    });
    t.finished.finally(() => {
      to.style.viewTransitionName = "";
      // a newer morph may have started (fast open/close); leave its state alone
      if (id !== morphId) return;
      root.classList.remove("vt-modal");
      root.style.removeProperty("--shot-clip-top");
    });
  }

  // A gallery image (or a detached one to preload it) at the size the gallery
  // draws it, so preloading fetches the same copy that will be shown
  const setSource = (img, src) => {
    img.sizes = SIZES.gallery;
    img.srcset = srcset(src);
    img.src = src;
    return img;
  };

  // Swap the image only once the new one has loaded, so the old image fades
  // out, the gallery keeps its reserved size, and the new one fades in.
  function showImage(index, instant = false) {
    currentIndex = (index + currentImages.length) % currentImages.length;
    const src = currentImages[currentIndex];
    const token = ++loadToken;

    for (const [i, dot] of [...modalDots.children].entries()) {
      dot.classList.toggle("active", i === currentIndex);
    }

    const swap = () => {
      if (token !== loadToken) return;
      const reveal = () => {
        if (token !== loadToken) return;
        gallery.classList.remove("is-loading");
        modalImage.classList.remove("is-changing");
      };
      setSource(modalImage, src);
      modalImage.alt = `${modalTitle.textContent} - image ${currentIndex + 1}`;
      (modalImage.decode ? modalImage.decode() : Promise.resolve()).then(reveal, reveal);
    };

    clearTimeout(transitionTimeout);
    if (instant) {
      gallery.classList.add("is-loading");
      swap();
    } else {
      modalImage.classList.add("is-changing");
      transitionTimeout = setTimeout(() => {
        if (!setSource(new Image(), src).complete) gallery.classList.add("is-loading");
        swap();
      }, 200);
    }
  }

  function openModal(projectId, opener) {
    const project = data[projectId];
    if (!project) return;
    // return focus to the button that opened it (Safari doesn't focus clicked buttons)
    returnFocus = opener || document.activeElement;

    currentImages = project.images;
    modalTitle.textContent = project.title;
    modalDesc.textContent = project.description;
    modalTech.innerHTML = techStack(project.tech);
    modal.classList.toggle("single", currentImages.length < 2);

    modalDots.innerHTML = currentImages
      .map((_, i) => `<button type="button" class="dot" data-i="${i}" aria-label="Go to image ${i + 1}"></button>`)
      .join("");

    // warm the cache so switching images is instant
    for (const src of currentImages) setSource(new Image(), src);

    modalImage.removeAttribute("srcset");
    modalImage.removeAttribute("src");
    showImage(0, true);
    modal.querySelector(".modal-content").scrollTop = 0;
    modal.classList.add("active");
    document.body.style.overflow = "hidden";

    // move focus into the dialog (returnFocus was saved before opening)
    closeBtn.focus({ preventScroll: true });
    // let the morph wait for the first image so it lands on a real picture
    return modalImage.decode ? modalImage.decode().catch(() => {}) : undefined;
  }

  function closeModal() {
    if (!isOpen()) return;
    modal.classList.remove("active");
    document.body.style.overflow = "";
    returnFocus?.focus({ preventScroll: true });
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".details-button");
    if (!btn) return;
    cardShot = btn.closest(".arduino-project-card")?.querySelector(".project-image-container");
    // the whole rounded gallery frame is the morph target, so corners stay rounded
    let clipTop = 0;
    if (cardShot) {
      const r = cardShot.getBoundingClientRect();
      clipTop = Math.min(100, (Math.max(0, headerBottom() - r.top) / r.height) * 100);
    }
    morph(cardShot, gallery, () => openModal(btn.dataset.project, btn), clipTop);
  });

  // Closing shrinks the image back into its card. First, quietly scroll the page
  // behind the backdrop so the card sits fully below the header.
  function close() {
    if (!isOpen()) return;
    if (cardShot) {
      const gap = cardShot.getBoundingClientRect().top - (headerBottom() + 16);
      if (gap < 0) window.scrollBy({ top: gap, behavior: "instant" });
    }
    morph(gallery, cardShot, closeModal);
  }

  modalDots.addEventListener("click", (e) => {
    const dot = e.target.closest(".dot");
    if (dot) showImage(Number(dot.dataset.i));
  });

  closeBtn.addEventListener("click", close);
  prevBtn.addEventListener("click", () => showImage(currentIndex - 1));
  nextBtn.addEventListener("click", () => showImage(currentIndex + 1));

  modal.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });

  document.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    if (e.key === "Escape") close();
    else if (currentImages.length > 1 && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      showImage(currentIndex + (e.key === "ArrowLeft" ? -1 : 1));
    }
  });
}

// Stacking cards: on desktop each software card sticks under the header and the
// next one slides over it (styles in projects.css). Here we measure how much of
// each card is covered and expose it as --stack (0-1), which shrinks, dims and
// tips it back.
function initProjectStack() {
  const grids = [...document.querySelectorAll(".projects-grid")];
  if (!grids.length) return;

  const stackingOn = matchMedia("(min-width: 901px) and (min-height: 640px)");
  let queued = false;

  function update() {
    queued = false;
    const active = stackingOn.matches && !motionReduced();
    for (const grid of grids) {
      const box = grid.getBoundingClientRect();
      if (active && (box.bottom < 0 || box.top > innerHeight)) continue; // off-screen
      const cards = [...grid.children];
      cards.forEach((card, i) => {
        const next = cards[i + 1];
        let covered = 0;
        if (active && next) {
          const gap = next.getBoundingClientRect().top - card.getBoundingClientRect().top;
          covered = Math.min(Math.max(1 - gap / card.offsetHeight, 0), 1);
        }
        card.style.setProperty("--stack", covered.toFixed(3));
      });
    }
  }

  const schedule = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };

  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  stackingOn.addEventListener("change", schedule);
  document.addEventListener("motionchange", schedule); // the footer switch (app.js)
  update();
}

// Shimmer on a card's image box until its screenshot has loaded (projects.css)
function initImageLoading() {
  for (const img of document.querySelectorAll(".project-image-container .project-image")) {
    if (img.complete) continue;
    const box = img.closest(".project-image-container");
    box.classList.add("is-loading");
    const done = () => box.classList.remove("is-loading");
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", done, { once: true });
  }
}

// ---------- RUN ----------
// Loaded with `defer` after project-data.js, so the DOM and data are both ready.
renderSoftwareProjects(softwareProjects, "projects-grid");
renderHardwareProjects(hardwareProjects, "arduino-projects-grid");
initProjectModal(hardwareProjects);
initProjectStack();
initImageLoading();