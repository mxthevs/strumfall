// Turns the state of a guitar or controller into presses, by the player's assignment (SPEC-010, F-8).
import { type Assignment, CONTROLS, type Control } from "../settings/controls";
import { isPressed, type PadInput, type PadState, understandPadInput } from "../settings/pad-inputs";
import type { EmitPress } from "./action";

/** Compares each reading with the one before, so a press counts once however often it is reported. */
export function createPadPresses(getAssignment: () => Assignment, emit: EmitPress) {
  let known: Assignment | null = null;
  let inputs: [Control, PadInput | null][] = [];
  let down: ReadonlySet<Control> | null = null; // Null before the first reading
  let last: PadState | null = null;

  const pressedIn = (state: PadState): ReadonlySet<Control> => {
    return new Set(inputs.flatMap(([control, input]) => (input && isPressed(input, state) ? [control] : [])));
  };
  function change(next: ReadonlySet<Control>, time: number) {
    // The frets come first, so that a chord and its strum in one reading belong together
    for (const control of CONTROLS) {
      const isDown = next.has(control);
      if (isDown === (down?.has(control) ?? false)) continue;
      emit({ control, isDown, time, ...(down === null && { isOld: true as const }) });
    }
    down = next;
  }
  /** What is down now means something else, or nothing. It was not pressed for that. */
  function follow(assignment: Assignment, time: number) {
    if (down) change(new Set(), time);
    known = assignment;
    inputs = CONTROLS.map((control) => [control, understandPadInput(assignment[control])]);
    down = null;
    if (last) change(pressedIn(last), time);
  }
  return {
    read(state: PadState, time: number) {
      const assignment = getAssignment();
      if (assignment !== known) follow(assignment, time);
      last = state;
      change(pressedIn(state), time);
    },
    /** What is down at the next reading is not a new press. */
    forget() {
      down = null;
    },
  };
}
