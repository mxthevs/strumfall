// The highway on a real canvas (SPEC-005). Places are given on the neck, in lanes, and found in the picture through the
// camera. How the picture behaves is tested in tests/rendering/picture.browser.test.ts.
import * as THREE from "three";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import type { Fret, Note, NoteType } from "../../../src/chart/chart";
import { FRETS } from "../../../src/chart/chart";
import { createCamera } from "../../../src/rendering/highway/camera";
import { createHighway } from "../../../src/rendering/highway/highway";
import {
  type HighwayMoment,
  type HighwaySong,
  SPEED,
  toHighwaySong,
} from "../../../src/rendering/highway/highway-state";
import { createPicture, type Picture, type PictureWish } from "../../../src/rendering/picture";
import { GRAPHICS_LEVELS } from "../../../src/settings/graphics-levels";
import { leaveOutDrawing } from "../leave-out-drawing";

type Color = [red: number, green: number, blue: number];
/** Of the lane x, the height y, and z along the neck, where the strikeline is 0. */
type Place = readonly [x: number, y: number, z: number];
/** Notes are given by how many seconds they are away. */
type Parts = Partial<HighwayMoment> & Partial<HighwaySong>;

const AWAY = 0.2; // Seconds, for a note that stands still in front of the strikeline
const NOTE_Z = -AWAY * SPEED;
const TYPES = ["strum", "hopo", "tap"] as const;
const camera = createCamera();

const note = (away: number, frets: readonly Fret[], type: NoteType = "strum", length = 0): Note => {
  const end = { tick: 0, seconds: away + length };
  return { tick: 0, seconds: away, type, frets: frets.map((fret) => ({ fret, end })) };
};
const later = (each: Note, now: number): Note => {
  const frets = each.frets.map(({ fret, end }) => ({ fret, end: { ...end, seconds: end.seconds + now } }));
  return { ...each, seconds: each.seconds + now, frets };
};

let picture: Picture<HighwayMoment>;
let canvas: HTMLCanvasElement;
let now = 0; // Goes on with every look, because effects follow the time of the song
// One picture for all tests, because building its shaders takes long without a graphics chip
beforeAll(() => {
  canvas = document.createElement("canvas");
  const opened = createPicture(canvas, { createView: createHighway, onProblem: () => {} });
  if (!opened) throw new Error("No WebGL 2");
  picture = opened;
});
/** Every fret goes down again, and no effect of the test before is left. */
beforeEach(async () => {
  leaveOutDrawing();
  await prepare();
  for (let i = 0; i < 20; i++) {
    now += 1;
    picture.draw(momentOf({}), null);
  }
  vi.restoreAllMocks();
});
afterEach(() => void vi.restoreAllMocks());
afterAll(() => picture.dispose());
const prepare = (wish: Partial<PictureWish> = {}) => {
  return picture.prepare({ level: "high", resolution: 540, width: 960, known: null, refreshHz: 60, ...wish });
};

function momentOf({ notes = [], stars = [], beats = [], isMirrored = false, isCalm = false, shownAt, ...rest }: Parts) {
  const song = toHighwaySong({ notes: notes.map((each) => later(each, now)), stars, beats, isMirrored, isCalm });
  const shown = shownAt?.map((away) => away + now) ?? [];
  return { song, seconds: now, verdicts: [], held: [], drops: new Map(), continued: null, ...rest, shownAt: shown };
}
/** Draws, a second later than before, and gives a reader for the colors. */
function look(parts: Parts = {}, goOn = 1) {
  now += goOn;
  picture.draw(momentOf(parts), null);
  const { width, height } = canvas;
  const pixels = new Uint8Array(width * height * 4);
  const gl = canvas.getContext("webgl2");
  gl?.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl?.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  const pixel = (across: number, up: number): Color => {
    const at = (Math.floor(up * height) * width + Math.floor(across * width)) * 4;
    return [pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + 2] ?? 0];
  };
  return {
    pixels,
    /** From 0 to 1, from the left and from below. */
    pixel,
    at([x, y, z]: Place) {
      const point = new THREE.Vector3(x, y, z).project(camera);
      return pixel((point.x + 1) / 2, (point.y + 1) / 2);
    },
  };
}
type Look = ReturnType<typeof look>;

