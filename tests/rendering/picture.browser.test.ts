// The picture on a real canvas with a synthetic scene (SPEC-004). The times of the frames are made up, so a slow
// computer changes nothing.
import { afterEach, expect, test, vi } from "vitest";
import { createPicture, type Measured, type Picture, type PictureWish } from "../../src/rendering/picture";
import type { ResolutionStep } from "../../src/settings/resolution-steps";
import { leaveOutDrawing } from "./leave-out-drawing";
import { createTestView, type TestMoment } from "./test-view";

const SLOW = 300; // Milliseconds between frames: three late ones in every second

const open: Picture<TestMoment>[] = [];
afterEach(() => {
  for (const picture of open.splice(0)) picture.dispose();
  vi.restoreAllMocks();
});

function openPicture() {
  const canvas = document.createElement("canvas");
  const problems: unknown[] = [];
  const picture = createPicture(canvas, {
    createView: createTestView,
    onProblem: (code, lowered) => problems.push(lowered ? [code, lowered.fromLines, lowered.toLines] : code),
  });
  const gl = canvas.getContext("webgl2");
  if (!picture || !gl) throw new Error("No WebGL 2");
  open.push(picture);
  /** Every pixel, only right after drawing. */
  const look = () => {
    const pixels = new Uint8Array(canvas.width * canvas.height * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return pixels;
  };
  return { picture, canvas, gl, problems, look };
}

const wish = (parts: Partial<PictureWish> = {}): PictureWish => {
  return { level: "high", resolution: "automatic", width: 1600, known: null, refreshHz: 60, ...parts };
};
const known = (height: ResolutionStep): Measured => ({ level: "high", width: 1600, height });
const difference = (one: Uint8Array, other: Uint8Array) => {
  return one.reduce((sum, value, i) => sum + Math.abs(value - (other[i] ?? 0)), 0) / one.length;
};

test("missed frames lower the resolution by one step, and no frame is empty (AC-2, AC-3)", async () => {
  leaveOutDrawing();
  const { picture, canvas, problems, look } = openPicture();
  await picture.prepare(wish({ known: known(720) }));
  const sizes: number[] = [];
  let darkest = 255;
  for (let i = 0; i < 9; i++) {
    const isNearChange = i >= 7; // Only these are really drawn, because each takes long without a graphics chip
    if (isNearChange) vi.restoreAllMocks();
    picture.draw({ seconds: i / 10 }, i * SLOW);
    sizes.push(canvas.height);
    if (!isNearChange) continue;
    darkest = Math.min(darkest, difference(look(), new Uint8Array(canvas.width * canvas.height * 4)));
  }
  expect(sizes).toEqual([720, 720, 720, 720, 720, 720, 720, 720, 540]);
  expect(problems).toEqual([["resolution-lowered", 720, 540]]);
  expect(darkest).toBeGreaterThan(70); // A black picture has 64, from the pixels that hide what is behind
});

test("the resolution never goes up during a song, and the lowest one is reported once (AC-2, AC-10)", async () => {
  leaveOutDrawing();
  const { picture, canvas, problems } = openPicture();
  await picture.prepare(wish({ known: known(900) }));
  let now = 0;
  const play = (frames: number, gap: number) => {
    for (let i = 0; i < frames; i++) {
      picture.draw({ seconds: now / 1000 }, now);
      now += gap;
    }
  };
  play(60, SLOW);
  const expected = [["resolution-lowered", 900, 720], ["resolution-lowered", 720, 540], "too-slow"];
  expect(problems).toEqual(expected);
  play(600, 1000 / 60);
  expect(canvas.height).toBe(540);
  await picture.prepare(wish({ known: known(540), isPaused: true }));
  play(60, SLOW);
  expect(problems).toEqual(expected); // Still the same song
  await picture.prepare(wish({ known: known(540) }));
  play(60, SLOW);
  expect(problems).toEqual([...expected, "too-slow"]);
});

test("a fixed step stays, whatever is missed, and nothing is measured (AC-4)", async () => {
  leaveOutDrawing();
  const { picture, canvas, problems } = openPicture();
  const measure = vi.fn(async () => 1);
  expect(await picture.prepare(wish({ resolution: 720 }), measure)).toBeNull();
  for (let i = 0; i < 40; i++) picture.draw({ seconds: i }, i * SLOW);
  expect(canvas.height).toBe(720);
  expect(problems).toEqual([]);
  expect(measure).not.toHaveBeenCalled();
});

test("a pause is never a missed frame (F-10)", async () => {
  leaveOutDrawing();
  const { picture, problems } = openPicture();
  await picture.prepare(wish({ known: known(720) }));
  for (let i = 0; i < 6; i++) {
    for (let frame = 0; frame < 3; frame++) picture.draw({ seconds: i }, i * 60_000 + frame * SLOW);
    await picture.prepare(wish({ known: known(720), isPaused: true }));
  }
  expect(problems).toEqual([]);
});

/** A computer that is fast enough up to 720 lines. */
const upTo720 = async (height: ResolutionStep) => (height < 900 ? 5 : 14);

test("measures only for another width, and gives what is worth keeping (AC-5)", async () => {
  leaveOutDrawing();
  const { picture, canvas } = openPicture();
  const measure = vi.fn(upTo720);
  const found = await picture.prepare(wish(), measure);
  expect(found).toEqual(known(720));
  expect(canvas.height).toBe(720);
  expect(picture.times.map(({ height }) => height)).toContain(720);
  measure.mockClear();
  expect(await picture.prepare(wish({ known: found }), measure)).toBeNull();
  expect(measure).not.toHaveBeenCalled();
  expect(await picture.prepare(wish({ known: found, width: 1280 }), measure)).toEqual({
    level: "high",
    width: 1280,
    height: 720,
  });
  expect(measure).toHaveBeenCalled();
});

test("the real measurement gives a step that fits, and hides what it draws (AC-1)", { timeout: 60_000 }, async () => {
  const { picture, canvas, gl } = openPicture();
  const visibilities: string[] = [];
  const { readPixels } = gl;
  // Called after every batch of frames, to wait for the graphics chip
  vi.spyOn(gl, "readPixels").mockImplementation((...values: unknown[]) => {
    visibilities.push(canvas.style.visibility);
    Reflect.apply(readPixels, gl, values);
  });
  const found = await picture.prepare(wish({ width: 1280 }));
  expect(visibilities.length).toBeGreaterThan(2);
  expect(new Set(visibilities.slice(0, -1))).toEqual(new Set(["hidden"])); // The last one is the rehearsal
  expect(canvas.style.visibility).toBe("");
  expect([540, 720]).toContain(found?.height);
  for (const { ms } of picture.times) expect(ms).toBeGreaterThan(0);
});

test("what a hidden page measures is used but not kept", async () => {
  leaveOutDrawing();
  const { picture, canvas } = openPicture();
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  expect(await picture.prepare(wish(), upTo720)).toBeNull();
  expect(canvas.height).toBe(720);
});

test("ending a song stops its preparation, and the next one waits for that", async () => {
  leaveOutDrawing();
  const { picture, canvas } = openPicture();
  const steps: string[] = [];
  let finishFirst = () => {};
  const first = picture.prepare(wish(), async () => {
    steps.push("first begins");
    await new Promise<void>((done) => {
      finishFirst = done;
    });
    steps.push("first ends");
    return 1;
  });
  await vi.waitFor(() => expect(steps).toEqual(["first begins"]));
  picture.stopPreparing();
  const second = picture.prepare(wish(), async (height) => {
    steps.push("second");
    return upTo720(height);
  });
  finishFirst();
  expect(await first).toBeNull();
  expect(await second).toEqual(known(720));
  expect(steps.slice(0, 3)).toEqual(["first begins", "first ends", "second"]); // The first one measured nothing more
  expect(canvas.height).toBe(720);
});

test("the first frame of a song needs nothing new from the graphics chip (AC-6)", async () => {
  const { picture, gl } = openPicture();
  await picture.prepare(wish({ known: known(540) }));
  const work = (["compileShader", "linkProgram", "texImage2D", "texSubImage2D", "texStorage2D"] as const).map(
    (name) => {
      return vi.spyOn(gl, name);
    },
  );
  picture.draw({ seconds: 1, hasEverything: true }, null);
  for (const call of work) expect(call).not.toHaveBeenCalled();
});

test("a paused song stays in sight, also at another step (AC-7)", async () => {
  const { picture, look } = openPicture();
  const paused = { seconds: 2 };
  await picture.prepare(wish({ resolution: 540 }));
  picture.draw(paused, null);
  // Read before the browser shows anything, because preparing without a measurement never waits for it
  await picture.prepare(wish({ resolution: 720, isPaused: true }));
  expect(picture.height).toBe(720);
  const kept = look();
  picture.draw(paused, null);
  expect(difference(kept, look())).toBe(0);
  await picture.prepare(wish({ resolution: 720 }));
  expect(difference(kept, look())).toBeGreaterThan(1); // A rehearsal
});

test("a paused song keeps its step and stays in sight, also in a window of another size (AC-2, AC-7)", async () => {
  leaveOutDrawing();
  const { picture, canvas, problems } = openPicture();
  await picture.prepare(wish({ known: known(720) }));
  for (let i = 0; i < 9; i++) picture.draw({ seconds: i }, i * SLOW);
  expect(problems).toEqual([["resolution-lowered", 720, 540]]);
  const measure = vi.fn(async () => 1);
  const inFullScreen = wish({ width: 2560, known: known(540), isPaused: true });
  expect(await picture.prepare(inFullScreen, measure)).toBeNull();
  expect(canvas.height).toBe(540);
  expect(measure).not.toHaveBeenCalled();
  const next = openPicture(); // After the first one was taken away
  await next.picture.prepare(inFullScreen, measure);
  expect(next.canvas.height).toBe(540);
  expect(measure).not.toHaveBeenCalled();
});

test("a browser without WebGL 2 is reported, and nothing is thrown (AC-8)", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.spyOn(console, "error").mockImplementation(() => {}); // By Three.js, only in development
  const onProblem = vi.fn();
  const canvas = document.createElement("canvas");
  expect(createPicture(canvas, { createView: createTestView, onProblem })).toBeNull();
  expect(onProblem.mock.calls).toEqual([["could-not-draw"]]);
});

