import { expect, test } from "vitest";
import type { Chart } from "../../../src/chart/chart";
import { beatsOf } from "../../src/chart/beats";

const at = (tick: number) => ({ tick, seconds: 0 });
const chart = (parts: Partial<Chart>): Chart => {
  return {
    resolution: 100,
    tempos: [{ ...at(0), bpm: 120 }],
    timeSignatures: [{ ...at(0), top: 4, bottom: 4 }],
    sections: [],
    offsetMs: 0,
    tracks: [],
    ...parts,
  };
};
/** Bars in brackets. */
const shown = (value: Chart, last: number) => {
  return beatsOf(value, last).map(({ seconds, isBar }) => (isBar ? `[${seconds}]` : `${seconds}`));
};

test("a bar begins with every time signature, and its beats follow the tempo", () => {
  expect(shown(chart({}), 500)).toEqual(["[0]", "0.5", "1", "1.5", "[2]", "2.5"]);
  const signatures = [
    { ...at(0), top: 3, bottom: 4 },
    { ...at(200), top: 6, bottom: 8 }, // Two eighths are as long as a quarter
  ];
  expect(shown(chart({ timeSignatures: signatures }), 350)).toEqual(["[0]", "0.5", "[1]", "1.25", "1.5", "1.75"]);
  const tempos = [
    { ...at(0), bpm: 120 },
    { ...at(100), bpm: 60 },
  ];
  expect(shown(chart({ tempos }), 300)).toEqual(["[0]", "0.5", "1.5", "2.5"]);
});

test("a damaged chart with a note in the far future does not fill the memory", () => {
  expect(beatsOf(chart({}), 1e12)).toHaveLength(100_000);
});
