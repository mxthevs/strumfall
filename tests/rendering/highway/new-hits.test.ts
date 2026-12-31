import { expect, test } from "vitest";
import type { Note } from "../../../src/chart/chart";
import { type HighwayMoment, toHighwaySong } from "../../../src/rendering/highway/highway-state";
import { createHitWatch } from "../../../src/rendering/highway/new-hits";

const notes: Note[] = [1, 2, 3].map((seconds) => ({ tick: 0, seconds, type: "strum", frets: [] }));
const momentOf = (seconds: number, verdicts: HighwayMoment["verdicts"], shownAt: number[]): HighwayMoment => {
  const song = toHighwaySong({ notes, stars: [], beats: [] });
  return { song, seconds, verdicts, shownAt, held: [], drops: new Map(), continued: null };
};

test("each hit is found once, and a miss never", () => {
  const watch = createHitWatch();
  expect(watch.newHits(momentOf(1, ["hit"], [1]))).toEqual([notes[0]]);
  expect(watch.newHits(momentOf(1.01, ["hit"], [1]))).toEqual([]);
  expect(watch.newHits(momentOf(3, ["hit", "missed", "hit"], [1, 2, 3]))).toEqual([notes[2]]);
});

test("hits from before a pause are not found again, also after a restart", () => {
  const watch = createHitWatch();
  const before = momentOf(1, ["hit", "hit"], [Number.NEGATIVE_INFINITY, 0.5]);
  expect(watch.newHits(before)).toEqual([]);
  watch.restart();
  expect(watch.newHits(before)).toEqual([]);
});
