import { expect, test } from "vitest";
import type { Fret, Note } from "../../src/chart/chart";
import { createAttempt } from "../../src/gameplay/attempt";

const note = (seconds: number, fret: Fret = 0, length = 0): Note => {
  return { tick: 0, seconds, type: "strum", frets: [{ fret, end: { tick: 0, seconds: seconds + length } }] };
};
const none = { sound: 0, picture: 0 };
const strum = { kind: "strum" } as const;

test("a positive delay moves the notes to later in the audio (F-13)", () => {
  for (const [delay, heard, hits] of [
    [200, 1.2, 1],
    [200, 1, 0],
    [-200, 0.8, 1],
    [-200, 1, 0],
  ] as const) {
    const attempt = createAttempt([note(1)], delay);
    attempt.start(0, none, []);
    attempt.press(strum, heard);
    expect(attempt.state.hits).toBe(hits);
    expect(attempt.drawn(1 + delay / 1000)).toBeCloseTo(1);
  }
});

test("the calibration moves presses back and draws notes earlier (F-28)", () => {
  const attempt = createAttempt([note(1)], 0);
  attempt.start(0, { sound: 100, picture: 40 }, []);
  attempt.press(strum, 1.13);
  expect(attempt.timing()?.averageSeconds).toBeCloseTo(0.03);
  expect(attempt.drawn(0.96)).toBeCloseTo(1);
  const early = createAttempt([note(1)], 0);
  early.start(0, { sound: -100, picture: 0 }, []);
  early.press(strum, 0.9);
  expect(early.timing()?.averageSeconds).toBeCloseTo(0);
});

test("the average leaves out presses that were corrected with another value (SPEC-009, F-18)", () => {
  const attempt = createAttempt([note(1), note(3), note(5)], 0);
  attempt.start(0, none, []);
  attempt.press(strum, 0.95);
  attempt.start(2, { sound: -50, picture: 0 }, []);
  expect(attempt.timing()).toBeNull();
  attempt.press(strum, 2.96);
  attempt.start(4, { sound: -50, picture: 0 }, []);
  attempt.press(strum, 4.96);
  expect(attempt.timing()?.averageSeconds).toBeCloseTo(0.01);
  expect(attempt.state.hits).toBe(3);
});

test("a note is missed only when no corrected press can still arrive (F-22)", () => {
  const attempt = createAttempt([note(1)], 0);
  attempt.start(0, { sound: 100, picture: 0 }, []);
  attempt.update(1.21); // 1.0 + 0.1 of calibration + 0.07 of window + 0.05 for a late arrival, less 0.01
  expect(attempt.state.misses).toBe(0);
  expect(attempt.end).toBeCloseTo(1.22);
  attempt.update(1.23);
  expect(attempt.state.misses).toBe(1);
});

test("begins before the audio if a note does, and ends after the last sustain", () => {
  expect(createAttempt([note(0.5), note(2, 1, 3)], -900).begin).toBeCloseTo(-0.4);
  expect(createAttempt([note(0.5)], 0).begin).toBe(0);
  const attempt = createAttempt([note(0.5), note(2, 1, 3)], -900);
  attempt.start(0, { sound: -50, picture: 0 }, []);
  expect(attempt.end).toBeCloseTo(4.22);
});

test("goes on after a pause: presses count from its place, and only the frets are taken over before (F-16)", () => {
  const attempt = createAttempt([note(1, 1), note(1.5, 2), { ...note(2, 3), type: "tap" }], 0);
  attempt.start(0, none, [true]);
  attempt.press(strum, 1);
  attempt.update(1.45);
  // Paused at 1.45, inside the window of the second note, and the frets changed meanwhile
  attempt.start(1.45, none, [false, true]);
  attempt.update(0.45);
  for (const at of [0.5, 1, 1.44]) attempt.press(strum, at);
  expect(attempt.state).toEqual({ combo: 1, hits: 1, misses: 0, wrongStrums: 0 });
  attempt.press(strum, 1.46);
  expect(attempt.state).toEqual({ combo: 2, hits: 2, misses: 0, wrongStrums: 0 });
  attempt.press(strum, 1.7); // Wrong as always
  attempt.update(1.9);
  expect(attempt.state).toEqual({ combo: 0, hits: 2, misses: 0, wrongStrums: 1 });
  // Paused right before the tap: its fret goes down too early to hit, but it is down
  attempt.start(1.98, none, []);
  attempt.press({ kind: "fret down", fret: 3 }, 1.97);
  attempt.update(1.99);
  expect(attempt.state.hits).toBe(2);
  attempt.press(strum, 2);
  expect(attempt.state.hits).toBe(3);
});

