// Turns the presses of a guitar or controller into what they do in the menus (SPEC-010, F-13).
import type { Press } from "../input/action";
import type { Control } from "../settings/controls";
import type { PadMenuAction } from "../ui/pad-menu";

const ACTIONS: Readonly<Partial<Record<Control, PadMenuAction>>> = {
  green: "choose",
  red: "back",
  yellow: "yellow",
  blue: "blue",
  pause: "pause",
};
// Like a key that is held down. The values are our choice
const REPEAT_AFTER = 400;
const REPEAT_EVERY = 70;

type Options = {
  act: (action: PadMenuAction) => void;
  /** The guitar is turned around, so its strum bar is too (F-17). */
  isTurned: () => boolean;
};

export function createMenuPresses({ act, isTurned }: Options) {
  let isShifted = false; // Orange is held
  let strummed: Control | null = null;
  let timer = 0;

  function move() {
    const isUp = (strummed === "strum-up") !== isTurned();
    if (isShifted) act(isUp ? "left" : "right");
    else act(isUp ? "up" : "down");
  }
  function release() {
    clearTimeout(timer);
    strummed = null;
  }
  function repeat(after: number) {
    timer = window.setTimeout(() => {
      move();
      repeat(REPEAT_EVERY);
    }, after);
  }
  function strum(control: Control) {
    release();
    strummed = control;
    move();
    repeat(REPEAT_AFTER);
  }
  return {
    take({ control, isDown, isOld }: Press) {
      if (control === "orange") isShifted = isDown;
      if (!isDown && control === strummed) release();
      if (!isDown || isOld) return;
      if (control === "strum-up" || control === "strum-down") strum(control);
      const action = ACTIONS[control];
      if (action) act(action);
    },
    /** The presses belong to a song from now on, so nobody would say here that they have ended. */
    leave() {
      release();
      isShifted = false;
    },
  };
}
