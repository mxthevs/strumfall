import { expect, test } from "vitest";
import type { Note } from "../../src/chart/chart";
import { createAttempt } from "../../src/gameplay/attempt";
import { createHitStats, resultLines } from "../src/app/hit-stats";

const notes = [1, 2, 3, 4].map((seconds): Note => {
  return { tick: 0, seconds, type: "strum", frets: [{ fret: 0, end: { tick: 0, seconds } }] };
});
function play(...strums: number[]) {
  const attempt = createAttempt(notes, 0);
  attempt.start(0, { sound: 0, picture: 0 }, []);
  for (const each of strums) attempt.press({ kind: "strum" }, each);
  return attempt;
}

test("gives the results of a song (F-25)", () => {
  const attempt = play(1.07, 2.5, 3.03);
  attempt.finish();
  expect(resultLines(attempt)).toEqual([
    "Hits: 2",
    "Misses: 2",
    "Wrong strums: 1",
    "Timing: 50.0 ms late on average, scatter 20.0 ms",
  ]);
  expect(resultLines(play(0.99))[3]).toBe("Timing: 10.0 ms early on average, scatter 0.0 ms");
  expect(resultLines(play())[3]).toBe("Timing: no presses to measure");
});

test("the report adds up the timing of all songs, with the open one", () => {
  const stats = createHitStats();
  expect(stats.lines(play())).toEqual(["Nothing played yet"]);
  stats.add(play(), "Ended early");
  expect(stats.lines(null)).toEqual(["Nothing played yet"]);
  stats.add(play(0.931, 2.07), "To the end");
  const lines = stats.lines(play(0.935, 1.995));
  expect(lines[0]).toContain("To the end: Hits: 2, Misses: 0");
  expect(lines[1]).toContain("Not over yet: Hits: 2");
  expect(lines).toContain("  -70 to -60 ms: 2");
  expect(lines).toContain("  -10 to 0 ms: 1");
  expect(lines).toContain("  60 to 70 ms: 1");
  expect(stats.lines(null)).toContain("  -70 to -60 ms: 1"); // The open one is not counted twice
});

test("the list of songs is limited, and says so (F-37)", () => {
  const stats = createHitStats();
  for (let i = 0; i < 60; i++) stats.add(play(1), "To the end");
  const lines = stats.lines(null);
  expect(lines.filter((line) => line.startsWith("To the end"))).toHaveLength(50);
  expect(lines).toContain("10 more were left out");
  expect(lines).toContain("  0 to 10 ms: 60");
});
