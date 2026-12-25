// The Buckets mini game from the 3D console page, on its own canvas.
import { createScreen } from "../console/screen.js";

export function startGame({ project, reduced, say, light }) {
  let playing = false;
  const screen = createScreen({
    projects: [project],
    reduced,
    keys: false,
    on: { status: say, view: (v) => playing && v === "home" && screen.press("a"), leave() {}, select() {}, score() {} },
  });
  const { canvas } = screen;
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.setAttribute("aria-label", "Buckets game. Hold Space to aim, let go to shoot.");
  screen.setLight(light);
  screen.update(2); // skip the start-up logo and the menu
  screen.press("a");
  screen.release("a");
  screen.update(1); // no transition from the menu it skipped
  playing = true;

  const hold = (down) => screen[down ? "press" : "release"]("a");
  canvas.addEventListener("pointerdown", (e) => (canvas.setPointerCapture(e.pointerId), hold(true)));
  for (const type of ["pointerup", "pointercancel", "blur"]) canvas.addEventListener(type, () => hold(false));
  const isKey = (e) => e.key === " " || e.key === "Enter";
  canvas.addEventListener("keydown", (e) => isKey(e) && (e.preventDefault(), e.repeat || hold(true)));
  canvas.addEventListener("keyup", (e) => isKey(e) && hold(false));

  let last = performance.now(), frame = requestAnimationFrame(function tick(now) {
    screen.update(Math.min((now - last) / 1000, 0.05));
    last = now;
    frame = requestAnimationFrame(tick);
  });
  return { canvas, stop: () => cancelAnimationFrame(frame) };
}
