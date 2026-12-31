// Lets a guitar or controller use the menus (SPEC-010, F-13). It presses the keys that a player would press, so that every
// screen and control reacts as it does to a keyboard. Browsers do nothing by themselves for such a key, so that comes here.
import { jumpFocus, moveFocus } from "./move-focus";

export type PadMenuAction = "up" | "down" | "left" | "right" | "choose" | "back" | "yellow" | "blue" | "pause";

const KEYS: Readonly<Record<PadMenuAction, readonly string[]>> = {
  up: ["ArrowUp"],
  down: ["ArrowDown"],
  left: ["ArrowLeft"],
  right: ["ArrowRight"],
  choose: ["Enter"],
  back: ["Escape"],
  yellow: ["n"],
  blue: ["s", "f"], // The song in the main menu, and the filters in the lists
  pause: ["p"],
};
const RANGE_STEPS = 5;

/** Browsers open these only for a real key or click (F-15). */
const NEEDS_KEY = "[data-needs-key]";

function press(target: Element, key: string) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

function changeValue(input: HTMLInputElement, by: 1 | -1) {
  const steps = by * (input.type === "range" ? RANGE_STEPS : 1);
  input.stepUp(steps);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
const hasSteps = (target: Element): target is HTMLInputElement => {
  return target instanceof HTMLInputElement && ["number", "range"].includes(target.type);
};

/** What to press if the browser will not let a guitar do this. */
const mustAskForKey = (target: Element) => {
  return target.closest(NEEDS_KEY) !== null && navigator.userActivation?.isActive === false;
};

/** A closed choice opens with the arrows, but a strum only goes past it. */
const placeFor = (action: PadMenuAction, target: Element) => {
  const isPassed = action !== "choose" && target.matches("[role=combobox][aria-expanded=false]");
  return (isPassed && target.closest(".choice")?.parentElement) || target;
};

/** What browsers do for a real key, or for Tab, if no screen has used the action. */
function actByDefault(action: PadMenuAction, target: Element) {
  if (action === "up" || action === "down") moveFocus(document.body, action === "down" ? 1 : -1);
  else if (action === "left" || action === "right") jumpFocus(document.body, action === "right" ? 1 : -1);
  else if (action === "choose" && target.matches("button, a, summary, input[type=checkbox]")) {
    (target as HTMLElement).click();
  }
}

/** Does it on the page. False if only a real key or a click can. */
export function actOnMenu(action: PadMenuAction): boolean {
  const target = document.activeElement ?? document.body;
  if (action === "choose" && mustAskForKey(target)) return false;
  if (hasSteps(target) && (action === "left" || action === "right")) {
    changeValue(target, action === "right" ? 1 : -1);
    return true;
  }
  const place = placeFor(action, target);
  if (!KEYS[action].some((key) => press(place, key))) actByDefault(action, target);
  return true;
}
