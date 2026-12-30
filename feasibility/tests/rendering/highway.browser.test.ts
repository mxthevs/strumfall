// The highway on a real canvas shows what the state says (SPEC-001, AC-23). How the picture behaves is tested in
// tests/rendering/ of the game.
import { afterEach, expect, test } from "vitest";
import type { Fret, Note } from "../../../src/chart/chart";
import { createPicture, type Picture } from "../../../src/rendering/picture";
import type { ResolutionStep } from "../../../src/settings/resolution-steps";
import { createHighway } from "../../src/rendering/highway/highway";
import { type HighwayMoment, type HighwaySong, toHighwaySong } from "../../src/rendering/highway/highway-state";
import type { Preferences } from "../../src/settings/preferences";

type Parts = Partial<HighwayMoment> & Partial<Pick<HighwaySong, "notes" | "stars" | "beats">>;

let picture: Picture<HighwayMoment> | null = null;
afterEach(() => {
  picture?.dispose();
  picture = null;
});
const note = (seconds: number, frets: Fret[], length = 0): Note => {
  return {
    tick: 0,
    seconds,
    type: "strum",
    frets: frets.map((fret) => ({ fret, end: { tick: 0, seconds: seconds + length } })),
  };
};
const momentOf = ({ notes = [], stars = [], beats = [], ...moment }: Parts): HighwayMoment => {
  const song = toHighwaySong({ notes, stars, beats });
  return { song, seconds: 10, verdicts: [], shownAt: [], held: [], continued: null, ...moment };
};

async function open(wish: { resolution?: Preferences["resolution"]; known?: ResolutionStep } = {}) {
  const canvas = document.createElement("canvas");
  picture = createPicture(canvas, { createView: createHighway, onProblem: () => {} });
  if (!picture) throw new Error("No WebGL 2");
  const { resolution = "automatic", known = 900 } = wish;
  await picture.prepare({ resolution, width: 1600, known: { width: 1600, height: known }, refreshHz: 60 });
  const gl = canvas.getContext("webgl2");
  if (!gl) throw new Error("No WebGL 2");
  /** The color at a place, from 0 to 1 across and from the top. Only right after drawing. */
  const at = (x: number, y: number) => {
    const color = new Uint8Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(
      Math.floor(x * canvas.width),
      Math.floor((1 - y) * canvas.height),
      1,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      color,
    );
    return [...color.slice(0, 3)] as [number, number, number];
  };
  const isEmpty = () => {
    const row = new Uint8Array(canvas.width * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return [0.2, 0.4, 0.6, 0.8].every((share) => {
      gl.readPixels(0, Math.floor(canvas.height * share), canvas.width, 1, gl.RGBA, gl.UNSIGNED_BYTE, row);
      return row.every((value, i) => i % 4 === 3 || value < 3);
    });
  };
  return { picture, canvas, at, isEmpty };
}

test("no frame of the highway is empty when the resolution goes down", { timeout: 60_000 }, async () => {
  const { picture, canvas, isEmpty } = await open({ known: 720 });
  expect(isEmpty()).toBe(false);
  let empty = 0;
  for (let i = 0; i < 14; i++) {
    picture.draw(momentOf({ seconds: i }), i * 300); // Three late frames in every second
    if (isEmpty()) empty++;
  }
  expect([canvas.width, canvas.height]).toEqual([960, 540]);
  expect(empty).toBe(0);
});

test("shows a note at its fret, a sustain above it, and nothing of a hit note", { timeout: 60_000 }, async () => {
  const { picture, at } = await open({ resolution: 540 });
  const green = { x: 0.34, y: 0.835 }; // Left of the middle of the green fret, on the body of a note
  const shown = (parts: Parts, { x, y } = green) => {
    picture.draw(momentOf(parts), null);
    picture.draw(momentOf(parts), null);
    return at(x, y);
  };
  const isGreen = ([r, g, b]: [number, number, number]) => g > 60 && g > 2 * r && g > 1.5 * b;
  const above = { x: 0.405, y: 0.5 };
  expect(isGreen(shown({ notes: [note(10, [1], 2)] }, above))).toBe(true);
  expect(isGreen(shown({ notes: [note(10, [1])] }, above))).toBe(false);
  expect(isGreen(shown({ notes: [note(10, [2], 2)] }, above))).toBe(false);
  expect(isGreen(shown({ notes: [note(10, [1], 2)], verdicts: ["missed"], shownAt: [10] }, above))).toBe(false);
});
