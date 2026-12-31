import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";
import { type MenuAction, useMenuActions } from "./menu-actions";
import { focusFirst, moveFocus } from "./move-focus";

/** In a small menu, "up" and "down" go through its controls. Its first main button has the focus at the beginning. */
export function useFocusMoves(
  menu: RefObject<HTMLElement | null>,
  others: Partial<Record<MenuAction, () => void>> = {},
) {
  useEffect(() => focusFirst(menu.current?.querySelector(".song-buttons") ?? menu.current), []);
  useMenuActions((action) => {
    const actions: typeof others = {
      up: () => moveFocus(menu.current, -1),
      down: () => moveFocus(menu.current, 1),
      ...others,
    };
    actions[action]?.();
    return action in actions;
  });
}
