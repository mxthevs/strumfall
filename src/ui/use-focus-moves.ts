import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";
import { type MenuAction, useMenuActions } from "./menu-actions";

/** In a small menu, "up" and "down" go through its controls, and the first one has the focus at the beginning. */
export function useFocusMoves(
  menu: RefObject<HTMLElement | null>,
  others: Partial<Record<MenuAction, () => void>> = {},
) {
  const controls = () => [...(menu.current?.querySelectorAll<HTMLElement>("button, input") ?? [])];
  const moveBy = (by: number) => {
    const all = controls();
    const at = document.activeElement instanceof HTMLElement ? all.indexOf(document.activeElement) : -1;
    all[(Math.max(at, by > 0 ? -1 : 0) + by + all.length) % all.length]?.focus();
  };
  useEffect(() => controls()[0]?.focus(), []);
  useMenuActions((action) => {
    const actions: typeof others = { up: () => moveBy(-1), down: () => moveBy(1), ...others };
    actions[action]?.();
    return action in actions;
  });
}
