import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createMenuPresses } from "../../src/app/menu-presses";
import type { Control } from "../../src/settings/controls";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

function open(isTurned = false) {
  const act = vi.fn();
  const presses = createMenuPresses({ act, isTurned: () => isTurned });
  const press = (control: Control, isDown = true) => presses.take({ control, isDown, time: 0 });
  return { act, presses, press, seen: () => act.mock.calls.flat() };
}

test("each control has its action, and orange turns strums sideways (F-13)", () => {
  const { press, seen } = open();
  for (const control of ["green", "red", "yellow", "blue", "pause", "strum-up"] as const) {
    press(control);
    press(control, false);
  }
  press("orange");
  press("strum-down");
  press("strum-down", false);
  press("orange", false);
  press("strum-down");
  expect(seen()).toEqual(["choose", "back", "yellow", "blue", "pause", "up", "right", "down"]);
});

test("a strum that is held repeats, until it is let go or a song begins", () => {
  const { press, presses, act } = open();
  press("strum-down");
  vi.advanceTimersByTime(399);
  expect(act).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1 + 2 * 70);
  expect(act).toHaveBeenCalledTimes(4);
  press("strum-down", false);
  vi.advanceTimersByTime(1000);
  expect(act).toHaveBeenCalledTimes(4);
  press("strum-up");
  presses.leave();
  vi.advanceTimersByTime(1000);
  expect(act).toHaveBeenCalledTimes(5);
});

test("what was already down when reading began does nothing, but orange counts as held", () => {
  const { presses, press, seen } = open();
  for (const control of ["green", "strum-up", "orange"] as const) {
    presses.take({ control, isDown: true, time: 0, isOld: true });
  }
  press("strum-up");
  expect(seen()).toEqual(["left"]);
});

test("a guitar that is turned around has its strum bar turned too (AC-11)", () => {
  const { press, seen } = open(true);
  press("strum-up");
  press("strum-down");
  expect(seen()).toEqual(["down", "up"]);
});

test("orange that is let go in a song is not held in the next menu", () => {
  const { press, presses, seen } = open();
  press("orange");
  presses.leave();
  press("strum-down");
  expect(seen()).toEqual(["down"]);
});
