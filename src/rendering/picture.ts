// A picture at a resolution that fits the computer (SPEC-004, ADR-0017).

import type { GraphicsLevel } from "../settings/graphics-levels";
import { RESOLUTION_STEPS, type ResolutionStep } from "../settings/resolution-steps";
import { findStep, type MeasureStep, measureFrame, type StepTime } from "./measurement";
import type { PictureCode } from "./picture-codes";
import { openRenderer } from "./renderer";
import { createWatch, sizeOf } from "./resolution";
import { createScreen } from "./screen";
import type { CreateView } from "./view";

/** What was measured at this level, for a place with this many pixels across. */
export type Measured = { level: GraphicsLevel; width: number; height: ResolutionStep };
export type LoweredStep = { fromLines: ResolutionStep; toLines: ResolutionStep };

export type PictureWish = {
  /** A paused song keeps its own. */
  level: GraphicsLevel;
  /** A fixed step is never changed (F-6). */
  resolution: "automatic" | ResolutionStep;
  /** Of the place for the picture, in pixels of the display. */
  width: number;
  /** From an earlier song. With the same level and width, or in a paused song, nothing is measured. */
  known: Measured | null;
  /** Of the display. Null if it is unknown. */
  refreshHz: number | null;
  /** The last picture of a paused song stays in sight. */
  isPaused?: boolean;
};

export type PictureOptions<Moment> = {
  createView: CreateView<Moment>;
  /** After `picture-lost`, nothing is drawn any more, and a new picture needs a new canvas. */
  onProblem: (code: PictureCode, lowered?: LoweredStep) => void;
};

/** The step that needs no measurement, or null. During a song it stays, also in a window of another size (F-5). */
function settledStep({ level, resolution, width, known, isPaused }: PictureWish, current: ResolutionStep | null) {
  if (resolution !== "automatic") return resolution;
  if (isPaused) return current ?? known?.height ?? null;
  return known?.level === level && known.width === width ? known.height : null;
}

/** Null if the browser cannot draw it, which is then also reported. */
export function createPicture<Moment>(canvas: HTMLCanvasElement, { createView, onProblem }: PictureOptions<Moment>) {
  const renderer = openRenderer(canvas);
  if (!renderer) {
    onProblem("could-not-draw");
    return null;
  }
  const view = createView(renderer);
  const screen = createScreen(renderer, view.layers);
  let height: ResolutionStep | null = null; // Prepared for this one
  let isFixed = false;
  let watch = createWatch(null);
  let rehearsed = 0;
  let shown: Moment | null = null; // The last one of the song
  let isOver = false; // Taken away, or given back
  let hasSaidTooSlow = false; // In this song
  let times: readonly StepTime[] = [];
  let newest = 0; // Counts up with every start and stop of preparing, so that an older one ends early
  let preparing: Promise<unknown> = Promise.resolve();

  function onLost() {
    isOver = true;
    onProblem("picture-lost");
  }
  canvas.addEventListener("webglcontextlost", onLost);

  function show(moment: Moment) {
    view.show(moment);
    screen.draw();
  }
  function rehearse(count: number) {
    for (let i = 0; i < count; i++) show(view.rehearsal(rehearsed++));
    screen.finish();
  }
  function resize(next: ResolutionStep) {
    if (next === height) return;
    height = next;
    const size = sizeOf(next);
    screen.resize(size.width, size.height);
  }

  function setLevel(level: GraphicsLevel) {
    screen.setLevel(level);
    view.setLevel(level);
  }

  const measureHere: MeasureStep = (next, isStopped) => {
    resize(next);
    return measureFrame(rehearse, isStopped);
  };
  async function measureStep({ level, width }: PictureWish, isStopped: () => boolean, measure: MeasureStep) {
    const found = await findStep(canvas, width, { measure, isStopped });
    times = found?.times ?? [];
    return {
      height: found?.height ?? RESOLUTION_STEPS[0],
      measured: found?.isReliable ? { level, width, height: found.height } : null,
    };
  }

  /** Draws everything once, and leaves the picture of a paused song in sight. */
  function rehearseAll() {
    rehearse(1);
    view.forget();
    if (shown !== null) show(shown); // Before the browser shows the rehearsal
  }
  async function prepareNow(
    wish: PictureWish,
    isStopped: () => boolean,
    measure: MeasureStep,
  ): Promise<Measured | null> {
    if (isStopped()) return null;
    if (!wish.isPaused || height === null) setLevel(wish.level);
    isFixed = wish.resolution !== "automatic";
    const settled = settledStep(wish, height);
    const { height: next, measured } = settled
      ? { height: settled, measured: null }
      : await measureStep(wish, isStopped, measure);
    if (isOver) return null;
    if (!wish.isPaused) {
      shown = null; // It belongs to another song
      hasSaidTooSlow = false;
    }
    const isReady = shown !== null && next === height;
    resize(next);
    if (!isReady) rehearseAll();
    watch = createWatch(wish.refreshHz);
    return measured;
  }

  /** After frames were missed again and again. Null if nothing can be lowered. */
  function lower(): LoweredStep | null {
    watch.restart();
    const from = height;
    const to = from === null || isFixed ? undefined : RESOLUTION_STEPS[RESOLUTION_STEPS.indexOf(from) - 1];
    if (from === null || to === undefined) return null;
    resize(to);
    return { fromLines: from, toLines: to };
  }

  return {
    get height() {
      return height;
    },
    /** What the last measurement found. */
    get times() {
      return times;
    },
    /**
     * Before a song, and before a paused one goes on: chooses the resolution, and draws everything once in it (F-4, F-8).
     * Gives what is worth keeping for the next song, or null. Asking again ends the one before. `measure` replaces the
     * measurement in tests.
     */
    prepare(wish: PictureWish, measure = measureHere): Promise<Measured | null> {
      const mine = ++newest;
      const isStopped = () => isOver || mine !== newest;
      const result = preparing.then(() => prepareNow(wish, isStopped, measure));
      preparing = result.catch(() => {}); // Whoever asked gets the error
      return result;
    },
    /** The song was ended before it began. */
    stopPreparing() {
      newest++;
    },
    /** `frame` is the browser's time of the frame. Without one, it does not count for the resolution. */
    draw(moment: Moment, frame: number | null) {
      if (isOver) return;
      const isTooSlow = frame !== null && watch.isTooSlow(frame);
      const lowered = isTooSlow ? lower() : null; // Before drawing, or an empty picture would be shown
      show(moment);
      shown = moment;
      if (lowered) onProblem("resolution-lowered", lowered);
      else if (isTooSlow && height === RESOLUTION_STEPS[0] && !hasSaidTooSlow) {
        hasSaidTooSlow = true;
        onProblem("too-slow");
      }
    },
    dispose() {
      isOver = true;
      canvas.removeEventListener("webglcontextlost", onLost); // It is given back on purpose here
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
export type Picture<Moment> = NonNullable<ReturnType<typeof createPicture<Moment>>>;
