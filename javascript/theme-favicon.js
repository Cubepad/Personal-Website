(() => {
  const darkQuery = matchMedia("(prefers-color-scheme: dark)");
  const icons = [16, 32, 96].map((size) => [size, document.getElementById(`favicon${size}`)]);

  function switchFavicons() {
    const base = darkQuery.matches ? "/logo/favicon/favicon-" : "/logo/favicon/light/favicon-light-";
    for (const [size, link] of icons) if (link) link.href = `${base}${size}.png`;
  }

  switchFavicons();
  darkQuery.addEventListener("change", switchFavicons);
})();
