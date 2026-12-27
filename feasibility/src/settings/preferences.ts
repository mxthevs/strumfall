// What the player can choose (SPEC-001, F-39 and F-40).

export type Preferences = {
  /** Of the songs, in percent. */
  volume: number;
  /** On the keyboard, a fret alone hits a note (FR-025). */
  optionalStrumming: boolean;
};
export const usualPreferences: Preferences = { volume: 100, optionalStrumming: true };

/** Saved values can be missing or damaged. The usual ones then stand in. */
export function toPreferences(saved: unknown): Preferences {
  if (typeof saved !== "object" || saved === null) return usualPreferences;
  const { volume, optionalStrumming } = saved as Partial<Record<string, unknown>>;
  const isVolume = typeof volume === "number" && volume >= 0 && volume <= 100;
  return {
    volume: isVolume ? volume : usualPreferences.volume,
    optionalStrumming: typeof optionalStrumming === "boolean" ? optionalStrumming : usualPreferences.optionalStrumming,
  };
}

/** Squared, because the ear would otherwise notice little change in the upper half. The curve is an assumption. */
export const toGain = (volume: number) => (volume / 100) ** 2;
