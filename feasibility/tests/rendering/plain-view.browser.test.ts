import { expect, test } from "vitest";
import type { Fret, Note, NoteType } from "../../../src/chart/chart";
import { colors, drawPlainView, type PlainScene, strikeline, travelSeconds } from "../../src/rendering/plain-view";

const width = 500;
const height = 400;
const line = strikeline * height;
const note = (seconds: number, frets: Fret[], type: NoteType = "strum", length = 0): Note => {
  return {
    tick: 0,
    seconds,
    type,
    frets: frets.map((fret) => ({ fret, end: { tick: 0, seconds: seconds + length } })),
  };
};
function draw(scene: Partial<PlainScene>) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width, height });
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("No canvas");
  drawPlainView(pen, { seconds: 10, notes: [], verdicts: [], shownAt: [], held: [], ...scene });
  return (x: number, y: number) => {
    return `#${[...pen.getImageData(x, y, 1, 1).data.slice(0, 3)].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
  };
}
const [green, red, yellow, blue, orange] = colors.frets;
const middle = (fret: number) => (fret - 0.5) * 100;

test("a note is at the strikeline at its time, and moves down evenly", () => {
  expect(draw({ notes: [note(10, [1])] })(middle(1), line)).toBe(green);
  const half = draw({ notes: [note(10 + travelSeconds / 2, [2])] });
  expect(half(middle(2), line / 2)).toBe(red);
  expect(half(middle(2), line)).toBe(colors.line);
  expect(half(middle(1), line / 2)).toBe(colors.back);
  expect(draw({ notes: [note(10.1, [2])] })(middle(2), line - (0.1 / travelSeconds) * line)).toBe(red); // Later is higher
});

test("chords, open notes, HOPOs, and taps look different", () => {
  const at = line / 2;
  const seconds = 10 + travelSeconds / 2;
  const chord = draw({ notes: [note(seconds, [3, 5])] });
  expect([3, 4, 5].map((fret) => chord(middle(fret), at))).toEqual([yellow, colors.back, orange]);
  const open = draw({ notes: [note(seconds, [0])] });
  expect([1, 5].map((fret) => open(middle(fret), at))).toEqual([colors.open, colors.open]);
  for (const [type, center] of [
    ["hopo", colors.line],
    ["tap", colors.back],
  ] as const) {
    const kind = draw({ notes: [note(seconds, [4], type)] });
    expect(kind(middle(4), at)).toBe(center);
    expect(kind(middle(4), at - 6)).toBe(blue);
  }
});

test("sustains, held frets, hits, and misses", () => {
  const sustain = draw({ notes: [note(10, [1], "strum", 0.75)] });
  expect(sustain(middle(1), line * 0.7)).toBe(green);
  expect(sustain(middle(1), line * 0.4)).toBe(colors.back);
  const held = draw({ held: [false, true] });
  expect([1, 2].map((fret) => held(middle(fret), line + 17))).toEqual([colors.back, red]);
  const played = draw({
    seconds: 10.05,
    notes: [note(10, [1]), note(10, [3])],
    verdicts: ["hit", "missed"],
    shownAt: [10, 10],
  });
  expect(played(middle(1), line - 10)).toBe(colors.line);
  expect(played(middle(3), line + (0.05 / travelSeconds) * line)).toBe(colors.missed);
  const flash = (seconds: number, shownAt: number) => {
    return draw({ seconds, notes: [note(10, [1])], verdicts: ["hit"], shownAt: [shownAt] })(middle(1), line - 10);
  };
  expect(flash(10.2, 10)).toBe(colors.back);
  expect(flash(10.2, 10.15)).toBe(colors.line); // A late hit lights up when it is judged
  expect(flash(9, 10)).toBe(colors.back); // In the countdown after a pause
});