test("remembers when each verdict was first shown", () => {
  const attempt = createAttempt([note(1), note(2)], 0);
  attempt.start(0, { sound: 0, picture: 20 }, []);
  attempt.press(strum, 1.01);
  expect(attempt.shownAt).toEqual([]);
  attempt.update(1.02);
  attempt.update(1.03);
  expect(attempt.shownAt).toEqual([1.04]);
  expect(attempt.verdicts).toEqual(["hit"]);
});

test("hits from before a pause are not shown again when the song goes back", () => {
  const attempt = createAttempt([note(1), note(2)], 0);
  attempt.start(0, { sound: 0, picture: 20 }, []);
  expect(attempt.continued).toBeNull();
  attempt.press(strum, 1.01);
  attempt.update(1.02);
  attempt.start(1.5, { sound: 0, picture: 20 }, []);
  expect(attempt.continued).toEqual({ seconds: 1.52, judged: 1 });
  expect(attempt.shownAt).toEqual([Number.NEGATIVE_INFINITY]);
  attempt.press(strum, 2);
  attempt.update(2);
  expect(attempt.shownAt[1]).toBeCloseTo(2.02);
});

test("a part without notes begins and ends", () => {
  const attempt = createAttempt([], 0);
  attempt.start(0, none, []);
  attempt.press(strum, 1);
  attempt.finish();
  expect(attempt.begin).toBe(0);
  expect(attempt.state).toEqual({ combo: 0, hits: 0, misses: 0, wrongStrums: 0 });
});

test("frets that are down at the start hit nothing by themselves", () => {
  const attempt = createAttempt([{ ...note(0.05, 1), type: "tap" }], 0);
  attempt.start(0, none, [true]);
  expect(attempt.state.hits).toBe(0);
});

/** A green sustain from 1 to 4 seconds, hit at 1. */
function playSustain() {
  const attempt = createAttempt([note(1, 1, 3)], 0);
  attempt.start(0, { sound: 0, picture: 20 }, [true]);
  attempt.press(strum, 1);
  attempt.update(1.1);
  return attempt;
}

test("a sustain that was let go is shown from the frame that knows it, and not again after a pause", () => {
  const attempt = playSustain();
  attempt.press({ kind: "fret up", fret: 1 }, 2);
  attempt.update(2.05);
  expect(attempt.drops.size).toBe(0); // The fret can still come back in time
  attempt.update(2.1);
  expect(attempt.drops.get(0)).toEqual([{ fret: 1, shownAt: 2.12 }]);
  attempt.start(2.5, none, []);
  expect(attempt.drops.get(0)).toEqual([{ fret: 1, shownAt: Number.NEGATIVE_INFINITY }]);
});

test("a sustain goes on after a pause if its fret is down at the place of the pause (SPEC-009, F-17)", () => {
  const isLost = (press: (attempt: ReturnType<typeof playSustain>) => void, held: boolean[]) => {
    const attempt = playSustain();
    attempt.start(2, none, held);
    press(attempt);
    attempt.update(2.2);
    return attempt.drops.size > 0;
  };
  expect(isLost(() => {}, [true])).toBe(false);
  expect(isLost((attempt) => attempt.press({ kind: "fret down", fret: 1 }, 1.8), [])).toBe(false);
  expect(isLost((attempt) => attempt.press({ kind: "fret down", fret: 1 }, 2.02), [])).toBe(false);
  expect(isLost((attempt) => attempt.press({ kind: "fret down", fret: 1 }, 2.1), [])).toBe(true);
  expect(isLost((attempt) => attempt.press({ kind: "fret up", fret: 1 }, 1.8), [true])).toBe(true);
});
