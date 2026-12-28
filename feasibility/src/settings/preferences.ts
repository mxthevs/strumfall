// What the player can choose (SPEC-001, F-33, F-39, and F-40).

/** Heights of the picture that the game can draw, in pixels. The width follows from 16:9. */
export const steps = [540, 720, 900, 1080, 1260, 1440] as const;
export type Step = (typeof steps)[number];
export const isStep = (value: unknown): value is Step => (steps as readonly unknown[]).includes(value);

export type Preferences = {
  /** Of the songs, in percent. */
  volume: number;
  /** On the keyboard, a fret alone hits a note (FR-025). */
  optionalStrumming: boolean;
  /** A fixed step is never changed by the game (NFR-507). */
  resolution: "automatic" | Step;
};
export const usualPreferences: Preferences = { volume: 100, optionalStrumming: true, resolution: "automatic" };

/** Saved values can be missing or damaged. The usual ones then stand in. */
export function toPreferences(saved: unknown): Preferences {
  if (typeof saved !== "object" || saved === null) return usualPreferences;
  const { volume, optionalStrumming, resolution } = saved as Partial<Record<string, unknown>>;
  const isVolume = typeof volume === "number" && volume >= 0 && volume <= 100;
  return {
    volume: isVolume ? volume : usualPreferences.volume,
    optionalStrumming: typeof optionalStrumming === "boolean" ? optionalStrumming : usualPreferences.optionalStrumming,
    resolution: isStep(resolution) ? resolution : usualPreferences.resolution,
  };
}

/** Squared, because the ear would otherwise notice little change in the upper half. The curve is an assumption. */
export const toGain = (volume: number) => (volume / 100) ** 2;
