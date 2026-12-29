// Finds the largest step that this computer can draw at 60 frames per second (SPEC-004, F-4).
import type { ResolutionStep } from "../settings/resolution-steps";
import { median } from "../shared/median";
import { chooseStep, stepsWithin } from "./resolution";

const BATCH_MS = 60; // Waiting for the graphics chip costs time itself, so several frames share it
const MEASURE_MS = 300;
const MOST_IN_A_BATCH = 30;

const pause = () => new Promise((done) => setTimeout(done));

export type StepTime = { height: ResolutionStep; ms: number };
export type MeasureStep = (height: ResolutionStep, isStopped: () => boolean) => Promise<number>;

/** Gives the usual milliseconds of a frame at full speed. `draw` draws so many frames and waits until they are done. */
export async function measureFrame(draw: (count: number) => void, isStopped: () => boolean): Promise<number> {
  draw(2); // The first ones also build what a new size needs
  const found: number[] = [];
  const begin = performance.now();
  let count = 2;
  while (performance.now() - begin < MEASURE_MS && !isStopped()) {
    const before = performance.now();
    draw(count);
    const took = performance.now() - before;
    found.push(took / count);
    count = Math.max(1, Math.min(MOST_IN_A_BATCH, Math.round((BATCH_MS * count) / Math.max(1, took))));
    await pause();
  }
  return median(found);
}

/** A hidden page can be slowed down, so what is measured there may be wrong. */
function watchVisibility() {
  let wasHidden = document.hidden;
  const note = () => {
    wasHidden ||= document.hidden;
  };
  document.addEventListener("visibilitychange", note);
  return () => {
    document.removeEventListener("visibilitychange", note);
    return wasHidden;
  };
}

/** For a place with this many pixels across. The canvas is out of sight meanwhile. Null if it was stopped. */
export async function findStep(
  canvas: HTMLCanvasElement,
  width: number,
  { measure, isStopped }: { measure: MeasureStep; isStopped: () => boolean },
) {
  const times: StepTime[] = [];
  const endWatching = watchVisibility();
  canvas.style.visibility = "hidden";
  try {
    const height = await chooseStep(stepsWithin(width), async (next) => {
      if (isStopped()) return 0; // Ends the search, whose result does not count
      const ms = await measure(next, isStopped);
      times.push({ height: next, ms });
      return ms;
    });
    return isStopped() ? null : { height, times, isReliable: !endWatching() };
  } finally {
    endWatching();
    canvas.style.visibility = "";
  }
}
