// What can be assigned on a guitar or controller (SPEC-010, F-9): a button, or an axis that moves away from its rest. As
// text, so that it can be saved and compared like the keys of a keyboard.

type PadButton = { button: number };
/** Where the axis rests, and where it was when it was assigned. Some report strums up and down on the same side. */
type PadAxis = { axis: number; rest: number; at: number };
export type PadInput = PadButton | PadAxis;
/** Buttons as bits, and axes from -1 to 1, or beyond for some at rest. */
export type PadState = { buttons: number; axes: readonly number[] };

const MOST_BUTTONS = 32; // As many as fit into the bits of a number
const BUTTON = /^button (\d{1,2})$/;
const AXIS = /^axis (\d{1,2}) from (-?\d(?:\.\d)?) to (-?\d(?:\.\d)?)$/;
// How far the axis is on its way from rest. Beyond the second one, it is at another place, such as the opposite strum
const PRESSED_FROM = 0.55;
const PRESSED_TO = 1.5;
const SAME_PLACE = 0.2;

export const buttonText = (button: number) => `button ${button}`;
const rounded = (value: number) => Number(value.toFixed(1)) + 0; // Without -0
export const axisText = ({ axis, rest, at }: PadAxis) => `axis ${axis} from ${rounded(rest)} to ${rounded(at)}`;

/** Null for something else. */
export function understandPadInput(text: string): PadInput | null {
  const button = Number(BUTTON.exec(text)?.[1] ?? MOST_BUTTONS);
  if (button < MOST_BUTTONS) return { button };
  const [, axis, rest, at] = (AXIS.exec(text) ?? []).map(Number);
  if (axis === undefined || rest === undefined || at === undefined || rest === at) return null;
  return { axis, rest, at };
}

export function isPressed(input: PadInput, { buttons, axes }: PadState): boolean {
  if ("button" in input) return ((buttons >>> input.button) & 1) === 1;
  const value = axes[input.axis];
  if (value === undefined) return false;
  const way = (value - input.rest) / (input.at - input.rest);
  return way >= PRESSED_FROM && way <= PRESSED_TO;
}

/** An axis never comes back to exactly the same place. */
export function isSamePadInput(one: string, other: string): boolean {
  const [a, b] = [understandPadInput(one), understandPadInput(other)];
  if (!a || !b) return false;
  if ("button" in a || "button" in b) return one === other;
  return a.axis === b.axis && Math.abs(a.at - b.at) <= SAME_PLACE;
}
