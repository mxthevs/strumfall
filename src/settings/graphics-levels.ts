/** What the player gives up for more frames (SPEC-005, F-14). The game never changes it by itself. */
export const GRAPHICS_LEVELS = ["low", "medium", "high"] as const;
export type GraphicsLevel = (typeof GRAPHICS_LEVELS)[number];
export const isGraphicsLevel = (value: unknown): value is GraphicsLevel => {
  return (GRAPHICS_LEVELS as readonly unknown[]).includes(value);
};
