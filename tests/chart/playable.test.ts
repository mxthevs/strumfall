import { expect, test } from "vitest";
import type { Chart, Note } from "../../src/chart/chart";
import { playableOf } from "../../src/chart/playable";

const at = (tick: number) => ({ tick, seconds: tick / 384 });
const note = (tick: number, length = 0): Note => {
  return { ...at(tick), type: "strum", frets: [{ fret: 1, end: at(tick + length) }] };
};
const chart: Chart = {
  ...{ resolution: 192, offsetMs: -20, sections: [] },
  tempos: [{ ...at(0), bpm: 120 }],
  timeSignatures: [{ ...at(0), top: 4, bottom: 4 }],
  tracks: [
    {
      ...{ instrument: "lead", difficulty: "expert" },
      notes: [note(0), note(192), note(384, 384)],
      phrases: [
        { kind: "star power", start: at(192), end: at(384) },
        { kind: "solo", start: at(0), end: at(999) },
      ],
    },
  ],
};

test("gives the notes of one part, those of star power, and beats up to the end of the last sustain", () => {
  const playable = playableOf(chart, { instrument: "lead", difficulty: "expert" });
  expect(playable?.notes).toHaveLength(3);
  expect(playable?.stars).toEqual([false, true, false]); // The end of a phrase does not belong to it
  expect(playable?.beats.map(({ seconds, isBar }) => [seconds, isBar])).toEqual([
    ...[
      [0, true],
      [0.5, false],
      [1, false],
      [1.5, false],
      [2, true],
    ],
  ]);
  expect(playable?.offsetMs).toBe(-20);
});

test("a part that the chart does not have cannot be played", () => {
  expect(playableOf(chart, { instrument: "bass", difficulty: "expert" })).toBeNull();
});
