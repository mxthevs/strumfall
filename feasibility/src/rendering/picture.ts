// A picture at a resolution that fits the computer (SPEC-004, ADR-0017).

import { chooseStep, createWatch, sizeOf, stepsWithin } from "../../../src/rendering/resolution";
import { RESOLUTION_STEPS, type ResolutionStep } from "../../../src/settings/resolution-steps";
import { median } from "../../../src/shared/median";
import type { PictureCode } from "./picture-codes";
import { openRenderer } from "./renderer";
import { createScreen } from "./screen";
import type { CreateView } from "./view";

/** What was measured for a place with this many pixels across. */
export type Measured = { width: number; height: ResolutionStep };
export type LoweredStep = { fromLines: ResolutionStep; toLines: ResolutionStep };

export type PictureWish = {
  /** A fixed step is never changed (F-6). */
  resolution: "automatic" | ResolutionStep;
  /** Of the place for the picture, in pixels of the display. */
  width: number;
  /** From an earlier song. With the same width, nothing is measured. */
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

const BATCH_MS = 60; // Waiting for the graphics chip costs time itself, so several frames share it
const MEASURE_MS = 300;
const MOST_IN_A_BATCH = 30;
const pause = () => new Promise((done) => setTimeout(done));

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
  let shown: Moment | null = null; // The last one of a song
  let isInSight = false; // Or the canvas shows a rehearsal
  let isOver = false; // Taken away, or given back
  let hasSaidTooSlow = false; // In this song
  let times: { height: ResolutionStep; ms: number }[] = [];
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
  function showInSong(moment: Moment) {
    show(moment);
    shown = moment;
    isInSight = true;
  }
  function rehearse(count: number) {
    isInSight = false;
    for (let i = 0; i < count; i++) show(view.rehearsal(rehearsed++));
    screen.finish();
  }
  function resize(next: ResolutionStep) {
    if (next === height) return;
    height = next;
    const size = sizeOf(next);
    screen.resize(size.width, size.height);
  }

  /** The usual milliseconds of a frame at full speed, without waiting for the display. */
  async function measureFrame(next: ResolutionStep, isStopped: () => boolean) {
    resize(next);
    rehearse(2); // The first ones also build what the new size needs
    const found: number[] = [];
    const begin = performance.now();
    let count = 2;
    while (performance.now() - begin < MEASURE_MS && !isStopped()) {
      const before = performance.now();
      rehearse(count);
      const took = performance.now() - before;
      found.push(took / count);
      count = Math.max(1, Math.min(MOST_IN_A_BATCH, Math.round((BATCH_MS * count) / Math.max(1, took))));
      await pause();
    }
    return median(found);
  }
  /** Null if it was stopped. */
  async function chooseFor(width: number, isStopped: () => boolean, measure: typeof measureFrame) {
    times = [];
    canvas.style.visibility = "hidden"; // Or the player would see what is drawn to measure
    try {
      const chosen = await chooseStep(stepsWithin(width), async (next) => {
        if (isStopped()) return 0; // Ends the search. Its result does not count
        const ms = await measure(next, isStopped);
        times.push({ height: next, ms });
        return ms;
      });
      return isStopped() ? null : chosen;
    } finally {
      canvas.style.visibility = "";
    }
  }

  async function prepareNow(
    { resolution, width, known, refreshHz, isPaused = false }: PictureWish,
    isStopped: () => boolean,
    measure: typeof measureFrame,
  ): Promise<Measured | null> {
    if (isStopped()) return null;
    let chosen = resolution === "automatic" ? null : resolution;
    let measured: Measured | null = null;
    if (chosen === null && known?.width === width) chosen = known.height;
    if (chosen === null) {
      const visibility = watchVisibility();
      const found = await chooseFor(width, isStopped, measure);
      if (isOver) return null;
      chosen = found ?? RESOLUTION_STEPS[0];
      if (found && !visibility.wasHidden()) measured = { width, height: found };
    }
    isFixed = resolution !== "automatic";
    const isReady = isPaused && isInSight && chosen === height;
    resize(chosen);
    if (!isReady) {
      rehearse(1);
      view.forget();
      if (isPaused && shown !== null) showInSong(shown); // Before the browser shows the rehearsal
    }
    watch = createWatch(refreshHz);
    if (!isPaused) hasSaidTooSlow = false;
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
    get times(): readonly { height: ResolutionStep; ms: number }[] {
      return times;
    },
    /**
     * Before a song, and before a paused one goes on: chooses the resolution, and draws everything once in it (F-4, F-8).
     * Gives what is worth keeping for the next song, or null. Asking again ends the one before. `measure` replaces the
     * measurement in tests.
     */
    prepare(wish: PictureWish, measure = measureFrame): Promise<Measured | null> {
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
      showInSong(moment);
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

/** A hidden page can be slowed down, so what is measured there may be wrong. */
function watchVisibility() {
  let hidden = document.hidden;
  const note = () => {
    hidden ||= document.hidden;
  };
  document.addEventListener("visibilitychange", note);
  return {
    /** Ends watching. */
    wasHidden() {
      document.removeEventListener("visibilitychange", note);
      return hidden;
    },
  };
}
