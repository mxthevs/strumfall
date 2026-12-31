// The two values of the calibration (ADR-0011), in milliseconds. The game finds them (SPEC-010). Here, they are set by hand.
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
