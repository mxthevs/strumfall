// Which resolution the highway is drawn at (SPEC-001, F-33; ADR-0017). Nothing here needs a browser. The steps, the
// reserve, and what counts as repeated are proposals until the owner approves them.
import type { Step } from "../settings/preferences";
import { steps } from "../settings/preferences";

export type Size = { width: number; height: Step };
export const sizeOf = (height: Step): Size => ({ width: Math.round((height * 16) / 9), height });

/** Of the time that a frame may take at 60 frames per second. The rest is for what the measurement does not see. */
export const reserve = 0.75;
const allowedMs = (1000 / 60) * reserve;

/** The steps that are not larger than the place for the picture, which is in pixels of the display. */
export function stepsWithin(width: number): Step[] {
  const fitting = steps.filter((height) => sizeOf(height).width <= width + 1);
  return fitting.length ? fitting : [steps[0]];
}

/** The time of a frame has a fixed part and one that grows with the pixels. Two measurements give both. */
function predict(small: { height: Step; ms: number }, large: { height: Step; ms: number }) {
  const pixels = (height: Step) => sizeOf(height).width * height;
  const perPixel = Math.max(0, (large.ms - small.ms) / (pixels(large.height) - pixels(small.height)));
  const fixed = Math.max(0, small.ms - perPixel * pixels(small.height));
  return (height: Step) => fixed + perPixel * pixels(height);
}

/**
 * Finds the largest step that leaves the reserve. `measure` gives the milliseconds of a frame at full speed. The chosen
 * step is measured as well, and lower ones follow while it is too slow.
 */
export async function chooseStep(choices: readonly Step[], measure: (height: Step) => Promise<number>): Promise<Step> {
  const smallest = choices[0] ?? steps[0];
  const middle = choices[Math.ceil(choices.length / 2)] ?? choices.at(-1) ?? smallest;
  if (middle === smallest) return smallest;
  const small = { height: smallest, ms: await measure(smallest) };
  const time = predict(small, { height: middle, ms: await measure(middle) });
  let index = choices.findLastIndex((height) => time(height) <= allowedMs);
  while (index > 0 && (await measure(choices[index] ?? smallest)) > allowedMs) index--;
  return choices[index] ?? smallest;
}

/** Late frames in one second that make it a slow one, and slow seconds in a row that count as repeated. */
export const lateFrames = 3;
export const slowSeconds = 2;

/** Notices frames that are missed again and again. Faster displays are not held to more than 60 frames per second. */
export function createWatch(refreshHz: number | null) {
  const usualMs = 1000 / Math.min(60, refreshHz ?? 60);
  let last: number | null = null;
  let begin = 0;
  let late = 0;
  let slow = 0;
  const restart = () => {
    last = null;
    slow = 0;
  };
  return {
    /** Before a song starts or continues, and after a change, which can take a frame itself. */
    restart,
    /** With the browser's time of each frame, in milliseconds. True if the resolution should go down. */
    isTooSlow(frame: number) {
      if (last === null) {
        begin = frame;
        late = 0;
      } else if (frame - last > usualMs * 1.5) late++;
      last = frame;
      if (frame - begin < 1000) return false;
      slow = late >= lateFrames ? slow + 1 : 0;
      begin = frame;
      late = 0;
      return slow >= slowSeconds;
    },
  };
}