const brightness = ([r, g, b]: Color) => r + g + b;
const distance = (one: Color, other: Color) => Math.max(...one.map((value, i) => Math.abs(value - (other[i] ?? 0))));
const colorfulness = (color: Color) => Math.max(...color) - Math.min(...color);
const difference = (one: Look, other: Look) => {
  return one.pixels.reduce((sum, value, i) => sum + Math.abs(value - (other.pixels[i] ?? 0)), 0);
};
/** On the neck around a note of the middle lane, from its side to its front. Behind, the note itself hides the neck. */
const around = (radius: number) => {
  return [0, 0.15, 0.3, 0.45, 0.55, 0.7, 0.85, 1].map((half): Place => {
    return [radius * Math.cos(half * Math.PI), 0, NOTE_Z + radius * Math.sin(half * Math.PI)];
  });
};
const CAP: Place = [0, 0.35, NOTE_Z];
/** Of a round note, between its cap and its edge, and away from the reflections of a calm one. */
const TOP: Place = [0.2, 0.24, NOTE_Z + 0.22];

const isGreen = ([r, g, b]: Color) => g > 60 && g > 1.5 * r && g > 1.5 * b;
const isOrange = ([r, g, b]: Color) => r > 120 && r > 1.3 * g && g > 1.5 * b;
const isYellow = ([r, g, b]: Color) => r > 90 && g > 70 && Math.min(r, g) > 2 * b;

test("each kind of note is told by its shape (AC-3)", { timeout: 60_000 }, () => {
  const isCalm = true; // So that only the kind makes a difference
  const empty = look({ isCalm });
  const shown = TYPES.map((type) => look({ notes: [note(AWAY, [3], type)], isCalm }));
  const [strum, hopo, tap] = shown as [Look, Look, Look];
  expect(brightness(hopo.at(CAP))).toBeGreaterThan(brightness(strum.at(CAP)) + 60);
  const clear: Place = [0.27, 0.06, NOTE_Z];
  expect(isYellow(strum.at(TOP))).toBe(true);
  expect(brightness(tap.at(clear))).toBeLessThan(0.8 * brightness(strum.at(clear)));
  // A line below the note is seen through a tap, and not through a strum
  const below = AWAY + 0.1 / SPEED; // Where the eye meets the neck behind that place
  const [aboveStrum, aboveTap] = (["strum", "tap"] as const).map((type) => {
    const parts = { notes: [note(AWAY, [3], type)], isCalm };
    const without = look(parts);
    return distance(look({ ...parts, beats: [{ seconds: now + below, isBar: true }] }, 0).at(clear), without.at(clear));
  });
  expect(aboveStrum).toBe(0);
  expect(aboveTap).toBeGreaterThan(8);
  // The corner that points to the player
  const corner: Place = [0.33, 0.05, NOTE_Z + 0.45];
  const stars = TYPES.map((type) => look({ notes: [note(AWAY, [3], type)], stars: [true], isCalm }));
  for (const [i, star] of stars.entries()) {
    expect(distance(star.at(corner), empty.at(corner)), TYPES[i]).toBeGreaterThan(40);
    expect(distance(shown[i]?.at(corner) ?? [0, 0, 0], empty.at(corner)), TYPES[i]).toBeLessThan(15);
  }
  const open = [false, true].flatMap((isStar) => {
    return TYPES.map((type) => look({ notes: [note(AWAY, [0], type)], stars: [isStar], isCalm }));
  });
  const all = [...shown, ...stars, ...open];
  for (const [i, one] of all.entries()) {
    for (const [j, other] of all.slice(0, i).entries()) {
      expect(difference(one, other), `${i} and ${j}`).toBeGreaterThan(3000);
    }
  }
});

