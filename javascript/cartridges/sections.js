// What the console does in each section after the hero. Its controls always mean the
// same thing: the pad chooses, A goes, B goes back.
//
// Everything here is an extra on top of the page: the same text, buttons and links are
// in the sections themselves, so nothing depends on seeing or reaching the console.
export const icon = (...paths) =>
  new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg" class="drawn" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${paths.map((d) => `<path pathLength="1" d="${d}"/>`).join("")}</svg>`,
    "image/svg+xml"
  ).documentElement;

/* ---------- About: a picture for each part of the text ----------
   [the word it starts at, caption, drawing]. A word that's no longer in the text is skipped. */
const SCENES = [
  ["", "Hi!", ["M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-6l-5 4v-4h-1a2 2 0 0 1 -2 -2z", "M9 9v.5", "M15 9v.5", "M9 12.5a4 4 0 0 0 6 0"]],
  ["Canada", "Canada", ["M9 11a3 3 0 1 0 6 0a3 3 0 0 0 -6 0", "M17.657 16.657l-4.243 4.243a2 2 0 0 1 -2.827 0l-4.244 -4.243a8 8 0 1 1 11.314 0z"]],
  ["browser", "Web apps", ["M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2z", "M4 8.500h16", "M10 12l-2 2l2 2", "M14 12l2 2l-2 2"]],
  ["devices", "Devices", ["M2 8a2 2 0 0 1 2 -2h16a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2z", "M6 12h4", "M8 10v4", "M15 11v.01", "M18 13v.01"]],
  ["solder", "Soldering", ["M12 12c2 -2.960 0 -7 -1 -8c0 3.038 -1.773 4.741 -3 6c-1.226 1.260 -2 3.240 -2 5a6 6 0 1 0 12 0c0 -1.532 -1.056 -3.940 -2 -5c-1.786 3 -2.791 3 -4 2z"]],
  ["bridge", "Both together", ["M3 21l2.500 -2.500", "M21 3l-2.500 2.500", "M7 12l5 5l-1.500 1.500a3.536 3.536 0 1 1 -5 -5l1.500 -1.500", "M17 12l-5 -5l1.500 -1.500a3.536 3.536 0 1 1 5 5l-1.500 1.500"]],
];

function about({ show, make }) {
  const words = [...document.querySelectorAll(".about-statement .word")];
  const starts = SCENES.map(([word]) => (word ? words.findIndex((w) => w.textContent.includes(word)) : 0));
  let here = false, scene = -1;
  const draw = (i) => {
    scene = i;
    show(icon(...SCENES[i][2]), make("span", { textContent: SCENES[i][1] }));
  };
  // app.js lights the words up as they scroll by; the screen keeps up with them
  const look = () => {
    if (!here) return;
    const lit = document.querySelectorAll(".about-statement .word.lit").length;
    let i = 0;
    starts.forEach((s, n) => s >= 0 && lit > s && (i = n));
    if (i !== scene) draw(i);
  };
  const statement = document.querySelector(".about-statement");
  if (statement) new MutationObserver(look).observe(statement, { subtree: true, attributes: true, attributeFilter: ["class"] });
  return {
    enter: () => ((here = true), (scene = -1), look()),
    leave: () => (here = false),
    // flicks through the pictures
    choose: (step) => draw((Math.max(scene, 0) + step + SCENES.length) % SCENES.length),
    go: () => draw((Math.max(scene, 0) + 1) % SCENES.length),
    back: () => draw(0),
  };
}

/* ---------- Skills: press one to see where it was used ----------
   Worked out from each project's `tech` list, so it never needs updating by hand. */
const SITE = ["HTML", "CSS", "JavaScript"]; // what this website is made with
const plain = (name) => name.toLowerCase().replace(/\.js$/, "");

