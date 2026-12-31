// What the highway draws, without drawing it (SPEC-005).
import { expect, test } from "vitest";
import type { Fret, Note, NoteType } from "../../../src/chart/chart";
import {
  FAR_END,
  type HighwayMoment,
  type HighwaySong,
  highwayState,
  NEAR_END,
  SPEED,
  toHighwaySong,
} from "../../../src/rendering/highway/highway-state";

type Parts = Partial<HighwayMoment> & Partial<HighwaySong>;

const note = (seconds: number, frets: Fret[], type: NoteType = "strum", length = 0): Note => {
  return {
    tick: 0,
    seconds,
    type,
    frets: frets.map((fret) => ({ fret, end: { tick: 0, seconds: seconds + length } })),
  };
};
const stateOf = ({ notes = [], stars = [], beats = [], isMirrored = false, ...moment }: Parts) => {
  const song = toHighwaySong({ notes, stars, beats, isMirrored });
  return highwayState({
    song,
    seconds: 10,
    verdicts: [],
    shownAt: [],
    held: [],
    drops: new Map(),
    continued: null,
    ...moment,
  });
};

test("a note is at the strikeline at its time, and comes from the far end", () => {
  const places = (seconds: number) => stateOf({ seconds, notes: [note(10, [1])] }).notes.map(({ z }) => z);
  expect(places(10)).toEqual([0]);
  expect(places(9)).toEqual([-SPEED]);
  expect(places(10.1)[0]).toBeCloseTo(0.1 * SPEED);
  expect(places(10 - FAR_END / SPEED - 0.01)).toEqual([]);
  expect(places(10 + NEAR_END / SPEED + 0.01)).toEqual([]);
});

test("each fret of a chord is drawn, with the kind of the note", () => {
  const { notes } = stateOf({
    notes: [note(10.5, [2, 4]), note(11, [0], "hopo"), note(11.5, [5], "tap", 0.5)],
    stars: [false, true, false],
  });
  expect(notes.map(({ lane }) => lane)).toEqual([2, 4, 0, 5]);
  expect(notes.map(({ type }) => type)).toEqual(["strum", "strum", "hopo", "tap"]);
  expect(notes.map(({ isStar }) => isStar)).toEqual([false, false, true, false]);
  expect(notes.map(({ length }) => length)).toEqual([0, 0, 0, SPEED / 2]);
});

test("a hit note leaves, also an early one, and a missed one stays", () => {
  const judged = (verdict: "hit" | "missed", at: number) => {
    return stateOf({ notes: [note(at, [3])], verdicts: [verdict], shownAt: [10] }).notes;
  };
  for (const at of [9.95, 10, 10.05]) expect(judged("hit", at)).toEqual([]);
  expect(judged("missed", 9.95)).toMatchObject([{ lane: 3, isGray: true, isHit: false }]);
});

test("a played sustain begins at the strikeline, and burns while its fret is down", () => {
  const sustain = (scene: Parts) => {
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
  expect(notes[0]?.length).toBeCloseTo(1.5 * SPEED);
  expect(burning).toEqual([false, true, false, false, false, false]);
  expect(sustain({ held: [] }).burning).not.toContain(true);
  expect(sustain({ seconds: 12 }).notes).toEqual([]);
  // Hit a little early, it is still on its way
  expect(sustain({ seconds: 9.95, shownAt: [9.95] })).toMatchObject({
    notes: [{ z: expect.closeTo(-0.05 * SPEED), length: 2 * SPEED }],
    burning: Array(6).fill(false),
  });
  const missed = sustain({ verdicts: ["missed"] });
  expect(missed.notes).toMatchObject([{ z: 0.5 * SPEED, length: 2 * SPEED, isGray: true }]);
  expect(missed.burning).not.toContain(true);
  expect(sustain({ notes: [note(10, [0], "strum", 2)], held: [] }).burning[0]).toBe(true);
});

test("a hit lights its own lanes from the moment when it is judged, and an open note all of them", () => {
  const power = (scene: Parts) => {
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
    { z: expect.closeTo(0.1 * SPEED), isBar: false },
    { z: -0.5 * SPEED, isBar: false },
    { z: -SPEED, isBar: true },
  ]);
});

test("after a pause, hit notes come back in gray, missed ones do not, and a sustain keeps its rest (F-16)", () => {
  const scene = {
    notes: [note(9.4, [3]), note(9.5, [2]), note(9.6, [1], "strum", 3), note(10.5, [4])],
    verdicts: ["missed", "hit", "hit"] as const,
    shownAt: Array(3).fill(Number.NEGATIVE_INFINITY),
    held: [true],
    continued: { seconds: 10, judged: 3 },
  };
  const back = stateOf({ ...scene, seconds: 9 });
  const z = (seconds: number) => expect.closeTo((9 - seconds) * SPEED);
  const length = (seconds: number) => expect.closeTo(seconds * SPEED);
  expect(back.notes).toMatchObject([
    { lane: 2, z: z(9.5), length: 0, isGray: true, isHit: false },
    { lane: 1, z: z(9.6), length: length(0.4), isGray: true, isHit: false },
    { lane: 1, z: z(10), length: length(2.6), isGray: false, isHit: true },
    { lane: 4, z: z(10.5), isGray: false },
  ]);
  for (const seconds of [9, 9.55, 9.9]) {
    const { burning, flames } = stateOf({ ...scene, seconds });
    expect(burning).not.toContain(true);
    expect(Math.max(...flames.map(({ power }) => power))).toBe(0);
  }
  expect(stateOf({ ...scene, seconds: 10.2 }).burning[1]).toBe(true);
  // The gray ones leave like all others, and a note that is missed after the pause stays in sight as always
  const later = stateOf({ ...scene, verdicts: ["missed", "hit", "hit", "missed"] as const, seconds: 10.6 });
  expect(later.notes).toMatchObject([
    { lane: 1, isHit: true },
    { lane: 4, isGray: true },
  ]);
});

