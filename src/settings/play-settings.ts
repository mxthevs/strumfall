// What the player sets for playing (SPEC-009, F-20).

export type PlaySettings = {
  /** Of the songs, in percent. */
  volume: number;
  /** In milliseconds, subtracted from every press. Negative for a player who presses early. */
  timing: number;
  /** On the keyboard, a fret alone hits a note (FR-025). */
  hasOptionalStrumming: boolean;
};
export const STANDARD_PLAY_SETTINGS: PlaySettings = { volume: 100, timing: 0, hasOptionalStrumming: true };

/** More than any delay that was seen. A larger value is a mistake. */
export const MOST_TIMING = 250;

const isWithin = (value: unknown, least: number, most: number): value is number => {
  return typeof value === "number" && value >= least && value <= most;
};
export const isTiming = (value: unknown): value is number => {
  return isWithin(value, -MOST_TIMING, MOST_TIMING) && Number.isInteger(value);
};

/** Undefined if what was saved cannot be used. */
export function understandPlaySettings(saved: unknown): PlaySettings | undefined {
  if (typeof saved !== "object" || saved === null) return undefined;
  const { volume, timing, hasOptionalStrumming } = saved as Partial<Record<string, unknown>>;
  if (!isWithin(volume, 0, 100) || !isTiming(timing) || typeof hasOptionalStrumming !== "boolean") return undefined;
  return { volume, timing, hasOptionalStrumming };
}

/** Squared, because the ear would otherwise notice little change in the upper half. The curve is an assumption. */
export const toGain = (volume: number) => (volume / 100) ** 2;
