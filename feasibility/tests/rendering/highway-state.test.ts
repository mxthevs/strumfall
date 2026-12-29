// What the highway draws, without drawing it (SPEC-001, AC-23).
import { expect, test } from "vitest";
import type { Fret, Note, NoteType } from "../../src/chart/chart";
import { farEnd, type HighwayScene, highwayState, nearEnd, speed } from "../../src/rendering/highway-state";

const note = (seconds: number, frets: Fret[], type: NoteType = "strum", length = 0): Note => {
  return {
    tick: 0,
    seconds,
    type,
    frets: frets.map((fret) => ({ fret, end: { tick: 0, seconds: seconds + length } })),
  };
};
const stateOf = (scene: Partial<HighwayScene>) => {
  return highwayState({
    seconds: 10,
    notes: [],
    verdicts: [],
    shownAt: [],
    held: [],
    stars: [],
    beats: [],
    continued: null,
    ...scene,
  });
};

test("a note is at the strikeline at its time, and comes from the far end", () => {
  const places = (seconds: number) => stateOf({ seconds, notes: [note(10, [1])] }).notes.map(({ z }) => z);
  expect(places(10)).toEqual([0]);
  expect(places(9)).toEqual([-speed]);
  expect(places(10.1)[0]).toBeCloseTo(0.1 * speed);
  expect(places(10 - farEnd / speed - 0.01)).toEqual([]);
  expect(places(10 + nearEnd / speed + 0.01)).toEqual([]);
});

test("each fret of a chord is drawn, with the kind of the note", () => {
  const { notes } = stateOf({
    notes: [note(10.5, [2, 4]), note(11, [0], "hopo"), note(11.5, [5], "tap", 0.5)],
    stars: [false, true, false],
  });
  expect(notes.map(({ lane }) => lane)).toEqual([2, 4, 0, 5]);
  expect(notes.map(({ needsStrum }) => needsStrum)).toEqual([true, true, false, false]);
  expect(notes.map(({ isTap }) => isTap)).toEqual([false, false, false, true]);
  expect(notes.map(({ isStar }) => isStar)).toEqual([false, false, true, false]);
  expect(notes.map(({ length }) => length)).toEqual([0, 0, 0, speed / 2]);
});

test("a hit note leaves, also an early one, and a missed one stays", () => {
  const judged = (verdict: "hit" | "missed", at: number) => {
    return stateOf({ notes: [note(at, [3])], verdicts: [verdict], shownAt: [10] }).notes;
  };
  for (const at of [9.95, 10, 10.05]) expect(judged("hit", at)).toEqual([]);
  expect(judged("missed", 9.95)).toMatchObject([{ lane: 3, isMissed: true, isHit: false }]);
});

test("a played sustain begins at the strikeline, and burns while its fret is down", () => {
  const sustain = (scene: Partial<HighwayScene>) => {
    return stateOf({
      seconds: 10.5,
      notes: [note(10, [1], "strum", 2)],
      verdicts: ["hit"],
      shownAt: [10],
      held: [true],
      ...scene,
    });
  };
  const { notes, burning } = sustain({});
  expect(notes).toMatchObject([{ z: 0, isHit: true }]);
  expect(notes[0]?.length).toBeCloseTo(1.5 * speed);
  expect(burning).toEqual([false, true, false, false, false, false]);
  expect(sustain({ held: [] }).burning).not.toContain(true);
  expect(sustain({ seconds: 12 }).notes).toEqual([]);
  // Hit a little early, it is still on its way
  expect(sustain({ seconds: 9.95, shownAt: [9.95] })).toMatchObject({
    notes: [{ z: expect.closeTo(-0.05 * speed), length: 2 * speed }],
    burning: Array(6).fill(false),
  });
  const missed = sustain({ verdicts: ["missed"] });
  expect(missed.notes).toMatchObject([{ z: 0.5 * speed, length: 2 * speed, isMissed: true }]);
  expect(missed.burning).not.toContain(true);
  expect(sustain({ notes: [note(10, [0], "strum", 2)], held: [] }).burning[0]).toBe(true);
});

test("a hit lights its own lanes from the moment when it is judged, and an open note all of them", () => {
  const power = (scene: Partial<HighwayScene>) => {
    return stateOf({ verdicts: ["hit"], shownAt: [10], ...scene }).flames.map((flame) => flame.power);
  };
  const chord = power({ notes: [note(10, [2, 4])] });
  expect(chord.map((each) => each > 0)).toEqual([false, false, true, false, true, false]);
  expect(power({ seconds: 10.1, notes: [note(10, [2])] })[2]).toBeLessThan(chord[2] ?? 0);
  for (const seconds of [9.9, 10.3]) expect(Math.max(...power({ seconds, notes: [note(10, [2])] }))).toBe(0);
  expect(Math.max(...power({ notes: [note(10, [2])], verdicts: ["missed"] }))).toBe(0);
  const open = stateOf({ notes: [note(10, [0])], verdicts: ["hit"], shownAt: [10] });
  expect(open.isLifted).toBe(true);
  expect(open.flames.every((flame) => flame.isOpen && flame.power > 0)).toBe(true);
  expect(stateOf({ seconds: 10.2, notes: [note(10, [0])], verdicts: ["hit"], shownAt: [10] }).isLifted).toBe(false);
});

test("only the beats on the neck are drawn", () => {
  const beats = [5, 9.9, 10.5, 11, 20].map((seconds) => ({ seconds, isBar: seconds === 11 }));
  expect(stateOf({ beats }).beats).toEqual([
    { z: expect.closeTo(0.1 * speed), isBar: false },
    { z: -0.5 * speed, isBar: false },
    { z: -speed, isBar: true },
  ]);
});

test("in the countdown after a pause, notes from before it are over, and a sustain keeps its rest (F-16)", () => {
  const sustain = note(9, [1], "strum", 3);
  const coming = note(10.5, [4]);
  const scene = {
    notes: [note(8.5, [3]), note(8.8, [2]), sustain, coming],
    verdicts: ["missed", "hit", "hit"] as const,
    shownAt: Array(3).fill(Number.NEGATIVE_INFINITY),
    held: [true],
    continued: { seconds: 10, judged: 3 },
  };
  const back = stateOf({ ...scene, seconds: 8.5 });
  expect(back.notes).toMatchObject([
    { lane: 1, z: expect.closeTo(-1.5 * speed), length: 2 * speed },
    { lane: 4, z: expect.closeTo(-2 * speed) },
  ]);
  expect(back.burning).not.toContain(true);
  expect(stateOf({ ...scene, seconds: 9.5 }).burning).not.toContain(true);
  expect(Math.max(...back.flames.map(({ power }) => power))).toBe(0);
  expect(stateOf({ ...scene, seconds: 10.2 }).burning[1]).toBe(true);
  // A note that is missed after the pause stays in sight as always
  const missed = { ...scene, verdicts: ["missed", "hit", "hit", "missed"] as const, seconds: 10.6 };
  expect(stateOf(missed).notes).toMatchObject([{ lane: 1 }, { lane: 4, isMissed: true }]);
});
