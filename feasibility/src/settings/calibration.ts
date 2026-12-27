// The arithmetic of calibration (ADR-0011, SPEC-001 F-26 to F-28). All times are in milliseconds.

export type Calibration = {
  /** Subtracted from every press. Negative for a player who strums early. */
  sound: number;
  /** How much earlier notes are drawn. */
  picture: number;
};
export const noCalibration: Calibration = { sound: 0, picture: 0 };

/** Saved values can be missing or damaged. Play then works with zeros (F-29). */
export function toCalibration(saved: unknown): Calibration {
  if (typeof saved !== "object" || saved === null) return noCalibration;
  const { sound, picture } = saved as Partial<Record<string, unknown>>;
  const isValue = (value: unknown): value is number => Number.isFinite(value);
  return isValue(sound) && isValue(picture) ? { sound, picture } : noCalibration;
}

const reach = 250; // A strum further from its beat does not count, as in SPK-020
const share = 18 / 24; // Of the beats need a strum, or the song is repeated (F-27)

const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

export function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const half = sorted.length / 2;
  const [low = Number.NaN, high = Number.NaN] = [sorted[Math.ceil(half) - 1], sorted[Math.floor(half)]];
  return (low + high) / 2;
}
export const spread = (values: readonly number[]) => Math.max(...values) - Math.min(...values);

export type SongResult = {
  /** Beats with a strum. */
  matched: number;
  isEnough: boolean;
  /** Between the strums and their beats, negative if early. Null without any strum. */
  median: number | null;
  scatter: number | null;
};

/** Every beat takes the strum that is nearest to it. The beats must be more than half a second apart in a real test. */
export function judgeSong(strums: readonly number[], beats: readonly number[]): SongResult {
  const nearest = new Map<number, number>(); // Of each beat
  for (const strum of strums) {
    const beat = beats.reduce(
      (best, each) => (Math.abs(strum - each) < Math.abs(strum - best) ? each : best),
      Infinity,
    );
    const distance = strum - beat;
    if (Math.abs(distance) <= reach && Math.abs(distance) < Math.abs(nearest.get(beat) ?? Infinity)) {
      nearest.set(beat, distance);
    }
  }
  const distances = [...nearest.values()];
  const isEnough = distances.length > 0 && distances.length >= beats.length * share;
  if (!distances.length) return { matched: 0, isEnough, median: null, scatter: null };
  const average = mean(distances);
  const scatter = Math.sqrt(mean(distances.map((distance) => (distance - average) ** 2)));
  return { matched: distances.length, isEnough, median: median(distances), scatter };
}

/**
 * Turns the medians of the songs into the values to use. Both tests contain the input delay, which cancels out for the
 * picture. A display cannot show notes too early, so that value is never negative (F-28).
 */
export function toValues(sounds: readonly number[], pictures: readonly number[]): Calibration {
  const sound = Math.round(median(sounds));
  return { sound, picture: Math.max(0, Math.round(median(pictures) - median(sounds))) };
}
