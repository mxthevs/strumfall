import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";

const WHEEL_STEP = 40; // Pixels. Touchpads send many small steps

/** Turns the wheel over this element into steps of 1 or -1, instead of scrolling. */
export function useWheel(element: RefObject<HTMLElement | null>, onStep: (by: number) => void) {
  const latest = useRef(onStep);
  latest.current = onStep;
  useEffect(() => {
    const { current } = element;
    let rolled = 0;
    const roll = (event: WheelEvent) => {
      if (event.ctrlKey) return; // The browser enlarges the page
      event.preventDefault();
      rolled += event.deltaY;
      if (Math.abs(rolled) < WHEEL_STEP) return;
      latest.current(Math.sign(rolled));
      rolled = 0;
    };
    current?.addEventListener("wheel", roll, { passive: false });
    return () => current?.removeEventListener("wheel", roll);
  }, []);
}
