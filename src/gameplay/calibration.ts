// The arithmetic of calibration (ADR-0011, and SPEC-010, F-18 to F-24). All times are in milliseconds.
import { median } from "../shared/median";

const REACH = 250; // A strum further from its beat does not count, as in SPK-020
const NEEDED = 18 / 24; // Of the beats need a strum, or the song is repeated (F-24)
/** Of each test (F-20). */
const FEWEST_SONGS = 3;
const MOST_SONGS = 5;
const CLOSE_TOGETHER = 30;

export const spread = (values: readonly number[]) => Math.max(...values) - Math.min(...values);

export type SongTiming = {
  /** Beats with a strum. */
  matched: number;
  /** Between the strums and their beats, negative if early. Null if too few beats had one. */
  median: number | null;
};

/** Every beat takes the strum that is nearest to it. The beats must be more than half a second apart in a real test. */
export function judgeSong(strums: readonly number[], beats: readonly number[]): SongTiming {
  const nearest = new Map<number, number>(); // Of each beat
  for (const strum of strums) {
    const beat = beats.reduce(
      (best, each) => (Math.abs(strum - each) < Math.abs(strum - best) ? each : best),
      Number.POSITIVE_INFINITY,
    );
    const distance = strum - beat;
    if (Math.abs(distance) <= REACH && Math.abs(distance) < Math.abs(nearest.get(beat) ?? Number.POSITIVE_INFINITY)) {
      nearest.set(beat, distance);
    }
  }
  const matched = nearest.size;
  return { matched, median: matched && matched >= beats.length * NEEDED ? median([...nearest.values()]) : null };
}

/** How many songs a test has. Two more follow if the first ones do not agree. */
export function songsInTest(medians: readonly number[]) {
  const first = medians.slice(0, FEWEST_SONGS);
  return first.length === FEWEST_SONGS && spread(first) > CLOSE_TOGETHER ? MOST_SONGS : FEWEST_SONGS;
}

/** What is subtracted from every press. Negative for a player who strums early. */
export const timingFrom = (sounds: readonly number[]) => Math.round(median(sounds));

/**
 * By how much notes are drawn earlier. Both tests contain the input delay, which cancels out. A display cannot show
 * notes too early, so this is never negative (F-18).
 */
export const pictureFrom = (sounds: readonly number[], pictures: readonly number[]) => {
  return Math.max(0, Math.round(median(pictures) - median(sounds)));
};
