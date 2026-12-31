// What a player can do in the menus, whatever device it comes from (SPEC-008, F-4). Guitars and controllers press the same
// keys (pad-menu.ts).
import { useEffect, useRef } from "preact/hooks";

type MusicAction = "pause" | "next-song" | "show-song";
export type MenuAction =
  | (
      | "up"
      | "down"
      | "left"
      | "right"
      | "page-up"
      | "page-down"
      | "first"
      | "last"
      | "choose"
      | "back"
      | "search"
      | "filters"
    )
  | MusicAction;

const KEYS: Readonly<Record<string, MenuAction>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  PageUp: "page-up",
  PageDown: "page-down",
  Home: "first",
  End: "last",
  Enter: "choose",
  Escape: "back",
  Backspace: "back", // In full screen, the browser keeps Escape for itself
  "/": "search",
  f: "filters",
  p: "pause",
  n: "next-song",
  s: "show-song",
};

/** Holding these must not do them again. */
const ONCE: readonly MenuAction[] = ["choose", "back", "filters", "pause", "next-song", "show-song"];

const KEYS_WHILE_TYPING: readonly string[] = ["ArrowUp", "ArrowDown", "Enter", "Escape"];

/** Whether the focused control needs this key itself. */
function belongsToControl(target: EventTarget | null, key: string) {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLTextAreaElement) return true;
  if (target instanceof HTMLInputElement) {
    return target.type === "checkbox" ? key === "Enter" : !KEYS_WHILE_TYPING.includes(key);
  }
  return key === "Enter" && target.matches("button, a, summary");
}

function actionOf({ key, repeat, ctrlKey, metaKey, altKey }: KeyboardEvent) {
  if (ctrlKey || metaKey || altKey) return undefined; // Shortcuts of the browser
  const action = KEYS[key] ?? KEYS[key.toLowerCase()];
  return action && repeat && ONCE.includes(action) ? undefined : action;
}

/** Gives each action to the screen. It answers false for one that it does not use, which the browser then handles. */
export function useMenuActions(onAction: (action: MenuAction) => boolean) {
  const latest = useRef(onAction);
  latest.current = onAction;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Browsers press the focused button again and again. After a choice, that is one of the next screen
      const isHeldEnter = event.repeat && event.key === "Enter" && !(event.target instanceof HTMLTextAreaElement);
      if (isHeldEnter) event.preventDefault();
      const action = actionOf(event);
      if (!action || event.defaultPrevented) return;
      if (belongsToControl(event.target, event.key)) return;
      if (latest.current(action)) event.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
}
