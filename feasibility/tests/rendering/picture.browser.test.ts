// The highway on a real canvas: AC-25, and that it shows what the state says (AC-23). The times of the frames are made
// up, so a slow computer changes nothing.
import { afterEach, expect, test, vi } from "vitest";
import type { ResolutionStep } from "../../../src/settings/resolution-steps";
import type { Fret, Note } from "../../src/chart/chart";
import type { HighwayScene } from "../../src/rendering/highway-state";
import { createPicture, type Picture } from "../../src/rendering/picture";
import type { Preferences } from "../../src/settings/preferences";

let picture: Picture | null = null;
afterEach(() => {
  picture?.dispose();
  picture = null;
  vi.restoreAllMocks();
});
const note = (seconds: number, frets: Fret[], length = 0): Note => {
  return {
    tick: 0,
    seconds,
    type: "strum",
    frets: frets.map((fret) => ({ fret, end: { tick: 0, seconds: seconds + length } })),
  };
};
/** For tests of anything but the picture, because drawing is slow without a graphics chip. */
function leaveOutDrawing() {
  const drawing = ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"] as const;
  for (const name of [...drawing, "blitFramebuffer", "clear"] as const) {
    vi.spyOn(WebGL2RenderingContext.prototype, name).mockImplementation(() => {});
  }
}
const scene = (parts: Partial<HighwayScene> = {}): HighwayScene => {
  return {
    seconds: 10,
    notes: [],
    verdicts: [],
    shownAt: [],
    held: [],
    stars: [],
    beats: [],
    continued: null,
    ...parts,
  };
};

async function open(wish: { resolution?: Preferences["resolution"]; known?: ResolutionStep } = {}) {
  const canvas = document.createElement("canvas");
  picture = createPicture(canvas, () => {});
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

/** Three late frames in every second. */
const slow = 300;

test("missed frames lower the resolution, and no frame is empty (AC-25)", { timeout: 60_000 }, async () => {
  const { picture, canvas, isEmpty } = await open({ known: 720 });
  expect(isEmpty()).toBe(false);
  const changes: unknown[] = [];
  let empty = 0;
  for (let i = 0; i < 14; i++) {
    const change = picture.draw(scene({ seconds: i }), i * slow);
    if (change) changes.push(change);
    if (isEmpty()) empty++;
  }
  expect(changes).toEqual([{ seconds: 8, from: 720, to: 540 }]);
  expect([canvas.width, canvas.height]).toEqual([960, 540]);
  expect(empty).toBe(0);
});

test("the resolution goes down one step at a time, and never up (AC-25)", async () => {
  const { picture, canvas } = await open({ known: 900 });
  leaveOutDrawing();
  const heights = [canvas.height];
  let now = 0;
  const play = (frames: number, gap: number) => {
    for (let i = 0; i < frames; i++) {
      const change = picture.draw(scene({ seconds: now / 1000 }), now);
      if (change) expect(change.from).toBe(heights.at(-1));
      if (canvas.height !== heights.at(-1)) heights.push(canvas.height);
      now += gap;
    }
  };
  play(100, slow);
  expect(heights).toEqual([900, 720, 540]);
  play(600, 1000 / 60);
  expect(heights).toHaveLength(3);
});

test("a fixed step stays, whatever is missed (AC-25)", async () => {
  leaveOutDrawing();
  const { picture, canvas } = await open({ resolution: 720 });
  for (let i = 0; i < 40; i++) expect(picture.draw(scene(), i * 100)).toBeNull();
  expect(canvas.height).toBe(720);
});

test("measures only if this place for the picture is new, and then keeps what it found", async () => {
  leaveOutDrawing();
  const canvas = document.createElement("canvas");
  picture = createPicture(canvas, () => {});
  const asked: ResolutionStep[] = [];
  const measure = async (height: ResolutionStep) => {
    asked.push(height);
    return height < 900 ? 5 : 14;
  };
  const wish = { resolution: "automatic" as const, width: 1600, known: null, refreshHz: 60 };
  const found = await picture.prepare(wish, measure);
  expect(found).toEqual({ width: 1600, height: 720 });
  expect(canvas.height).toBe(720);
  asked.length = 0;
  expect(await picture.prepare({ ...wish, known: found }, measure)).toBeNull();
  expect(await picture.prepare({ ...wish, resolution: 540 }, measure)).toBeNull();
  expect(asked).toEqual([]);
  expect(canvas.height).toBe(540);
  expect(await picture.prepare({ ...wish, width: 1280, known: found }, measure)).toEqual({ width: 1280, height: 720 });
});

test("shows a note at its fret, a sustain above it, and nothing of a hit note", { timeout: 60_000 }, async () => {
  const { picture, at } = await open({ resolution: 540 });
  const green = { x: 0.34, y: 0.835 }; // Left of the middle of the green fret, on the body of a note
  const shown = (parts: Partial<HighwayScene>, { x, y } = green) => {
    picture.draw(scene(parts), null);
    picture.draw(scene(parts), null);
    return at(x, y);
  };
  const isGreen = ([r, g, b]: [number, number, number]) => g > 60 && g > 2 * r && g > 1.5 * b;
  const above = { x: 0.405, y: 0.5 };
  expect(isGreen(shown({ notes: [note(10, [1], 2)] }, above))).toBe(true);
  expect(isGreen(shown({ notes: [note(10, [1])] }, above))).toBe(false);
  expect(isGreen(shown({ notes: [note(10, [2], 2)] }, above))).toBe(false);
  expect(isGreen(shown({ notes: [note(10, [1], 2)], verdicts: ["missed"], shownAt: [10] }, above))).toBe(false);
});

test("a paused song stays in sight, also at another step", { timeout: 60_000 }, async () => {
  const { picture, at } = await open({ resolution: 540 });
  const paused = scene({ notes: [note(10, [5], 2)] });
  const look = () => Array.from({ length: 40 }, (_, i) => at((i + 0.5) / 40, 0.5)).flat();
  const difference = (one: number[], other: number[]) => {
    return one.reduce((sum, value, i) => sum + Math.abs(value - (other[i] ?? 0)), 0) / one.length;
  };
  picture.draw(paused, null);
  const wish = { width: 1600, known: null, refreshHz: 60 };
  // Read before the browser shows anything: up to its first pause, preparing does everything at once
  void picture.prepare({ ...wish, resolution: 720, isPaused: true });
  expect(picture.height).toBe(720);
  const kept = look();
  picture.draw(paused, null);
  const expected = look();
  void picture.prepare({ ...wish, resolution: 720 });
  const rehearsed = difference(look(), expected);
  expect(rehearsed).toBeGreaterThan(5);
  expect(difference(kept, expected)).toBeLessThan(rehearsed / 10);
});