test("no light leaves a note, but for the narrow edge of a star (AC-4)", { timeout: 60_000 }, () => {
  const empty = look();
  const strum = look({ notes: [note(AWAY, [3])] }, 0);
  const hopo = look({ notes: [note(AWAY, [3], "hopo")] }, 0);
  const star = look({ notes: [note(AWAY, [3], "hopo")], stars: [true] }, 0);
  for (const place of around(0.6)) expect(distance(hopo.at(place), strum.at(place))).toBeLessThan(5);
  for (const place of around(0.72)) expect(distance(star.at(place), empty.at(place))).toBeLessThan(5);
});

test("a missed note is gray, without a lamp and without a blue edge (AC-5)", { timeout: 60_000 }, () => {
  const cap = brightness(look({ notes: [note(AWAY, [3])] }).at(CAP));
  for (const isStar of [false, true]) {
    for (const type of TYPES) {
      const empty = look({ isCalm: true });
      const parts = { notes: [note(AWAY, [3], type)], stars: [isStar], isCalm: true };
      const missed = look({ ...parts, verdicts: ["missed"], shownAt: [0] }, 0);
      const name = `${type}, ${isStar}`;
      expect(brightness(missed.at(CAP)), name).toBeLessThan(cap + 40);
      for (const x of [-0.3, 0, 0.3]) {
        for (const z of [-0.2, 0, 0.2, 0.4]) {
          expect(colorfulness(missed.at([x, 0.2, NOTE_Z + z])), `${name}, ${x}, ${z}`).toBeLessThan(32);
        }
      }
      for (const place of around(0.66)) expect(distance(missed.at(place), empty.at(place)), name).toBeLessThan(8);
    }
  }
});

test("a sustain is seen up to its end, and a note on top of it keeps its color (AC-6)", {
  timeout: 60_000,
}, () => {
  const middle: Place = [-2, 0.1, NOTE_Z - 6];
  expect(isGreen(look({ notes: [note(AWAY, [1], "strum", 1)] }).at(middle))).toBe(true);
  expect(isGreen(look({ notes: [note(AWAY, [1], "strum", 0.2)] }).at(middle))).toBe(false);
  expect(isGreen(look({ notes: [note(AWAY, [1], "strum", 1)], verdicts: ["missed"], shownAt: [0] }).at(middle))).toBe(
    false,
  );
  const cap: Place = [-2, 0.35, NOTE_Z];
  const onTube = look({ notes: [note(0, [1], "strum", 2), note(AWAY, [1], "hopo")] });
  expect(Math.min(...onTube.at(cap))).toBeGreaterThan(180);
  expect(isYellow(look({ notes: [note(0, [0], "strum", 2), note(AWAY, [3])] }).at(TOP))).toBe(true);
});

const fretAt = (x: number): Place => [x, 0.25, 0];
const flameAt = (x: number): Place => [x, 0.8, 0];
const litFrets = (one: Look, other: Look) => {
  return FRETS.filter((lane) => distance(one.at(fretAt(lane - 3)), other.at(fretAt(lane - 3))) > 60);
};
/** The neck behind has no color. */
const litFlames = (one: Look) => FRETS.filter((lane) => colorfulness(one.at(flameAt(lane - 3))) > 40);

test("only the frets and flames that belong to a press or a hit are lit (AC-7)", { timeout: 60_000 }, () => {
  const parts = { isCalm: true }; // Sparks would be anywhere
  const idle = look(parts);
  const held = look({ ...parts, held: [false, true, false, true, false] });
  expect(litFrets(held, idle)).toEqual([2, 4]);
  expect(litFlames(held)).toEqual([]);
  look(parts);
  const hit = look({ ...parts, notes: [note(0, [2, 5])], verdicts: ["hit"], shownAt: [0] });
  expect(litFlames(hit)).toEqual([2, 5]);
  const open = look({ ...parts, notes: [note(0, [0])], verdicts: ["hit"], shownAt: [0] });
  expect(litFrets(open, idle)).toEqual([...FRETS]);
  expect(litFlames(open)).toEqual([...FRETS]);
});

