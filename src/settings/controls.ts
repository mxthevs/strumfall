// What the player presses for each control of the game (SPEC-010, F-6 to F-12).
import { buttonText, isSamePadInput, understandPadInput } from "./pad-inputs";

export const FRET_CONTROLS = ["green", "red", "yellow", "blue", "orange"] as const;
export const CONTROLS = [...FRET_CONTROLS, "strum-up", "strum-down", "pause"] as const;
export type FretControl = (typeof FRET_CONTROLS)[number];
export type Control = (typeof CONTROLS)[number];

/** The game cannot tell them apart, so the player says it (F-6). */
export type PadKind = "guitar" | "controller";
export type DeviceKind = "keyboard" | PadKind;
export const DEVICE_KINDS: readonly DeviceKind[] = ["keyboard", "guitar", "controller"];

/** Keys by their place on the keyboard, as `code` names them, or inputs of a guitar or controller. */
export type Assignment = Readonly<Record<Control, string>>;
export type ControlSettings = {
  padKind: PadKind;
  /** Null for the defaults, which Lefty Flip may mirror. */
  assignments: Readonly<Record<DeviceKind, Assignment | null>>;
  /** What the player's keyboard writes with a key, by its place. Only for keys that were assigned. */
  keyNames: Readonly<Record<string, string>>;
};
export const STANDARD_CONTROLS: ControlSettings = {
  padKind: "guitar",
  assignments: { keyboard: null, guitar: null, controller: null },
  keyNames: {},
};

/** It always pauses, so that no assignment can lock the player in (F-11). */
export const PAUSE_KEY = "Escape";
const KEYS: Assignment = {
  ...{ green: "KeyA", red: "KeyS", yellow: "KeyJ", blue: "KeyK", orange: "KeyL" },
  ...{ "strum-up": "ArrowUp", "strum-down": "ArrowDown", pause: PAUSE_KEY },
};
/** The tested guitar, in the numbers of the standard layout: the frets, the directional pad, and Start. */
const PAD: Assignment = {
  ...{ green: buttonText(0), red: buttonText(1), yellow: buttonText(3), blue: buttonText(2), orange: buttonText(4) },
  ...{ "strum-up": buttonText(12), "strum-down": buttonText(13), pause: buttonText(9) },
};
const LEFTY_KEYS: Assignment = {
  ...KEYS,
  ...{ green: KEYS.orange, red: KEYS.blue, blue: KEYS.red, orange: KEYS.green },
};

export function assignmentOf({ assignments }: ControlSettings, device: DeviceKind, isLefty: boolean): Assignment {
  if (device !== "keyboard") return assignments[device] ?? PAD;
  return assignments.keyboard ?? (isLefty ? LEFTY_KEYS : KEYS);
}

const isSame = (one: string, other: string) => one === other || isSamePadInput(one, other);

/** If another control had this input, the two swap, so that none is empty and none counts twice (F-10). */
export function assign(assignment: Assignment, control: Control, input: string): Assignment {
  const other = CONTROLS.find((each) => each !== control && isSame(assignment[each], input));
  return { ...assignment, ...(other && { [other]: assignment[control] }), [control]: input };
}

// Shortcuts of the browser and the computer need them
const RESERVED = /^(Escape|Control|Alt|Meta|OS|F\d|Fn|$)/;
export const isAssignableKey = (code: string) => !RESERVED.test(code);

const isRecord = (value: unknown): value is Partial<Record<string, unknown>> => {
  return typeof value === "object" && value !== null;
};

function understandAssignment(saved: unknown, device: DeviceKind): Assignment | null {
  if (!isRecord(saved)) return null;
  const isUsable = (input: unknown, control: Control) => {
    if (typeof input !== "string") return false;
    if (device !== "keyboard") return understandPadInput(input) !== null;
    return control === "pause" ? input === PAUSE_KEY : isAssignableKey(input);
  };
  if (!CONTROLS.every((control) => isUsable(saved[control], control))) return null;
  const assignment = Object.fromEntries(CONTROLS.map((control) => [control, saved[control]])) as Assignment;
  return new Set(Object.values(assignment)).size === CONTROLS.length ? assignment : null;
}

/** A damaged assignment becomes the defaults of its device. Undefined if nothing can be used. */
export function understandControls(saved: unknown): ControlSettings | undefined {
  if (!isRecord(saved) || !isRecord(saved.assignments)) return undefined;
  const { padKind, assignments, keyNames } = saved;
  if (padKind !== "guitar" && padKind !== "controller") return undefined;
  const names = Object.entries(isRecord(keyNames) ? keyNames : {}).filter((each): each is [string, string] => {
    return typeof each[1] === "string";
  });
  return {
    padKind,
    assignments: {
      keyboard: understandAssignment(assignments.keyboard, "keyboard"),
      guitar: understandAssignment(assignments.guitar, "guitar"),
      controller: understandAssignment(assignments.controller, "controller"),
    },
    keyNames: Object.fromEntries(names),
  };
}
