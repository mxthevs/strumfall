import { expect, test } from "vitest";
import { readChart } from "../../src/formats/read-chart";
import { makeDenseSong, STEMS as stems } from "../../tests/pages/playing/dense-song";
import { judgeReport, type Kind } from "../checks/judge-report";

const good = `Audio
  Late pieces: 0, missing samples: 0

Song clock
  Error: median 0.05 ms, 99% below 2.00 ms, longest 9.00 ms, 30007 readings

Pauses
  Pauses: 0

Picture
  Time between frames: median 16.65 ms, 99% below 99.00 ms, longest 99.00 ms
  Last song, since its last change of resolution: 120.0 s, 59.5 frames per second, 99% below 24.95 ms
    Longer than 25 ms: 12, 6.0 in a minute
    Longest in the first two seconds after a start: 50.0 ms
  Changes of resolution: 0

Hits
  To the end: Hits: 70, Misses: 0, Wrong strums: 0
`;
const broken = (report: string, kind: Kind = "steady") => {
  return judgeReport(report, 70, kind).flatMap(({ what, holds }) => (holds ? [] : [what]));
};

test("a report exactly at the limits passes, and each limit is noticed alone", () => {
  expect(broken(good)).toEqual([]);
  for (const [from, to, what] of [
    ["Hits: 70, Misses: 0", "Hits: 69, Misses: 1", "all notes hit"],
    ["Pauses: 0", "Pauses: 1\n    At 1.0 s: the player", "no pause"],
    ["missing samples: 0", "missing samples: 3", "no late piece and no missing sample (N-4)"],
    ["99% below 2.00", "99% below 2.01", "99% of clock errors within 2 ms (N-3)"],
    ["59.5 frames", "59.4 frames", "60 frames per second"],
    ["99% below 24.95", "99% below 25.00", "99% of frames below 25 ms"],
    ["6.0 in a minute", "6.1 in a minute", "at most 6 late frames in a minute"],
    ["start: 50.0", "start: 50.1", "no gap above 50 ms at the start"],
  ] as const) {
    expect(good).toContain(from);
    expect(broken(good.replace(from, to))).toEqual([what]);
  }
});

test("a report without a song holds no limit, and slowed frames must lower only an automatic resolution", () => {
  expect(broken("")).toHaveLength(8);
  const slow = good.replace("59.5 frames", "20.0 frames");
  const lowered = slow.replace("resolution: 0", "resolution: 1");
  expect(broken(lowered, "slowed")).toEqual([]);
  expect(broken(slow, "slowed")).toEqual(["the resolution went down (AC-25)"]);
  expect(broken(slow, "slowed at a fixed step")).toEqual([]);
  expect(broken(lowered, "slowed at a fixed step")).toEqual(["the fixed step stayed (AC-25)"]);
});

test("the dense song is a readable chart with as many notes as it says", () => {
  const song = makeDenseSong(20);
  expect(stems).toHaveLength(8);
  expect(song.hits).toBe(100);
  expect(song.script.filter(([, ...keys]) => keys.includes("ArrowDown"))).toHaveLength(song.hits);
  const result = readChart("notes.chart", new TextEncoder().encode(song.chart), new Map());
  expect("chart" in result && result.chart.tracks[0]?.notes).toHaveLength(song.hits);
});
