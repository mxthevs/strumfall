import { expect, test } from "vitest";
import { judgeSong, median, noCalibration, spread, toCalibration, toValues } from "../../src/settings/calibration";

const beats = Array.from({ length: 24 }, (_, i) => 2900 + i * 600);
/** Repeatable, and spread like a person's strums. */
function createPlayer(scatter: number) {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const normal = () => Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random());
  return (delay: number) => {
    return (
      judgeSong(
        beats.map((beat) => beat + delay + scatter * normal()),
        beats,
      ).median ?? Number.NaN
    );
  };
}

test.each([
  { sound: 70, display: 25, input: 12, scatter: 8 },
  { sound: 5, display: 90, input: 12, scatter: 8 },
  { sound: 0, display: 0, input: 0, scatter: 0 },
  { sound: 10, display: 60, input: 20, scatter: 12 },
])("finds known delays within 5 ms (AC-15): %o", ({ sound, display, input, scatter }) => {
  const play = createPlayer(scatter);
  const songs = Array.from({ length: 5 }, () => ({ heard: play(sound + input), seen: play(display + input) }));
  const values = toValues(
    songs.map(({ heard }) => heard),
    songs.map(({ seen }) => seen),
  );
  expect(Math.abs(values.sound - (sound + input))).toBeLessThanOrEqual(5);
  expect(Math.abs(values.picture - Math.max(0, display - sound))).toBeLessThanOrEqual(5);
});

test("a player who strums earlier with pictures than with sound keeps the picture at zero (AC-15)", () => {
  expect(toValues([-41, -21, -29], [-72, -72, -80])).toEqual({ sound: -29, picture: 0 }); // As in SPK-020
});

test("needs strums on 18 of 24 beats (F-27)", () => {
  expect(judgeSong(beats.slice(0, 18), beats)).toMatchObject({ matched: 18, isEnough: true });
  expect(judgeSong(beats.slice(0, 17), beats)).toMatchObject({ matched: 17, isEnough: false });
  expect(judgeSong([], beats)).toEqual({ matched: 0, isEnough: false, median: null, scatter: null });
});

test("a beat takes only its nearest strum, and strums far away do not count", () => {
  const strums = [2900 + 300, 2900 - 200, 2900 + 30, 2900 + 31, 3500 + 251, 4100 - 250];
  expect(judgeSong(strums, beats)).toMatchObject({ matched: 2, median: -110 });
  expect(judgeSong([2910, 3530], beats)).toMatchObject({ median: 20, scatter: 10 });
});

test("median and spread", () => {
  expect(median([5])).toBe(5);
  expect(median([30, -10, 20])).toBe(20);
  expect(median([1, 10, 2, 4])).toBe(3);
  expect(spread([-41.5, -21.2, -28.8])).toBeCloseTo(20.3);
});

test("damaged saved values are zeros (F-29)", () => {
  expect(toCalibration({ sound: -40.5, picture: -3, more: 1 })).toEqual({ sound: -40.5, picture: -3 });
  for (const saved of [
    undefined,
    null,
    5,
    "x",
    {},
    { sound: 1 },
    { sound: "1", picture: 0 },
    { sound: Number.NaN, picture: 0 },
  ]) {
    expect(toCalibration(saved)).toEqual(noCalibration);
  }
});
