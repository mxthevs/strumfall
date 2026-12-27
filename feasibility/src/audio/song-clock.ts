// Follows performance.now(), corrected towards the audio clock, whose readings are coarse (ADR-0011). Milliseconds.
const settle = 555; // How long small errors take to be corrected, so that notes move smoothly
const compare = 300; // Two spans of this length are compared to find a jump
// A page that stands still for longer, or a computer that sleeps, must not make the readings before it look too old
const longestGap = 100;
/** Every changed device cost 18 ms or more, and nothing else more than about 9 (SPK-020). */
export const jumpLimit = 12;

export function createSongClock() {
  let offset = 0;
  let begin: number | null = null;
  let last = 0;
  let watched = 0; // Milliseconds in which readings arrived
  let recent: { at: number; reading: number }[] = [];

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
    if (!Number.isFinite(jump) || Math.abs(jump) < jumpLimit) return null;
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
      watched += Math.min(now - last, longestGap);
      last = now;
      recent.push({ at: watched, reading });
      recent = recent.filter((each) => each.at > watched - 2 * compare);
      return { time: now + offset, jump: now - begin > 1000 ? findJump() : null };
    },
  };
}
