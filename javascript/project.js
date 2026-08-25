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

function renderSoftwareProjects(list, containerId, limit) {
  const container = document.getElementById(containerId);
  if (!container) return; 

  const items = limit ? list.slice(0, limit) : list;

  container.innerHTML = items.map(p => {
    const image = `<img src="${p.image}" class="project-image" alt="${p.imageAlt}" />`;

    const imageBlock = p.url
      ? `<a href="${p.url}" target="_blank" aria-label="Check out the ${p.title} Website">${image}</a>`
      : image;

    const linkBlock = p.url
      ? `<a href="${p.url}" target="_blank" aria-label="Check out the ${p.title} Website" class="visit-button">
           Visit Site
           ${arrowSVG}
         </a>`
      : "";

    return `
      <div class="project-card">
        <div class="project-image-container">${imageBlock}</div>
        <div class="project-info">
          <div class="project-text">
            <h3 class="project-title">${p.title}</h3>
            <p>${p.description}</p>
            <div class="tech-stack">
              ${p.tech.map(t => `<span>${t}</span>`).join("")}
            </div>
          </div>
          ${linkBlock}
        </div>
      </div>`;
  }).join("");
}


function renderHardwareProjects(data, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = Object.entries(data).map(([key, p]) => `
    <div class="arduino-project-card">
      <div class="project-image-container">
        <img src="${p.images[0]}" class="project-image" alt="${p.title} thumbnail" />
      </div>
      <div class="project-info">
        <div class="project-text">
          <h3 class="project-title">${p.title}</h3>
          <p>${p.description}</p>
          <div class="tech-stack">
            ${(p.tech || []).map(t => `<span>${t}</span>`).join("")}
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
  const prevBtn = modal.querySelector(".gallery-prev");
  const nextBtn = modal.querySelector(".gallery-next");
  const closeBtn = modal.querySelector(".modal-close");
  const modalDots = modal.querySelector(".gallery-dots");

  let currentImages = [];
  let currentIndex = 0;
  let transitionTimeout = null;

  function showImage(index) {
    currentIndex = (index + currentImages.length) % currentImages.length;

    modalImage.classList.add("is-changing");
    clearTimeout(transitionTimeout);
    transitionTimeout = setTimeout(() => {
      modalImage.src = currentImages[currentIndex];
      modalImage.alt = `${modalTitle.textContent} - image ${currentIndex + 1}`;
      modalImage.classList.remove("is-changing");
    }, 200);

    modalDots.querySelectorAll(".dot").forEach((dot, i) => {
      dot.classList.toggle("active", i === currentIndex);
    });
  }

  function openModal(projectId) {
    const project = data[projectId];
    if (!project) return;

    currentImages = project.images;
    modalTitle.textContent = project.title;
    modalDesc.textContent = project.description;

    modalDots.innerHTML = "";
    currentImages.forEach((_, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "dot";
      dot.setAttribute("aria-label", `Go to image ${i + 1}`);
      dot.addEventListener("click", () => showImage(i));
      modalDots.appendChild(dot);
    });

    showImage(0);
    modal.classList.remove("hidden");
    void modal.offsetWidth;
    modal.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    modal.classList.remove("active");
    document.body.style.overflow = "";
    modal.addEventListener("transitionend", () => modal.classList.add("hidden"), { once: true });
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".details-button");
    if (btn) openModal(btn.dataset.project);
  });

  closeBtn.addEventListener("click", closeModal);
  prevBtn.addEventListener("click", () => showImage(currentIndex - 1));
  nextBtn.addEventListener("click", () => showImage(currentIndex + 1));

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) closeModal();
  });
}

// ---------- RUN ----------
document.addEventListener("DOMContentLoaded", () => {
  renderSoftwareProjects(softwareProjects, "projects-grid");
  renderHardwareProjects(hardwareProjects, "arduino-projects-grid");
  initProjectModal(hardwareProjects);
});