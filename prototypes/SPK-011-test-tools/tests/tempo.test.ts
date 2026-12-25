import { expect, test } from "vitest";
import { tickToSeconds } from "../src/tempo";
const tempos = [{ tick: 0, bpm: 120 }, { tick: 384, bpm: 60 }];
test("follows a tempo change", () => {
  expect(tickToSeconds(384, tempos, 192)).toBeCloseTo(1);
  expect(tickToSeconds(576, tempos, 192)).toBeCloseTo(2);
});