test("a paused song stands still, also its effects (AC-7)", { timeout: 60_000 }, () => {
  const parts: Parts = { notes: [note(0, [2], "strum", 1)], verdicts: ["hit"], shownAt: [0], held: [false, true] };
  look(parts);
  const paused = look(parts, 0);
  expect(difference(look(parts, 0), paused)).toBe(0);
  expect(difference(look(parts, 0.05), paused)).toBeGreaterThan(0);
});

test("with reduced motion, only what is needed to play moves (AC-9)", { timeout: 60_000 }, () => {
  const inStage = [0.1, 0.3, 0.7, 0.9].flatMap((x) => [0.6, 0.75, 0.9].map((y) => [x, y] as const));
  const stage = (shown: Look) => inStage.map(([x, y]) => shown.pixel(x, y));
  const stars = TYPES.map((type, i) => note(AWAY, [(i * 2 + 1) as Fret], type));
  const parts: Parts = { notes: [...stars, note(0.5, [0], "hopo")], stars: [true, true, true, true] };
  // On solid parts of the notes, and on the bar of the open one
  const onNotes = (shown: Look) => {
    const bar = [-1.6, -0.8, 0.4, 1.2].map((x): Place => [x, 0.15, -0.5 * SPEED]);
    return [...bar, [-2.27, 0.2, NOTE_Z], [0.27, 0.2, NOTE_Z], [0, 0.35, NOTE_Z]].map((place) => {
      return shown.at(place as Place);
    });
  };
  const frets = (shown: Look) => FRETS.map((lane) => shown.at(fretAt(lane - 3)));
  const see = (shown: Look) => [...stage(shown), ...onNotes(shown), ...frets(shown)];
  const calm = look({ ...parts, isCalm: true });
  const laterCalm = look({ ...parts, isCalm: true }, 1.37);
  expect(see(laterCalm)).toEqual(see(calm));
  expect(difference(laterCalm, calm)).toBeGreaterThan(0); // The neck goes on
  const usual = look(parts);
  const laterUsual = look(parts, 1.37);
  expect(stage(laterUsual)).not.toEqual(stage(usual));
  expect(onNotes(laterUsual)).not.toEqual(onNotes(usual));
});

test("with reduced motion, no sparks fly, and a hit fades without flickering (AC-9)", { timeout: 60_000 }, async () => {
  const random = vi.spyOn(Math, "random");
  const at = (isCalm: boolean, since: number) => {
    return look({ notes: [note(-since, [3])], verdicts: ["hit"], shownAt: [-since], isCalm });
  };
  const flames = [0, 0.05, 0.1, 0.15].map((since) => brightness(at(true, since).at(flameAt(0))));
  expect(random).not.toHaveBeenCalled();
  expect(flames).toEqual(flames.toSorted((a, b) => b - a));
  expect(new Set(flames).size).toBe(4);
  await prepare(); // The hit counts as a new one again
  at(false, 0);
  expect(random).toHaveBeenCalled();
});

test("mirrored lanes hold everything of their fret (AC-10)", { timeout: 60_000 }, () => {
  const parts: Parts = { isMirrored: true, isCalm: true, held: [true] };
  const { at } = look({ ...parts, notes: [note(AWAY, [1, 5], "strum", 0.5)] });
  const top = (x: number): Place => [x + 0.2, 0.24, NOTE_Z + 0.22];
  expect([isGreen(at(top(2))), isOrange(at(top(-2)))]).toEqual([true, true]);
  expect([isGreen(at([2, 0.1, NOTE_Z - 3])), isOrange(at([-2, 0.1, NOTE_Z - 3]))]).toEqual([true, true]);
  expect(isGreen(at([2, 0.05, 0.44]))).toBe(true); // The ring of the fret
  const hit = look({ ...parts, notes: [note(0, [1])], verdicts: ["hit"], shownAt: [0] });
  expect(litFlames(hit)).toEqual([5]); // The place where orange usually is
});

