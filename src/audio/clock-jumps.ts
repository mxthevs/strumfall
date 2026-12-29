// Finds sudden changes of the audio clock, because no browser reports every changed or interrupted device (ADR-0011;
// SPEC-003, F-17). All values are in milliseconds.
const COMPARE = 300; // Two spans of this length are compared to find a jump
// A page that stands still for longer, or a computer that sleeps, must not make the readings before it look too old
const LONGEST_GAP = 100;
const SMALLEST_JUMP = 12; // Every changed device cost 18 ms or more, and nothing else more than about 9 (SPK-020)
const STEPS_KEPT = 3000;
const SLOW_FRAME = 20; // At 50 frames per second and more, only the other limits count

const median = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** With a long sound buffer, the clock moves in long steps, and one that comes late is no jump. */
function createStepSizes() {
  let steps: { at: number; size: number }[] = []; // How far the audio clock moved, each time it did
  let last = 0;
  return {
    add(at: number, audio: number) {
      if (audio > last && last > 0) steps.push({ at, size: audio - last });
      if (steps[0] && steps[0].at < at - 2 * STEPS_KEPT) {
        steps = steps.filter((each) => each.at > at - STEPS_KEPT); // Now and then is enough
      }
      last = audio;
    },
    /** Most steps can be longer than the clock's own, because a frame came late. */
    usual() {
      const sizes = steps.map(({ size }) => size).sort((a, b) => a - b);
      return sizes[Math.floor(sizes.length / 10)] ?? 0;
    },
  };
}

export function createJumpFinder() {
  const steps = createStepSizes();
  let watched = 0; // Milliseconds in which readings arrived
  let recent: { at: number; reading: number; gap: number }[] = [];

  /** While every frame keeps the page busy, readings in Firefox are about one frame older, and no sound is lost. */
  function limitOfSlowFrames() {
    const isNew = ({ at }: { at: number }) => at > watched - COMPARE;
    const spans = [recent.filter(isNew), recent.filter((each) => !isNew(each))];
    const usual = Math.max(...spans.map((span) => median(span.map(({ gap }) => gap))));
    return usual > SLOW_FRAME ? 1.5 * usual : 0;
  }

  return {
    /** The reading is how far the audio clock is ahead of the page's, and the gap is the time since the one before. */
    add(audio: number, reading: number, gap: number) {
      watched += Math.min(gap, LONGEST_GAP);
      steps.add(watched, audio);
      recent.push({ at: watched, reading, gap });
      recent = recent.filter((each) => each.at > watched - 2 * COMPARE);
    },
    /** The size of a jump, or null. A reading can be too old but never too new, so the largest one stands for the truth. */
    find() {
      let before = -Infinity;
      let after = -Infinity;
      let newest = -Infinity;
      for (const { at, reading } of recent) {
        if (at > watched - COMPARE) after = Math.max(after, reading);
        else before = Math.max(before, reading);
        if (at > watched - COMPARE / 3) newest = Math.max(newest, reading);
      }
      const jump = after - before;
      // The first check is only to save work, since hardly any frame passes it
      if (!Number.isFinite(jump) || Math.abs(jump) < SMALLEST_JUMP) return null;
      if (Math.abs(jump) < Math.max(steps.usual(), limitOfSlowFrames())) return null;
      return newest - before; // The jump is often found before it is over, so this is nearer to its full size
    },
  };
}
