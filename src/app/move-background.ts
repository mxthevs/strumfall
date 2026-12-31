import { openMenuBackground } from "../rendering/menu-background";

const START = 20; // Seconds. A moment that also looks good while it stands still

/** Lets the background of the menus flow, except with reduced motion and while nobody can see it (SPEC-008, F-3). */
export function moveBackground(canvas: HTMLCanvasElement) {
  const draw = openMenuBackground(canvas);
  if (!draw) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // The browser asks for no frames while the page is hidden
  const step = (now: number) => {
    if (reduced.matches) {
      draw(START);
      return;
    }
    draw(START + now / 1000);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  reduced.addEventListener("change", () => {
    if (!reduced.matches) requestAnimationFrame(step);
  });
}
