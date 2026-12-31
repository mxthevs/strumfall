// What the player sets for playing (SPEC-009, F-20, and SPEC-010, F-2).

export type PlaySettings = {
  /** Of the songs, in percent. */
  volume: number;
  /** In milliseconds, subtracted from every press. Negative for a player who presses early. */
  timing: number;
  /** In milliseconds, by which notes are drawn earlier, for a slow display. */
  picture: number;
  /** On keyboard and controller, a fret alone hits a note (FR-025). */
  hasOptionalStrumming: boolean;
  /** Lefty Flip: the lanes are mirrored (FR-033). */
  isLefty: boolean;
};
export const STANDARD_PLAY_SETTINGS: PlaySettings = {
  ...{ volume: 100, timing: 0, picture: 0, hasOptionalStrumming: true, isLefty: false },
};

/** More than any delay that was seen. A larger value is a mistake. */
export const MOST_TIMING = 250;

const isWithin = (value: unknown, least: number, most: number): value is number => {
  return typeof value === "number" && value >= least && value <= most;
};
export const isTiming = (value: unknown): value is number => {
  return isWithin(value, -MOST_TIMING, MOST_TIMING) && Number.isInteger(value);
};

const ADDED_LATER = { picture: STANDARD_PLAY_SETTINGS.picture, isLefty: STANDARD_PLAY_SETTINGS.isLefty };

/** Undefined if what was saved cannot be used. What an older version did not know gets its default. */
export function understandPlaySettings(saved: unknown): PlaySettings | undefined {
  if (typeof saved !== "object" || saved === null) return undefined;
  const { volume, timing, picture, hasOptionalStrumming, isLefty }: Partial<Record<string, unknown>> = {
    ...ADDED_LATER,
    ...saved,
  };
  if (!isWithin(volume, 0, 100) || !isTiming(timing) || !isTiming(picture)) return undefined;
  if (typeof hasOptionalStrumming !== "boolean" || typeof isLefty !== "boolean") return undefined;
  return { volume, timing, picture, hasOptionalStrumming, isLefty };
}

/** Squared, because the ear would otherwise notice little change in the upper half. The curve is an assumption. */
export const toGain = (volume: number) => (volume / 100) ** 2;