test("each level leaves out its own parts (AC-8)", { timeout: 90_000 }, async () => {
  const samples = vi.spyOn(WebGL2RenderingContext.prototype, "renderbufferStorageMultisample");
  const seen: Record<string, unknown> = {};
  for (const level of GRAPHICS_LEVELS) {
    samples.mockClear();
    await prepare({ level });
    // The bright line of an open HOPO glows onto the neck in front of it
    const parts: Parts = { notes: [note(AWAY, [0], "hopo")] };
    const bright = look(parts);
    const dim = look({ ...parts, notes: [note(AWAY, [0], "strum")] }, 0);
    const beside: Place = [0.5, 0, NOTE_Z + 0.35];
    const isStageMoving = [0.1, 0.3, 0.7, 0.9].some((x) => {
      return distance(look({}, 0).pixel(x, 0.8), look({}, 1.7).pixel(x, 0.8)) > 0;
    });
    seen[level] = {
      isSmoothed: samples.mock.calls.some(([, count]) => count === 4),
      hasGlow: brightness(bright.at(beside)) > brightness(dim.at(beside)) + 2,
      isStageMoving,
    };
  }
  expect(seen).toEqual({
    low: { isSmoothed: false, hasGlow: false, isStageMoving: false },
    medium: { isSmoothed: false, hasGlow: true, isStageMoving: true },
    high: { isSmoothed: true, hasGlow: true, isStageMoving: true },
  });
});

test("nothing is built or sent once the highway is prepared, at any level (AC-13)", { timeout: 60_000 }, async () => {
  leaveOutDrawing();
  const gl = WebGL2RenderingContext.prototype;
  const work = (["linkProgram", "texImage2D", "texSubImage2D", "texStorage2D"] as const).map((name) => {
    return vi.spyOn(gl, name);
  });
  for (const level of GRAPHICS_LEVELS) {
    await prepare({ level });
    for (const spy of work) spy.mockClear();
    for (const isStar of [false, true]) {
      for (const type of TYPES) {
        const notes = [note(-0.01, [0, 1], type, 1), note(AWAY, [2], type, 1), note(0.5, [0], type, 1)];
        now += 1;
        const beats = [{ seconds: now + AWAY, isBar: true }];
        const verdicts = ["hit", "missed"] as const;
        picture.draw(
          momentOf({ notes, beats, stars: [isStar, isStar, isStar], verdicts, shownAt: [0, 0], held: [true] }),
          null,
        );
      }
    }
    for (const spy of work) expect(spy, `${level}, ${spy.getMockName()}`).not.toHaveBeenCalled();
  }
});

test("no frame is empty when the resolution goes down", { timeout: 60_000 }, async () => {
  await prepare({ resolution: "automatic", width: 1600, known: { level: "high", width: 1600, height: 720 } });
  const isEmpty = (shown: Look) => [0.2, 0.4, 0.6, 0.8].every((up) => brightness(shown.pixel(0.5, up)) < 9);
  let empty = 0;
  for (let i = 0; i < 9; i++) {
    picture.draw(momentOf({}), i * 300); // Three late frames in every second
    if (i >= 7 && isEmpty(look({}, 0))) empty++;
  }
  expect(canvas.height).toBe(540);
  expect(empty).toBe(0);
});

test("nothing of the preparation is left in the first frame, also with reduced motion", {
  timeout: 60_000,
}, async () => {
  await prepare();
  const first = look({ isCalm: true });
  look({}, 0); // Sends the sparks, which reduced motion leaves out
  expect(difference(look({ isCalm: true }, 0), first)).toBe(0);
});