test("the work for a frame does not grow with the song (N-2)", () => {
  // Counts how many notes and beats are looked at, because a measured time would depend on the computer
  const looked = (count: number) => {
    let reads = 0;
    const counting = <Item extends object>(items: Item[]) => {
      return new Proxy(items, {
        get(target, key, receiver) {
          if (typeof key === "string" && /^\d+$/.test(key)) reads++;
          return Reflect.get(target, key, receiver);
        },
      });
    };
    const notes = Array.from({ length: count }, (_, i) => note(i / 8, [1]));
    const beats = Array.from({ length: count }, (_, i) => ({ seconds: i / 8, isBar: false }));
    const song = { ...toHighwaySong({ notes, stars: [], beats }), notes: counting(notes), beats: counting(beats) };
    const verdicts = Array(count - 40).fill("hit");
    const seconds = (count - 40) / 8;
    const state = highwayState({
      song,
      seconds,
      verdicts,
      shownAt: verdicts.map(() => 0),
      held: [],
      drops: new Map(),
      continued: null,
    });
    expect(state.notes.length).toBeGreaterThan(10);
    return reads;
  };
  expect(looked(100_000)).toBeLessThan(looked(100) + 40);
});

test("a long sustain stays in sight although later notes are over", () => {
  const { notes } = stateOf({ seconds: 20, notes: [note(1, [1], "strum", 30), note(2, [2]), note(20.5, [3])] });
  expect(notes.map(({ lane }) => lane)).toEqual([1, 3]);
});

test("mirrored, green is on the right and orange on the left, in the same colors (AC-10)", () => {
  const notes = [note(10.5, [0, 1, 2, 3, 4, 5], "strum", 1)];
  const placed = (isMirrored: boolean) => stateOf({ notes, isMirrored }).notes.map(({ lane, x }) => [lane, x]);
  expect(placed(false).slice(1)).toEqual([
    [1, -2],
    [2, -1],
    [3, 0],
    [4, 1],
    [5, 2],
  ]);
  expect(placed(true)).toEqual(placed(false).map(([lane, x = 0]) => [lane, 0 - x]));
});

test("only the time counts for the place, and not the tempo (AC-1)", () => {
  const beats = [10, 10.5, 10.75, 10.875].map((seconds) => ({ seconds, isBar: false })); // Twice as fast each time
  const notes = [0, 0.5, 0.75, 0.875].map((later, i) => ({ ...note(10 + later, [1]), tick: i * 192 }));
  const state = stateOf({ notes, beats });
  expect(state.notes.map(({ z }) => z)).toEqual(
    [0, -0.5 * SPEED, -0.75 * SPEED, -0.875 * SPEED].map((z) => z || expect.closeTo(0)),
  );
  expect(state.beats.map(({ z }) => z)).toEqual(state.notes.map(({ z }) => z));
});

test("a hit that is shown long after its note still has all of its flames", () => {
  // Large corrections of the calibration add up, for example with wireless headphones
  const late = { notes: [note(9, [2]), note(9.1, [0])], verdicts: ["hit", "hit"] as const, shownAt: [9.6, 9.6] };
  const { notes, flames, isLifted } = stateOf({ ...late, seconds: 9.6 });
  expect(notes).toEqual([]);
  expect(flames[2]?.power).toBeGreaterThan(1);
  expect(isLifted).toBe(true);
  expect(stateOf({ ...late, seconds: 9.9 }).flames.some(({ power }) => power > 0)).toBe(false);
});

test("a sustain that was let go leaves in gray, only on its lane, and without a flame (SPEC-009, F-14)", () => {
  const scene = {
    notes: [note(10, [1, 3], "strum", 2)],
    verdicts: ["hit" as const],
    shownAt: [10],
    held: [false, false, true],
  };
  const drops = new Map([[0, [{ fret: 1 as Fret, shownAt: 10.5 }]]]);
  const { notes, burning } = stateOf({ ...scene, seconds: 10.6, drops });
  const [lost, played] = notes;
  expect(lost).toMatchObject({ lane: 1, isGray: true, isHit: true });
  expect(lost?.z).toBeCloseTo(0.1 * SPEED);
  expect(lost?.length).toBeCloseTo(1.5 * SPEED);
  expect(played).toMatchObject({ lane: 3, isGray: false, z: 0 });
  expect(burning).toEqual([false, false, false, true, false, false]);

  const before = new Map([[0, [{ fret: 1 as Fret, shownAt: Number.NEGATIVE_INFINITY }]]]);
  const again = stateOf({ ...scene, seconds: 10, drops: before, continued: { seconds: 11, judged: 1 } });
  const ofLane = again.notes.filter(({ lane }) => lane === 1);
  expect(ofLane).toMatchObject([{ isGray: true, length: 2 * SPEED }]);
});
