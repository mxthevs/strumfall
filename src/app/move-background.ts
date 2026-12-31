import { openMenuBackground } from "../rendering/menu-background";

const START = 20; // Seconds. A moment that also looks good while it stands still

/** Lets the background of the menus flow, except with reduced motion and while nobody can see it (SPEC-008, F-3). */
export function moveBackground(canvas: HTMLCanvasElement) {
  const draw = openMenuBackground(canvas);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let request = 0;
  // The browser asks for no frames while the page is hidden
  const step = (now: number) => {
    draw?.(START + (reduced.matches ? 0 : now / 1000));
    if (!reduced.matches) request = requestAnimationFrame(step);
  };
  const move = () => {
    cancelAnimationFrame(request);
    if (draw && !canvas.hidden) request = requestAnimationFrame(step);
  };
  move();
  reduced.addEventListener("change", move);
  return {
    /** A song needs the graphics chip for itself. */
    show(isShown: boolean) {
      if (canvas.hidden !== isShown) return;
      canvas.hidden = !isShown;
      move();
    },
  };
}
