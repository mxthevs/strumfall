import { expect, test } from "vitest";
import { tickToSeconds } from "../src/chart/tempo";
import { readLength } from "../src/formats/read-length";
import { createRepeater } from "../src/input/devices";

test("follows a tempo change", () => {
  const tempos = [
    { tick: 0, bpm: 120 },
    { tick: 384, bpm: 60 },
  ];
  expect(tickToSeconds(576, tempos, 192)).toBeCloseTo(2);
});
test("reads a length from bytes", () => {
  expect(readLength(new TextEncoder().encode("0 = B 120000\n384 = N 0 0\n"))).toBeCloseTo(1);
});
test("holding repeats moves, but never a choice", () => {
  const pressed: string[] = [];
  const repeater = createRepeater(({ control }) => pressed.push(control));
  repeater.set("down", true, 0);
  repeater.set("down", true, 0.1);
  repeater.tick(0.3);
  expect(pressed).toEqual(["down"]);
  repeater.tick(0.36);
  repeater.tick(0.4);
  repeater.tick(0.44);
  expect(pressed).toEqual(["down", "down", "down"]);
  repeater.set("down", false, 0.5);
  repeater.set("green", true, 0.6);
  repeater.tick(5);
  expect(pressed).toEqual(["down", "down", "down", "green"]);
});
