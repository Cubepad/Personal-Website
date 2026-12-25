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

// Shown while there are no hardware projects: two plugs that draw themselves in,
// cords first, then the plugs, then the prongs that join them (--d is the order;
// the animation is in cartridges.css)
const comingSoon = `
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
  <p>Hardware projects are on the way. They’ll show up here once they’re ready.</p>`;