test("a picture that is taken away is reported once, and a new one shows the same (AC-9)", async () => {
  const { picture, gl, canvas, problems, look } = openPicture();
  await picture.prepare(wish({ resolution: 540 }));
  picture.draw({ seconds: 2 }, 0);
  const before = look();
  const lost = new Promise((done) => canvas.addEventListener("webglcontextlost", done));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  await lost;
  const calls = vi.spyOn(gl, "drawElements");
  for (let i = 1; i < 40; i++) picture.draw({ seconds: 2 }, i * SLOW);
  expect(await picture.prepare(wish(), upTo720)).toBeNull();
  expect(calls).not.toHaveBeenCalled();
  expect(problems).toEqual(["picture-lost"]);
  const next = openPicture();
  await next.picture.prepare(wish({ resolution: 540 }));
  next.picture.draw({ seconds: 2 }, 0);
  expect(difference(before, next.look())).toBe(0);
});

test("a picture that is taken away while it measures gives nothing to keep (AC-9)", async () => {
  leaveOutDrawing();
  const { picture, gl, canvas, problems } = openPicture();
  const lost = new Promise((done) => canvas.addEventListener("webglcontextlost", done));
  const loseNow = async () => {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    await lost;
    return 1;
  };
  expect(await picture.prepare(wish(), loseNow)).toBeNull();
  expect(problems).toEqual(["picture-lost"]);
});

