import { expect, test } from "vitest";
import { judgeSong, pictureFrom, songsInTest, spread, timingFrom } from "../../src/gameplay/calibration";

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
])("finds known delays within 5 ms (AC-12): %o", ({ sound, display, input, scatter }) => {
  const play = createPlayer(scatter);
  const songs = Array.from({ length: 5 }, () => ({ heard: play(sound + input), seen: play(display + input) }));
  const heard = songs.map((song) => song.heard);
  const seen = songs.map((song) => song.seen);
  expect(Math.abs(timingFrom(heard) - (sound + input))).toBeLessThanOrEqual(5);
  expect(Math.abs(pictureFrom(heard, seen) - Math.max(0, display - sound))).toBeLessThanOrEqual(5);
});

test("a player who strums earlier with pictures than with sound keeps the picture at zero (AC-12)", () => {
  expect(timingFrom([-41, -21, -29])).toBe(-29);
  expect(pictureFrom([-41, -21, -29], [-72, -72, -80])).toBe(0); // As in SPK-020
});

test("needs strums on 18 of 24 beats (AC-13)", () => {
  expect(judgeSong(beats.slice(0, 18), beats)).toEqual({ matched: 18, median: 0 });
  expect(judgeSong(beats.slice(0, 17), beats)).toEqual({ matched: 17, median: null });
  expect(judgeSong([], beats)).toEqual({ matched: 0, median: null });
});

test("a beat takes only its nearest strum, and strums far away do not count", () => {
  const three = beats.slice(0, 3);
  const strums = [2900 + 300, 2900 - 200, 2900 + 30, 2900 + 31, 3500 + 251, 4100 - 250, 3500 - 20];
  expect(judgeSong(strums, three)).toEqual({ matched: 3, median: -20 });
  expect(judgeSong(strums.slice(0, -1), three)).toEqual({ matched: 2, median: null });
});

test("two more songs follow if three differ by more than 30 ms (AC-13)", () => {
  expect(songsInTest([])).toBe(3);
  expect(songsInTest([0, 90])).toBe(3);
  expect(songsInTest([-40, -10, -25])).toBe(3);
  expect(songsInTest([-41, -10, -25])).toBe(5);
  expect(songsInTest([-41, -10, -25, -25, -25])).toBe(5);
  expect(spread([-41.5, -21.2, -28.8])).toBeCloseTo(20.3);
});
