import { expect, test } from "vitest";
import { createResuming, placeInPicture } from "../../src/gameplay/resuming";

test("a song begins after three seconds of silence, also before its audio (F-4)", () => {
  expect(createResuming(-0.5).next).toEqual({ place: -0.5, from: -0.5, silence: 3, isResumed: false });
});

test("after a pause, it goes back one second, but not before its beginning (AC-8)", () => {
  const resuming = createResuming(0);
  resuming.pause(10);
  expect(resuming.next).toEqual({ place: 10, from: 9, silence: 0.5, isResumed: true });
  const early = createResuming(0);
  early.pause(0.4);
  expect(early.next).toMatchObject({ place: 0.4, from: 0 });
});

test("a pause in the silence before the song begins it anew", () => {
  const resuming = createResuming(0);
  resuming.pause(0);
  expect(resuming.next).toEqual({ place: 0, from: 0, silence: 3, isResumed: false });
});

test("a second pause before the place of the first, or right after it, goes back no further (AC-8)", () => {
  const resuming = createResuming(0);
  resuming.pause(10);
  resuming.pause(9.5);
  expect(resuming.next).toMatchObject({ place: 10, from: 9 });
  resuming.pause(10.1);
  expect(resuming.next).toMatchObject({ place: 10.1 });
  expect(resuming.next.from).toBeCloseTo(9.1);
});

test("the picture glides from the place of the pause to where the music begins, and then follows it (AC-8)", () => {
  const start = { place: 10, from: 9, silence: 0.5, isResumed: true };
  expect(placeInPicture(8.5, start)).toBeCloseTo(10);
  const places = [8.5, 8.6, 8.8, 9, 9.2].map((time) => placeInPicture(time, start));
  expect(places[3]).toBeCloseTo(9);
  expect(places[4]).toBeCloseTo(9.2);
  expect(places.slice(0, 4)).toEqual(places.slice(0, 4).toSorted((a, b) => b - a));
  expect(placeInPicture(-2, { place: 0, from: 0, silence: 3, isResumed: false })).toBe(-2);
});
