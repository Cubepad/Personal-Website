/**
 * dOS — the tiny "operating system" running on the hero dev board.
 * Everything on the OLED is plain HTML rendered into #os-screen.
 */
(() => {
  const board = document.getElementById("devboard");
  if (!board) return;

  const pcb = board.querySelector(".pcb");
  const screen = board.querySelector("#os-screen");
  const ledEls = [...board.querySelectorAll(".led.user")];
  const statLed = board.querySelector(".led.stat");
  const keyButtons = Object.fromEntries(
    [...board.querySelectorAll(".tact[data-key]")].map((b) => [b.dataset.key, b])
  );

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (reduceMotion && statLed) statLed.classList.add("on-static");

  const MENU = [
    { id: "sensors", label: "Sensors" },
    { id: "gpio", label: "GPIO / LEDs" },
    { id: "scope", label: "Scope" },
    { id: "term", label: "Terminal" },
    { id: "about", label: "About" },
  ];

  const GPIO_ITEMS = ["L0", "L1", "L2", "L3", "CHASE", "ALL OFF"];
  const WAVES = ["SIN", "SQR", "TRI", "SAW"];
  const SUGGESTIONS = ["help", "whoami", "projects", "skills", "uname -a", "led all", "contact", "clear"];

  // keyboard → board button
  const KEY_MAP = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "back",
    ArrowRight: "ok",
    Enter: "ok",
    " ": "ok",
    Escape: "back",
    Backspace: "back",
  };

  // static oscilloscope grid, built once
  const SCOPE_GRID = [
    ...[50, 100, 150, 200, 250].map((x) => `<line class="grid" x1="${x}" y1="0" x2="${x}" y2="120" />`),
    ...[30, 60, 90].map((y) => `<line class="grid" x1="0" y1="${y}" x2="300" y2="${y}" />`),
  ].join("");

  const BOOT_LINES = [
    "dOS boot v2.4.1",
    "cpu   DO32-S3 240MHz",
    "flash 8MB  psram 2MB",
    "i2c   oled@0x3C   ok",
    "gpio  4x led      ok",
    "adc   sensors     ok",
    "usb   cdc serial  ok",
  ];

  const state = {
    screen: "boot",
    menu: 0,
    gpio: 0,
    leds: [false, false, false, false],
    wave: 0,
    freq: 2,
    term: [],
    buf: "",
    sug: 0,
    history: [],
    histPos: -1,
    bootedAt: Date.now(),
  };

  const sensors = { temp: 23.4, vbus: 5.02, v33: 3.29, light: 612, cpu: 12 };

  let bootTimers = [];
  let chaseTimer = null;
  let scopeFrame = null;
  let visible = true;

  /* ---------- helpers ---------- */
  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function uptime() {
    const s = Math.floor((Date.now() - state.bootedAt) / 1000);
    return `${String(Math.floor(s / 60) % 100).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  const bar = (title) =>
    `<div class="os-bar"><span>dOS · ${title}</span><span class="os-up">${uptime()}</span></div>`;

  const hint = (text) => `<div class="os-hint">${text}</div>`;

  const meter = (pct) => `<span class="os-meter"><i style="--p:${clamp(pct, 0, 100).toFixed(0)}%"></i></span>`;

  /* ---------- LEDs ---------- */
  function setLed(i, on) {
    state.leds[i] = on;
    ledEls[i].classList.toggle("on", on);
    ledEls[i].setAttribute("aria-pressed", String(on));
  }

  function stopChase() {
    clearInterval(chaseTimer);
    chaseTimer = null;
  }

  function startChase() {
    stopChase();
    let step = 0;
    chaseTimer = setInterval(() => {
      const pos = step % 6; // 0 1 2 3 2 1 (ping-pong)
      const lit = pos < 4 ? pos : 6 - pos;
      state.leds.forEach((_, i) => setLed(i, i === lit));
      step++;
    }, 130);
  }

  function toggleLed(i) {
    stopChase();
    setLed(i, !state.leds[i]);
  }

  /* ---------- screens ---------- */
  const screens = {
    boot() {
      return "";
    },

    menu() {
      const rows = MENU.map(
        (m, i) =>
          `<div class="os-row${i === state.menu ? " sel" : ""}" data-i="${i}"><span>${i === state.menu ? "&gt; " : "  "}${m.label}</span></div>`
      ).join("");
      return bar("MAIN") + rows + hint("▲▼ select · ● open");
    },

    sensors() {
      const s = sensors;
      return (
        bar("SENSORS") +
        `<div class="os-row"><span>TEMP</span><span>${s.temp.toFixed(1)}°C${meter(((s.temp - 18) / 12) * 100)}</span></div>` +
        `<div class="os-row"><span>VBUS</span><span>${s.vbus.toFixed(2)} V</span></div>` +
        `<div class="os-row"><span>3V3</span><span>${s.v33.toFixed(2)} V</span></div>` +
        `<div class="os-row"><span>LIGHT</span><span>${Math.round(s.light)} lx${meter((s.light / 1000) * 100)}</span></div>` +
        `<div class="os-row"><span>CPU</span><span>${Math.round(s.cpu)} %${meter(s.cpu)}</span></div>` +
        hint("live · ◀ back")
      );
    },

    gpio() {
      const rows = GPIO_ITEMS.map((label, i) => {
        let value = "";
        if (i < 4) value = state.leds[i] ? "[ ON]" : "[OFF]";
        if (label === "CHASE") value = chaseTimer ? "[RUN]" : "[---]";
        const sel = i === state.gpio;
        return `<div class="os-row${sel ? " sel" : ""}" data-i="${i}"><span>${sel ? "&gt; " : "  "}${label}</span><span>${value}</span></div>`;
      }).join("");
      return bar("GPIO") + rows + hint("● toggle · ◀ back");
    },

    scope() {
      return (
        bar("SCOPE") +
        `<svg class="os-scope" viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true">${SCOPE_GRID}<polyline class="wave" points="" /></svg>` +
        `<div class="os-row"><span>CH1 ${WAVES[state.wave]} ${state.freq}Hz</span><span>1V/div</span></div>` +
        hint("▲▼ freq · ● wave · ◀ back")
      );
    },

    term() {
      const lines = state.term
        .slice(-14)
        .map((l) => `<div class="${l.cls}">${esc(l.text)}</div>`)
        .join("");
      const input = state.buf
        ? esc(state.buf)
        : `<span class="os-dim">${esc(SUGGESTIONS[state.sug])}</span>`;
      return (
        bar("TERM") +
        `<div class="os-term">${lines}<div>&gt; ${input}<span class="os-cursor"></span></div></div>` +
        hint(finePointer ? "type, or ▲▼ cmds · ● run" : "▲▼ cmds · ● run · ◀ exit")
      );
    },

    about() {
      return (
        bar("ABOUT") +
        `<div class="os-center">
          <div>DAVID OLANIYAN</div>
          <div class="os-dim">electronics · embedded · software</div>
          <div>build. flash. repeat.</div>
        </div>` +
        hint("● contact · ◀ back")
      );
    },
  };

  function render() {
    if (state.screen === "boot") return;
    screen.innerHTML = screens[state.screen]();
    if (state.screen === "scope") startScope();
  }

  function go(name) {
    stopScope();
    state.screen = name;
    if (name === "term" && state.term.length === 0) {
      pushTerm("ok", "dsh 1.0 on dOS");
      pushTerm("out", "type 'help' for commands");
    }
    render();
  }

  /* ---------- boot ---------- */
  function boot() {
    bootTimers.forEach(clearTimeout);
    bootTimers = [];
    stopScope();
    stopChase();
    state.leds.forEach((_, i) => setLed(i, false));
    state.screen = "boot";
    state.bootedAt = Date.now();
    screen.innerHTML = "";
    screen.classList.add("off");

    const at = (ms, fn) => bootTimers.push(setTimeout(fn, ms));
    at(220, () => screen.classList.remove("off"));

    BOOT_LINES.forEach((line, i) => {
      at(320 + i * 170, () => {
        screen.insertAdjacentHTML("beforeend", `<div class="os-row"><span>${line}</span></div>`);
        // blink the LEDs once during the GPIO self-test
        if (line.startsWith("gpio")) {
          state.leds.forEach((_, j) => setLed(j, true));
          at(160, () => state.leds.forEach((_, j) => setLed(j, false)));
        }
      });
    });

    const splashAt = 320 + BOOT_LINES.length * 170 + 350;
    at(splashAt, () => {
      screen.innerHTML = `<div class="os-center">
          <div class="os-logo">dOS</div>
          <div class="os-dim">david olaniyan</div>
          <div class="os-progress"><i></i></div>
        </div>`;
    });
    [25, 55, 80, 100].forEach((p, i) =>
      at(splashAt + 120 + i * 170, () => {
        const fill = screen.querySelector(".os-progress i");
        if (fill) fill.style.setProperty("--p", `${p}%`);
      })
    );
    at(splashAt + 120 + 4 * 170 + 250, () => {
      state.menu = 0;
      go("menu");
    });
  }

  function skipBoot() {
    bootTimers.forEach(clearTimeout);
    bootTimers = [];
    screen.classList.remove("off");
    state.leds.forEach((_, i) => setLed(i, false));
    go("menu");
  }

  /* ---------- scope ---------- */
  function waveAt(t) {
    const p = t - Math.floor(t);
    switch (WAVES[state.wave]) {
      case "SQR":
        return p < 0.5 ? 1 : -1;
      case "TRI":
        return 1 - 4 * Math.abs(p - 0.5);
      case "SAW":
        return 2 * p - 1;
      default:
        return Math.sin(t * Math.PI * 2);
    }
  }

  function drawScope(line, time) {
    const phase = reduceMotion ? 0 : (time / 1000) * 0.6;
    const pts = [];
    for (let x = 0; x <= 300; x += 2) {
      const t = (x / 300) * state.freq - phase;
      pts.push(`${x},${(60 - waveAt(t) * 42).toFixed(1)}`);
    }
    line.setAttribute("points", pts.join(" "));
  }

  function startScope() {
    stopScope();
    const line = screen.querySelector(".wave");
    if (!line) return;
    const loop = (time) => {
      // stop if the scope screen was re-rendered or left
      if (!line.isConnected) return;
      drawScope(line, time);
      if (!reduceMotion && visible && state.screen === "scope") scopeFrame = requestAnimationFrame(loop);
    };
    scopeFrame = requestAnimationFrame(loop);
  }

  function stopScope() {
    if (scopeFrame) cancelAnimationFrame(scopeFrame);
    scopeFrame = null;
  }

  /* ---------- terminal ---------- */
  function pushTerm(cls, text) {
    state.term.push({ cls, text });
    if (state.term.length > 40) state.term.splice(0, state.term.length - 40);
  }

  function projectList() {
    const out = [];
    if (typeof hardwareProjects !== "undefined") {
      Object.values(hardwareProjects).forEach((p) => out.push(`[hw] ${p.title}`));
    }
    if (typeof softwareProjects !== "undefined") {
      softwareProjects.forEach((p) => out.push(`[sw] ${p.title}`));
    }
    return out.length ? out : ["see #projects"];
  }

  function runCommand(raw) {
    const cmd = raw.trim();
    pushTerm("ok", `> ${cmd}`);
    if (!cmd) return;
    state.history.push(cmd);
    state.histPos = -1;

    const [name, ...args] = cmd.toLowerCase().split(/\s+/);
    const print = (...lines) => lines.forEach((l) => pushTerm("out", l));

    switch (name) {
      case "help":
        print("whoami projects skills", "uname led clear", "contact reboot exit");
        break;
      case "whoami":
        print("david olaniyan", "hardware + embedded + web");
        break;
      case "projects":
        print(...projectList());
        break;
      case "skills":
        print("hw: ESP32-S3, C++", "sw: Python, TS, React", "ui: HTML, CSS, Figma");
        break;
      case "uname":
        print(args[0] === "-a" ? "dOS 2.4.1 DO32-S3 xtensa-lx7" : "dOS");
        break;
      case "led": {
        const target = args[0] ?? "all";
        const mode = args[1];
        const ids = target === "all" ? [0, 1, 2, 3] : [Number(target)];
        if (ids.some((i) => !(i >= 0 && i <= 3))) {
          print("usage: led <0-3|all> [on|off]");
          break;
        }
        stopChase();
        ids.forEach((i) => setLed(i, mode === "on" ? true : mode === "off" ? false : !state.leds[i]));
        print(ids.map((i) => `L${i}=${state.leds[i] ? "1" : "0"}`).join(" "));
        break;
      }
      case "clear":
        state.term = [];
        break;
      case "contact":
        print("opening contact...");
        document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
        break;
      case "reboot":
        boot();
        return;
      case "exit":
        go("menu");
        return;
      case "sudo":
        print("nice try.");
        break;
      default:
        print(`dsh: ${name}: not found`);
    }
  }

  /* ---------- input ---------- */
  function press(key) {
    const btn = keyButtons[key];
    if (btn) {
      btn.classList.add("pressed");
      setTimeout(() => btn.classList.remove("pressed"), 120);
    }
    handle(key);
  }

  function handle(key) {
    if (key === "reset") return boot();
    if (state.screen === "boot") return skipBoot();

    const dir = key === "up" ? -1 : key === "down" ? 1 : 0;

    switch (state.screen) {
      case "menu":
        if (dir) state.menu = (state.menu + dir + MENU.length) % MENU.length;
        if (key === "ok") return go(MENU[state.menu].id);
        break;

      case "gpio":
        if (key === "back") return go("menu");
        if (dir) state.gpio = (state.gpio + dir + GPIO_ITEMS.length) % GPIO_ITEMS.length;
        if (key === "ok") activateGpio(state.gpio);
        break;

      case "scope":
        if (key === "back") return go("menu");
        if (dir) state.freq = clamp(state.freq - dir, 1, 8);
        if (key === "ok") state.wave = (state.wave + 1) % WAVES.length;
        break;

      case "term":
        if (key === "back") return go("menu");
        if (dir) {
          state.buf = "";
          state.sug = (state.sug + dir + SUGGESTIONS.length) % SUGGESTIONS.length;
        }
        if (key === "ok") {
          runCommand(state.buf || SUGGESTIONS[state.sug]);
          state.buf = "";
          if (state.screen !== "term") return;
        }
        break;

      case "about":
        if (key === "back") return go("menu");
        if (key === "ok") document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
        break;

      default:
        if (key === "back") return go("menu");
    }
    render();
  }

  function activateGpio(i) {
    if (i < 4) toggleLed(i);
    else if (GPIO_ITEMS[i] === "CHASE") chaseTimer ? stopChase() : startChase();
    else {
      stopChase();
      state.leds.forEach((_, j) => setLed(j, false));
    }
  }

  // physical buttons
  Object.entries(keyButtons).forEach(([key, btn]) =>
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      handle(key);
    })
  );

  // tap an LED to toggle it
  ledEls.forEach((el, i) =>
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleLed(i);
      if (state.screen === "gpio") render();
    })
  );

  // tap rows on the screen directly
  screen.addEventListener("click", (e) => {
    if (state.screen === "boot") return skipBoot();
    const row = e.target.closest("[data-i]");
    if (state.screen === "term") pcb.focus({ preventScroll: true });
    if (!row) return;
    const i = Number(row.dataset.i);
    if (state.screen === "menu") {
      state.menu = i;
      go(MENU[i].id);
    } else if (state.screen === "gpio") {
      state.gpio = i;
      activateGpio(i);
      render();
    }
  });

  // keyboard, while the board is focused
  pcb.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // let Enter/Space on a focused board button act as a normal click
    if (e.target !== pcb && (e.key === "Enter" || e.key === " ")) return;

    if (state.screen === "term") {
      if (e.key.length === 1) {
        if (state.buf.length < 26) state.buf += e.key;
        e.preventDefault();
        return render();
      }
      if (e.key === "Backspace") {
        state.buf = state.buf.slice(0, -1);
        e.preventDefault();
        return render();
      }
      if ((e.key === "ArrowUp" || e.key === "ArrowDown") && state.history.length) {
        const h = state.history;
        state.histPos =
          e.key === "ArrowUp"
            ? state.histPos < 0 ? h.length - 1 : Math.max(0, state.histPos - 1)
            : state.histPos < 0 ? -1 : state.histPos + 1;
        if (state.histPos >= h.length) state.histPos = -1;
        state.buf = state.histPos < 0 ? "" : h[state.histPos];
        e.preventDefault();
        return render();
      }
    }

    const key = KEY_MAP[e.key];
    if (!key) return;
    if (state.screen === "term" && e.key === "ArrowLeft") return; // keep left arrow harmless while typing
    e.preventDefault();
    press(key);
  });

  /* ---------- live data + clock ---------- */
  setInterval(() => {
    // nothing to show while the board is off-screen or the tab is hidden
    if (!visible || document.hidden) return;
    sensors.temp = clamp(sensors.temp + (Math.random() - 0.5) * 0.2, 22.5, 25.5);
    sensors.vbus = clamp(sensors.vbus + (Math.random() - 0.5) * 0.02, 4.96, 5.08);
    sensors.v33 = clamp(sensors.v33 + (Math.random() - 0.5) * 0.01, 3.27, 3.31);
    sensors.light = clamp(sensors.light + (Math.random() - 0.5) * 60, 300, 900);
    const lit = state.leds.filter(Boolean).length;
    sensors.cpu = clamp(8 + lit * 4 + (state.screen === "scope" ? 25 : 0) + Math.random() * 8, 0, 100);

    if (state.screen === "sensors") render();
    else {
      const up = screen.querySelector(".os-up");
      if (up) up.textContent = uptime();
    }
  }, 700);

  // pause the scope animation when the board is scrolled away
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && state.screen === "scope") startScope();
    }).observe(board);
  }

  boot();
})();