function skills({ show, make, carts, copy, mover, open, say, glimmer }) {
  const keys = [...document.querySelectorAll(".skill-key")];
  const note = document.getElementById("skill-note");
  const hint = note.textContent;
  let chosen = -1, here = false, lighting = 0;

  const usedIn = (skill) => carts.filter((c) => !c.project.soon && c.project.tech?.some((t) => plain(t) === plain(skill)));
  const picture = (key) => key.querySelector("svg")?.cloneNode(true);

  function draw(i) {
    if (!here) return;
    if (i < 0) return show(icon("M8 13v-8.500a1.500 1.500 0 0 1 3 0v7.500", "M11 11.500v-2a1.500 1.500 0 1 1 3 0v2.500", "M14 10.500a1.500 1.500 0 0 1 3 0v1.500", "M17 11.500a1.500 1.500 0 0 1 3 0v4.500a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.700l-.196 -.300c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.500 1.500 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.280 .280l1.470 1.470"), make("span", { textContent: "Pick a skill" }));
    const key = keys[i], name = key.textContent.trim(), used = usedIn(name);
    const top = picture(key) || make("strong", { textContent: name });
    show(...(top.tagName === "STRONG" ? [top] : [top, make("span", { textContent: name })]));
  }

  /* The cartridges it was used in come out from behind the console and stand under it. On
     narrow windows the console may be out of sight, so they stand under the skills instead.
     The sentence above the skills has the same links, for keyboards and screen readers. */
  const row = make("ul", { className: "used", ariaHidden: "true" });
  const narrow = matchMedia("(max-width: 699px)");
  const standing = (cart) => [...row.children].find((li) => li.cart === cart)?.firstElementChild;
  const go = (cart, from) => open(cart, from, row.classList.contains("open") && standing(cart));
  function line() {
    const used = chosen < 0 ? [] : usedIn(keys[chosen].textContent.trim());
    if (narrow.matches) chosen >= 0 && keys[chosen].closest(".skill-group").append(row);
    else if (row.parentElement !== mover) mover.prepend(row);
    const open = used.length > 0 && (here || narrow.matches);
    if (!open) return row.classList.remove("open");
    if (!row.classList.contains("open")) row.replaceChildren();
    // those that were there already make room for the new ones
    const were = new Map([...row.children].map((li) => [li, li.offsetLeft]));
    for (const li of [...were.keys()]) if (!used.includes(li.cart)) li.remove();
    let fresh = 0;
    used.forEach((cart, i) => {
      if (row.children[i]?.cart === cart) return;
      const el = copy(cart);
      Object.assign(el, { tabIndex: -1, title: cart.project.title });
      el.addEventListener("click", () => go(cart, keys[chosen]));
      const li = Object.assign(make("li", {}, el), { cart });
      li.style.setProperty("--n", fresh++);
      row.insertBefore(li, row.children[i] ?? null);
    });
    row.style.setProperty("--of", used.length);
    row.classList.add("open");
    if (document.documentElement.classList.contains("reduce-motion")) return;
    for (const [li, x] of were) {
      if (li.isConnected && x !== li.offsetLeft) li.animate({ translate: [`${x - li.offsetLeft}px 0`, "0 0"] }, { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
    }
  }
  narrow.addEventListener("change", line);

  function choose(i) {
    chosen = i;
    keys.forEach((k, n) => (k.setAttribute("aria-pressed", n === i), k.classList.toggle("on", n === i)));
    const name = keys[i].textContent.trim(), used = usedIn(name);
    if (SITE.includes(name)) note.replaceChildren(`${name} is what this website is made with.`);
    else if (used.length) {
      const links = used.map((c) => {
        const b = make("button", { type: "button", textContent: c.project.title });
        b.addEventListener("click", () => go(c, b));
        return b;
      });
      note.replaceChildren(`${name} is in `, ...links.flatMap((b, n) => (n ? [n === links.length - 1 ? " and " : ", ", b] : [b])), ".");
    } else note.replaceChildren(keys[i].closest(".hardware") && carts.some((c) => c.project.soon) ? "Hardware projects are on the way." : hint);
    // the light gets to the screen first
    clearTimeout(lighting);
    if (here && glimmer()) lighting = setTimeout(() => chosen === i && draw(i), 150);
    else draw(i);
    line();
    if (!used.length && !SITE.includes(name)) say(name);
  }

  function clear() {
    chosen = -1;
    keys.forEach((k) => (k.setAttribute("aria-pressed", false), k.classList.remove("on")));
    note.replaceChildren(hint);
    draw(-1);
    line();
  }

  keys.forEach((key, i) => {
    // pressing the lit one again lets it go
    key.addEventListener("click", () => {
      const { top } = key.getBoundingClientRect();
      i === chosen ? clear() : choose(i);
      // cartridges that left or came above it mustn't move it from under the finger
      const by = key.getBoundingClientRect().top - top;
      if (narrow.matches && Math.abs(by) > 1) scrollBy({ top: by, behavior: "instant" });
    });
    key.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && draw(i));
    key.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && draw(chosen));
  });
  return {
    enter: () => ((here = true), glimmer(true), draw(chosen), line()),
    leave: () => ((here = false), line()),
    choose: (step) => choose((chosen < 0 ? (step > 0 ? 0 : keys.length - 1) : chosen + step + keys.length) % keys.length),
    go() {
      if (chosen < 0) return choose(0);
      const [first] = usedIn(keys[chosen].textContent.trim());
      if (first) go(first, keys[chosen]);
    },
    back: clear,
  };
}

/* ---------- Contact: the console works the footer's own buttons ---------- */
function contact({ show, make, say }) {
  const ways = [...document.querySelectorAll(".contact-row")].map((a) => [a.querySelector(".contact-label").textContent, a]);
  let chosen = 0, here = false;
  // the lit key is one piece that glides from row to row (cartridges.css)
  const menu = document.querySelector(".contact-menu");
  const light = () => {
    const el = ways[chosen][1], to = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
    for (const side in to) menu.style.setProperty(`--${side}`, `${to[side]}px`);
  };
  const sized = new ResizeObserver(() => {
    menu.classList.remove("ready"); // no gliding while the window changes size
    light();
    requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add("ready")));
  });
  [menu, ...ways.map(([, el]) => el)].forEach((el) => sized.observe(el));
  const draw = () => {
    if (!here) return;
    const [name, el] = ways[chosen];
    const done = el.classList.contains("copied");
    const picture = done ? icon("M5 12l5 5l10 -10") : el.querySelector("svg").cloneNode(true);
    picture.removeAttribute("class");
    show(picture, make("span", { textContent: done ? "Copied!" : name }), make("div", { className: "dots" }, ...ways.map((_, i) => make("i", { className: i === chosen ? "on" : "" }))));
  };
  const pick = (i) => {
    if (i === chosen) return;
    chosen = i;
    ways.forEach(([, el], n) => el.classList.toggle("picked", n === i));
    light();
    draw();
  };
  ways.forEach(([, el], i) => {
    el.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && pick(i));
    el.addEventListener("focus", () => pick(i));
    let was = false; // app.js marks a button while it says "Copied"
    new MutationObserver(() => {
      const is = el.classList.contains("copied");
      if (is !== was) (was = is), pick(i), draw();
    }).observe(el, { attributes: true, attributeFilter: ["class"] });
  });
  return {
    enter: () => ((here = true), draw()),
    leave: () => (here = false),
    choose(step) {
      pick((chosen + step + ways.length) % ways.length);
      say(ways[chosen][0]);
    },
    go: () => ways[chosen][1].click(),
    back: () => pick(0),
  };
}

export const createSections = (tools) => ({ about: about(tools), skills: skills(tools), contact: contact(tools) });
