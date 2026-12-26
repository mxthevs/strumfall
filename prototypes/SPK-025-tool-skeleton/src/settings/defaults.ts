// Buttons of a standard controller, which the owner's guitar shares (SPK-021)
export const buttons = { 0: "green", 1: "red", 3: "yellow", 2: "blue", 4: "orange", 12: "up", 13: "down" } as const;
export const keys: Record<string, Control> = {
  ArrowUp: "up",
  ArrowDown: "down",
  Enter: "green",
  Escape: "red",
  PageDown: "yellow",
  PageUp: "blue",
};
export type Control = (typeof buttons)[keyof typeof buttons];
export const repeat = { first: 0.35, next: 0.07 };
