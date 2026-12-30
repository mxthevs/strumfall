import { expect, test } from "vitest";
import { readChart } from "../../src/formats/read-chart";
import { chart, midi, note, track } from "./build-files";

const NOTES = 100_000;
/** Natural hammer-ons at 480 ticks in a beat, because a forced strum is only asked about for those. */
const NEAR = 160;
const ini = new Map<string, string>();

const each = <T>(build: (i: number) => T) => Array.from({ length: NOTES }, (_, i) => build(i));
const inMidi = (...markers: number[]) => {
  return midi([track("PART GUITAR", ...each((i) => [96 + (i % 5), ...markers].flatMap((key) => note(i * NEAR, key))))]);
};
const inChart = (...markers: number[]) => {
  const body = each((i) => [i % 5, ...markers].map((kind) => `${i * 192} = N ${kind} 0`).join("\n")).join("\n");
  return new TextEncoder().encode(chart({ ExpertSingle: body }));
};

/** The shortest of several, because other work of the computer can only make a reading longer. */
function shortestTime(name: string, bytes: Uint8Array): number {
  const times = Array.from({ length: 4 }, () => {
    const begin = performance.now();
    const result = readChart(name, bytes, ini);
    const time = performance.now() - begin;
    expect("chart" in result && result.chart.tracks[0]?.notes).toHaveLength(NOTES);
    return time;
  });
  return Math.min(...times);
}

test.each([
  { name: "notes.mid", marker: 101, build: inMidi },
  { name: "notes.mid", marker: 102, build: inMidi },
  { name: "notes.mid", marker: 104, build: inMidi },
  { name: "notes.chart", marker: 6, build: inChart },
])(
  "marker $marker on each note does not hold up reading $name (AC-6)",
  ({ name, marker, build }) => {
    expect(shortestTime(name, build(marker)) / shortestTime(name, build())).toBeLessThan(4);
  },
  60_000,
);
