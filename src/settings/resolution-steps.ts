/** Heights of the picture that the game can draw, in lines. The width follows from 16:9 (SPEC-004, F-2). */
export const RESOLUTION_STEPS = [540, 720, 900, 1080, 1260, 1440] as const;
export type ResolutionStep = (typeof RESOLUTION_STEPS)[number];
export const isResolutionStep = (value: unknown): value is ResolutionStep => {
  return (RESOLUTION_STEPS as readonly unknown[]).includes(value);
};
