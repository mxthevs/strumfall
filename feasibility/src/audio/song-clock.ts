// Follows performance.now(), corrected towards the audio clock, whose readings are coarse (ADR-0011). Milliseconds.
const settle = 555; // How long small errors take to be corrected, so that notes move smoothly
const compare = 300; // Two spans of this length are compared to find a jump
// A page that stands still for longer, or a computer that sleeps, must not make the readings before it look too old
const longestGap = 100;
const smallestJump = 12; // Every changed device cost 18 ms or more, and nothing else more than about 9 (SPK-020)
const stepsKept = 3000; // Milliseconds
const slowFrame = 20; // Milliseconds. At 50 frames per second and more, only the other limits count

const median = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

export function createSongClock() {
  let offset = 0;
  let begin: number | null = null;
  let last = 0;
  let watched = 0; // Milliseconds in which readings arrived
  let recent: { at: number; reading: number; gap: number }[] = [];
  let lastAudio = 0;
  let steps: { at: number; size: number }[] = []; // How far the audio clock moved, each time it did

  /** With a long sound buffer, the clock moves in long steps, and one that comes late is no jump (F-14). */
  function limit() {
    const sizes = steps.map(({ size }) => size).sort((a, b) => a - b);
    // Most steps can be longer than the clock's own, because a frame came late
    return Math.max(smallestJump, sizes[Math.floor(sizes.length / 10)] ?? 0);
  }

  /** While every frame keeps the page busy, readings in Firefox are about one frame older, and no sound is lost (F-14). */
  function limitOfSlowFrames() {
    const isNew = ({ at }: { at: number }) => at > watched - compare;
    const spans = [recent.filter(isNew), recent.filter((each) => !isNew(each))];
    const usual = Math.max(...spans.map((span) => median(span.map(({ gap }) => gap))));
    return usual > slowFrame ? 1.5 * usual : 0;
  }

  // A reading can be too old but never too new, so the largest one in a span stands for the truth
  function findJump() {
    let before = -Infinity;
    let after = -Infinity;
    let newest = -Infinity;
    for (const each of recent) {
      if (each.at > watched - compare) after = Math.max(after, each.reading);
      else before = Math.max(before, each.reading);
      if (each.at > watched - compare / 3) newest = Math.max(newest, each.reading);
    }
    const jump = after - before;
    // The first check is only to save work, since hardly any frame passes it
    if (!Number.isFinite(jump) || Math.abs(jump) < smallestJump) return null;
    if (Math.abs(jump) < Math.max(limit(), limitOfSlowFrames())) return null;
    return newest - before; // The jump is often found before it is over, so this is nearer to its full size
  }

  return {
    /** The jump is the size of a sudden change of the audio clock, and negative if it lost time. */
    update(now: number, audio: number): { time: number; jump: number | null } {
      const reading = audio - now;
      if (begin === null) {
        begin = now;
        last = now;
        offset = reading;
      } else {
        // At the start, a plain average finds the right place sooner than the slow correction
        const slowness = Math.min(settle, Math.max(now - begin, 1));
        offset += (reading - offset) * (1 - Math.exp((last - now) / slowness));
      }
      const gap = now - last;
      watched += Math.min(gap, longestGap);
      last = now;
      if (audio > lastAudio && lastAudio > 0) steps.push({ at: watched, size: audio - lastAudio });
      if (steps[0] && steps[0].at < watched - 2 * stepsKept) {
        steps = steps.filter((each) => each.at > watched - stepsKept); // Now and then is enough
      }
      lastAudio = audio;
      recent.push({ at: watched, reading, gap });
      recent = recent.filter((each) => each.at > watched - 2 * compare);
      return { time: now + offset, jump: now - begin > 1000 ? findJump() : null };
    },
  };
}
