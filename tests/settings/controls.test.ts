import { expect, test } from "vitest";
import {
  assign,
  assignmentOf,
  CONTROLS,
  DEVICE_KINDS,
  isAssignableKey,
  STANDARD_CONTROLS,
  understandControls,
} from "../../src/settings/controls";
import { axisText, isSamePadInput, understandPadInput } from "../../src/settings/pad-inputs";

const keys = assignmentOf(STANDARD_CONTROLS, "keyboard", false);
const pad = assignmentOf(STANDARD_CONTROLS, "guitar", false);

test("an input that belongs to another control swaps with it (AC-3)", () => {
  const swapped = assign(keys, "green", "KeyL");
  expect(swapped).toEqual({ ...keys, green: "KeyL", orange: "KeyA" });
  expect(assign(keys, "green", "KeyA")).toEqual(keys);
  expect(assign(keys, "green", "KeyQ")).toEqual({ ...keys, green: "KeyQ" });
  // An axis never comes back to exactly the same place
  const axis = assign(pad, "strum-up", "axis 9 from 1.3 to -1");
  expect(assign(axis, "green", "axis 9 from 1.3 to -0.9")["strum-up"]).toBe(pad.green);
});

test("Lefty Flip mirrors the default keys only (AC-11)", () => {
  const frets = ({ green, red, yellow, blue, orange }: typeof keys) => [green, red, yellow, blue, orange];
  expect(frets(assignmentOf(STANDARD_CONTROLS, "keyboard", true))).toEqual(frets(keys).toReversed());
  expect(assignmentOf(STANDARD_CONTROLS, "guitar", true)).toBe(pad);
  const own = { ...STANDARD_CONTROLS, assignments: { ...STANDARD_CONTROLS.assignments, keyboard: keys } };
  expect(assignmentOf(own, "keyboard", true)).toBe(keys);
});

test("saved assignments come back, and a damaged one gives the defaults of its device", () => {
  const own = assign(pad, "green", "axis 2 from 0 to 1");
  const saved = {
    ...{ padKind: "controller", keyNames: { KeyA: "q", KeyB: 5 } },
    assignments: { keyboard: assign(keys, "green", "KeyQ"), guitar: own, controller: { ...pad, green: "KeyA" } },
  };
  expect(understandControls(saved)).toEqual({
    ...{ ...saved, keyNames: { KeyA: "q" } },
    assignments: { ...saved.assignments, controller: null },
  });
  const twice = { ...saved, assignments: { keyboard: { ...keys, green: "KeyS" } } };
  expect(understandControls(twice)?.assignments).toEqual(STANDARD_CONTROLS.assignments);
  const withoutPause = { ...saved, assignments: { keyboard: { ...keys, pause: "KeyP" } } };
  expect(understandControls(withoutPause)?.assignments.keyboard).toBeNull();
  for (const wrong of [null, 5, {}, { ...saved, padKind: "drums" }, { ...saved, assignments: 1 }]) {
    expect(understandControls(wrong)).toBeUndefined();
  }
});

test("every default can be saved", () => {
  const assignments = Object.fromEntries(
    DEVICE_KINDS.map((device) => [device, assignmentOf(STANDARD_CONTROLS, device, false)]),
  );
  expect(understandControls({ ...STANDARD_CONTROLS, assignments })?.assignments).toEqual(assignments);
  expect(Object.keys(keys).toSorted()).toEqual([...CONTROLS].toSorted());
});

test("keys that the browser or computer needs cannot be assigned", () => {
  for (const code of ["Escape", "ControlLeft", "AltRight", "MetaLeft", "F5", "F12", ""]) {
    expect(isAssignableKey(code)).toBe(false);
  }
  for (const code of ["KeyF", "Enter", "Space", "ShiftLeft", "Numpad1"]) expect(isAssignableKey(code)).toBe(true);
});

test("inputs of a guitar or controller as text", () => {
  expect(understandPadInput("button 31")).toEqual({ button: 31 });
  expect(axisText({ axis: 9, rest: 1.2857, at: -0.04 })).toBe("axis 9 from 1.3 to 0");
  expect(understandPadInput("axis 9 from 1.3 to 0")).toEqual({ axis: 9, rest: 1.3, at: 0 });
  for (const wrong of ["", "button 32", "button -1", "axis 1 from 1 to 1", "axis 1", "KeyA"]) {
    expect(understandPadInput(wrong)).toBeNull();
  }
  expect(isSamePadInput("axis 9 from 1.3 to -1", "axis 9 from 1.3 to 0.1")).toBe(false);
});
