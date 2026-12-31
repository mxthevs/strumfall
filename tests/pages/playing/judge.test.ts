import { expect, test } from "vitest";
import { readChart } from "../../../src/formats/read-chart";
import type { JudgedFrames } from "../frame-limits";
import { makeDenseSong, STEMS } from "./dense-song";
import { judgeSong, type Measured } from "./judge";

const END = { notes: 70, hits: 70, longestCombo: 70, wrongStrums: 0, averageMs: 0, timing: 0 };
const FRAMES: JudgedFrames = {
  ...{ perSecond: 59.5, p99: 24.95, late: 12, latePerMinute: 6, seconds: 120, longestAtStart: 50 },
};
const CLOCK = { readings: 30_007, medianMs: 0.05, p99Ms: 2, longestMs: 9 };
const AT_THE_LIMITS: Measured = {
  ...{ end: END, expectedHits: 70, gaps: { late: 0, missing: 0 }, frames: FRAMES, clock: CLOCK, lines: [1080] },
};
const verdicts = (change: Partial<Measured>) => {
  return judgeSong({ ...AT_THE_LIMITS, ...change }).map(({ passed }) => passed);
};

test("a song exactly at the limits passes, and each limit is noticed alone", () => {
  expect(verdicts({})).toEqual([true, true, true, true]);
  for (const end of [{ ...END, hits: 69 }, { ...END, notes: 71 }, { ...END, wrongStrums: 1 }, "Paused."]) {
    expect(verdicts({ end })).toEqual([false, true, true, true]);
  }
  for (const gaps of [
    { late: 1, missing: 0 },
    { late: 0, missing: 3 },
  ]) {
    expect(verdicts({ gaps })).toEqual([true, false, true, true]);
  }
  for (const clock of [{ ...CLOCK, p99Ms: 2.05 }, null]) {
    expect(verdicts({ clock })).toEqual([true, true, false, true]);
  }
  const slower = [{ perSecond: 59.4 }, { p99: 25 }, { latePerMinute: 6.1 }, { longestAtStart: 50.1 }];
  for (const frames of [...slower.map((change) => ({ ...FRAMES, ...change })), null]) {
    expect(verdicts({ frames })).toEqual([true, true, true, false]);
  }
});

test("the dense song is a readable chart with as many notes as it says", () => {
  const song = makeDenseSong(20);
  expect(STEMS).toHaveLength(8);
  expect(song.hits).toBe(100);
  expect(song.script.filter(([, ...keys]) => keys.includes("ArrowDown"))).toHaveLength(song.hits);
  const result = readChart("notes.chart", new TextEncoder().encode(song.chart), new Map());
  expect("chart" in result && result.chart.tracks[0]?.notes).toHaveLength(song.hits);
});
