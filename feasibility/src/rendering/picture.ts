// The highway at a resolution that fits the computer (SPEC-001, F-32 to F-34; ADR-0017).

import { chooseStep, createWatch, sizeOf, stepsWithin } from "../../../src/rendering/resolution";
import { RESOLUTION_STEPS, type ResolutionStep } from "../../../src/settings/resolution-steps";
import { median } from "../../../src/shared/median";
import type { Preferences } from "../settings/preferences";
import { createHighway } from "./highway/highway";
import type { HighwayScene } from "./highway-state";
import { rehearsal } from "./rehearsal";

/** What an earlier measurement found, for a picture with this many pixels across. */
export type Measured = { width: number; height: ResolutionStep };
export type Change = { seconds: number; from: ResolutionStep; to: ResolutionStep };

type Wish = {
  resolution: Preferences["resolution"];
  /** Of the place for the picture, in pixels of the display. */
  width: number;
  /** From an earlier song, also of another day. */
  known: Measured | null;
  refreshHz: number | null;
  isPaused?: boolean;
};

const batchMs = 60; // Waiting for the graphics chip costs time itself, so several frames share it
const measureMs = 300;
const pause = () => new Promise((done) => setTimeout(done));

/** Fails if the browser cannot draw the highway. After `onLost`, it draws nothing anymore. */
export function createPicture(canvas: HTMLCanvasElement, onLost: () => void) {
  const highway = createHighway(canvas, onLost);
  let height: ResolutionStep | null = null; // Prepared for this one
  let lower: readonly ResolutionStep[] = []; // What it may go down to by itself
  let watch = createWatch(null);
  let rehearsed = 0;
  let shown: HighwayScene | null = null; // The last one, while the song is paused
  let times: { height: ResolutionStep; ms: number }[] = [];

  function rehearse(times: number) {
    for (let i = 0; i < times; i++) highway.draw(rehearsal(rehearsed++));
    highway.finish();
  }
  function resize(next: ResolutionStep) {
    if (next === height) return;
    height = next;
    const size = sizeOf(next);
    highway.resize(size.width, size.height);
  }
  /** The usual milliseconds of a frame at full speed, without waiting for the display. */
  async function measure(next: ResolutionStep) {
    resize(next);
    rehearse(2); // The first ones also build what the new size needs
    const found: number[] = [];
    const begin = performance.now();
    let count = 2;
    while (performance.now() - begin < measureMs) {
      const before = performance.now();
      rehearse(count);
      const took = performance.now() - before;
      found.push(took / count);
      count = Math.max(1, Math.min(30, Math.round((batchMs * count) / Math.max(1, took))));
      await pause();
    }
    return median(found);
  }

  return {
    get height() {
      return height;
    },
    /** What the last measurement found, for the report. */
    get times(): readonly { height: ResolutionStep; ms: number }[] {
      return times;
    },
    /**
     * Before a song: chooses the resolution, and draws everything once in it. Gives what is worth keeping for the next
     * song, or null if nothing was measured. With `isPaused`, the picture of the paused song stays in sight.
     * `measureStep` replaces the measurement in tests.
     */
    async prepare(
      { resolution, width, known, refreshHz, isPaused = false }: Wish,
      measureStep = measure,
    ): Promise<Measured | null> {
      let found: Measured | null = null;
      if (resolution === "automatic" && known?.width !== width) {
        times = [];
        const measureNext = async (height: ResolutionStep) => {
          const ms = await measureStep(height);
          times.push({ height, ms });
          return ms;
        };
        canvas.style.visibility = "hidden"; // Or the player would see what is drawn to measure
        try {
          found = { width, height: await chooseStep(stepsWithin(width), measureNext) };
        } finally {
          canvas.style.visibility = "";
        }
      }
      const next = resolution === "automatic" ? (found ?? known)?.height : resolution;
      const chosen = next ?? RESOLUTION_STEPS[0];
      const isReady = isPaused && shown !== null && !found && chosen === height;
      resize(chosen);
      lower = resolution === "automatic" ? RESOLUTION_STEPS.filter((step) => step < chosen) : [];
      if (!isReady) {
        rehearse(1);
        highway.reset();
        if (isPaused && shown) highway.draw(shown); // Before the browser shows the rehearsal
      }
      watch = createWatch(refreshHz);
      return found;
    },
    /** After a pause, the time without frames says nothing. */
    restart() {
      watch.restart();
    },
    /** `frame` is the browser's time of the frame. Gives the change of the resolution, if there was one. */
    draw(scene: HighwayScene, frame: number | null): Change | null {
      let change: Change | null = null;
      if (frame !== null && watch.isTooSlow(frame)) {
        const to = lower.at(-1);
        watch.restart();
        if (to !== undefined && height !== null) {
          change = { seconds: scene.seconds, from: height, to };
          lower = lower.slice(0, -1);
          resize(to); // Before drawing, or an empty picture would be shown (F-34)
        }
      }
      highway.draw(scene);
      shown = scene;
      return change;
    },
    dispose: highway.dispose,
  };
}
export type Picture = ReturnType<typeof createPicture>;
