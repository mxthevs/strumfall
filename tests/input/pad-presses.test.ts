import { expect, test } from "vitest";
import type { Press } from "../../src/input/action";
import { createPadPresses } from "../../src/input/pad-presses";
import { type Assignment, assign, assignmentOf, STANDARD_CONTROLS } from "../../src/settings/controls";

const STANDARD = assignmentOf(STANDARD_CONTROLS, "guitar", false);
const state = (buttons: number[], axes: number[] = []) => {
  return { buttons: buttons.reduce((all, button) => all | (1 << button), 0), axes };
};
function open(assignment: Assignment = STANDARD) {
  const seen: string[] = [];
  let current = assignment;
  const emit = ({ control, isDown, isOld }: Press) => {
    seen.push(`${isDown ? "+" : "-"}${control}${isOld ? " old" : ""}`);
  };
  const presses = createPadPresses(() => current, emit);
  return {
    ...{ seen, presses },
    use(next: Assignment) {
      current = next;
    },
  };
}

test("strums on one axis, also if up and down are on the same side of its rest (AC-2)", () => {
  // As browsers show a directional pad that is a "hat": 1.3 at rest, -1 for up, 0.14 for down
  const up = assign(STANDARD, "strum-up", "axis 9 from 1.3 to -1");
  const { seen, presses } = open(assign(up, "strum-down", "axis 9 from 1.3 to 0.1"));
  const at = (value: number) => presses.read(state([], [0, 0, 0, 0, 0, 0, 0, 0, 0, value]), 0);
  for (const value of [1.2857, -1, 1.2857, 0.1429, 1.2857]) at(value);
  expect(seen).toEqual(["+strum-up", "-strum-up", "+strum-down", "-strum-down"]);
});

test("another assignment lets go of what is down, and does not press what it finds there (AC-2)", () => {
  const { seen, presses, use } = open();
  presses.read(state([]), 0);
  presses.read(state([0, 12]), 1);
  use(assign(STANDARD, "red", "button 12"));
  presses.read(state([0, 12]), 2);
  presses.read(state([0, 12, 1]), 3);
  expect(seen).toEqual(["+green", "+strum-up", "-green", "-strum-up", "+green old", "+red old", "+strum-up"]);
});

test("a press that comes together with another assignment still counts", () => {
  const { seen, presses, use } = open();
  presses.read(state([]), 0);
  use(assign(STANDARD, "strum-up", "button 7"));
  presses.read(state([7]), 1);
  expect(seen).toEqual(["+strum-up"]);
});
