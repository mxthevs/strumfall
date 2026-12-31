// What every device is turned into (ADR-0012). Times are on the page's performance.now() clock, in milliseconds.
import { type Control, FRET_CONTROLS, type FretControl } from "../settings/controls";

/** A control of the game that goes down or up, for songs and menus. */
export type Press = {
  control: Control;
  isDown: boolean;
  time: number;
  /** It was already down when reading began, so the player has not pressed it now. */
  isOld?: true;
};
export type EmitPress = (press: Press) => void;

export type FretNumber = 1 | 2 | 3 | 4 | 5;
export type FretAction = { kind: "fret down" | "fret up"; fret: FretNumber; time: number };
/** What a song understands. */
export type Action = FretAction | { kind: "strum"; time: number } | { kind: "pause"; time: number };
export type Emit = (action: Action) => void;

export const isFretControl = (control: Control): control is FretControl => {
  return FRET_CONTROLS.some((each) => each === control);
};

/** Null for what means nothing in a song, such as letting go of the strum bar. */
export function toAction({ control, isDown, time, isOld }: Press): Action | null {
  if (isFretControl(control)) {
    const fret = (FRET_CONTROLS.indexOf(control) + 1) as FretNumber;
    return { kind: isDown ? "fret down" : "fret up", fret, time };
  }
  if (!isDown || isOld) return null;
  return { kind: control === "pause" ? "pause" : "strum", time };
}

/**
 * Passes on only real changes, and can let go of everything that is down. Without that, a guitar that is unplugged or a
 * window that loses the keyboard would leave it down forever.
 */
export function trackPresses(emit: EmitPress) {
  const down = new Set<Control>();
  const track = (press: Press) => {
    const { control, isDown } = press;
    if (down.has(control) === isDown) return;
    if (isDown) down.add(control);
    else down.delete(control);
    emit(press);
  };
  return {
    emit: track,
    letGo(time: number) {
      for (const control of [...down]) track({ control, isDown: false, time });
    },
  };
}
