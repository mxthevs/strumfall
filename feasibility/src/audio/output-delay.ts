// The delay between the audio clock and the speakers, as the browser reports it.
const settle = 555; // Milliseconds. In Edge the value flickers by up to 30 ms (SPK-020), which must not move the song
const different = 1;
const lasting = 1000;
const limit = 20; // Changes that are remembered

export type DelayChange = { from: number; to: number };

/** All values are in milliseconds. */
export function createOutputDelay() {
  let smooth = 0;
  let last: number | null = null;
  let kept = 0;
  let since = 0;
  let lowest = Infinity;
  let highest = -Infinity;
  let left = 0;
  const changes: DelayChange[] = [];
  return {
    /** Begins again with a new output. A different delay of that one is not a change of a device. */
    restart() {
      last = null;
    },
    /** Gives the delay to use, which follows slowly. */
    update(now: number, reported: number): number {
      lowest = Math.min(lowest, reported);
      highest = Math.max(highest, reported);
      if (last === null || (kept === 0 && reported > 0)) {
        // Edge first says 0, until it knows the delay
        smooth = reported;
        kept = reported;
      } else smooth += (reported - smooth) * (1 - Math.exp((last - now) / settle));
      last = now;
      if (Math.abs(reported - kept) <= different) since = now;
      else if (now - since >= lasting) {
        // F-15: only recorded, because the spikes give no limit for a changed device
        if (changes.length < limit) changes.push({ from: kept, to: reported });
        else left++;
        kept = reported;
        since = now;
      }
      return smooth;
    },
    get facts() {
      return Number.isFinite(lowest) ? { lowest, highest, kept, changes, left } : null;
    },
  };
}
export type OutputDelay = ReturnType<typeof createOutputDelay>;