test("closed pictures leave no WebGL context and no animation behind (AC-11)", async () => {
  leaveOutDrawing();
  const frames = vi.spyOn(globalThis, "requestAnimationFrame");
  const closed: WebGL2RenderingContext[] = [];
  const reported: unknown[] = [];
  for (let i = 0; i < 20; i++) {
    const { picture, gl, problems } = openPicture();
    await picture.prepare(wish({ resolution: 540 }));
    picture.draw({ seconds: i }, 0);
    picture.dispose();
    open.pop();
    closed.push(gl);
    reported.push(...problems);
  }
  await vi.waitFor(() => expect(closed.every((gl) => gl.isContextLost())).toBe(true));
  expect(reported).toEqual([]);
  expect(frames).not.toHaveBeenCalled();
});

test("a scene that cannot be drawn is an error, and not only a line in the console", async () => {
  const { picture } = openPicture();
  const { shaderSource } = WebGL2RenderingContext.prototype;
  vi.spyOn(WebGL2RenderingContext.prototype, "shaderSource").mockImplementation(function (
    this: WebGL2RenderingContext,
    shader,
    text,
  ) {
    shaderSource.call(this, shader, `${text}\nbroken`);
  });
  await expect(picture.prepare(wish({ resolution: 540 }))).rejects.toThrow("A shader could not be built");
});

test("another level is measured again, and the same one is not (SPEC-005, AC-8)", async () => {
  leaveOutDrawing();
  const { picture } = openPicture();
  const measure = vi.fn(async () => 1);
  const before = known(900);
  expect(await picture.prepare(wish({ known: before }), measure)).toBeNull();
  expect(measure).not.toHaveBeenCalled();
  const found = await picture.prepare(wish({ level: "medium", known: before }), measure);
  expect(measure).toHaveBeenCalled();
  expect(found).toMatchObject({ level: "medium", width: 1600 });
});
