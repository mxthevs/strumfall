import { axisText, buttonText, type PadState } from "../settings/pad-inputs";

const AWAY = 0.5; // More than halfway from where it rested (SPEC-010, F-9)
const STILL = 0.02;
const STILL_FOR = 80; // Milliseconds. A trigger takes a moment to its end, and its place there is what counts

/** Finds the control that the player presses to assign it. What is down at the first reading counts as rest. */
export function capturePad(onInput: (input: string) => void) {
  let rest: PadState | null = null;
  let away: { axis: number; at: number; since: number } | null = null;

  function findAxis(first: PadState, axes: readonly number[], time: number) {
    const axis = axes.findIndex((value, i) => Math.abs(value - (first.axes[i] ?? value)) > AWAY);
    const at = axes[axis];
    if (at === undefined) {
      away = null;
      return;
    }
    if (away?.axis !== axis || Math.abs(away.at - at) > STILL) away = { axis, at, since: time };
    else if (time - away.since >= STILL_FOR) onInput(axisText({ axis, rest: first.axes[axis] ?? 0, at }));
  }
  return (state: PadState, time: number) => {
    if (rest === null) {
      rest = { ...state, axes: [...state.axes] };
      return;
    }
    const pressed = state.buttons & ~rest.buttons;
    rest = { ...rest, buttons: rest.buttons & state.buttons }; // Let go, so it can be pressed now
    if (pressed) onInput(buttonText(31 - Math.clz32(pressed & -pressed)));
    else findAxis(rest, state.axes, time);
  };
}
