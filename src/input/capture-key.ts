import { isAssignableKey } from "../settings/controls";

export type CapturedKey = {
  /** Its place on the keyboard. */
  code: string;
  /** What the player's keyboard writes with it, or an empty text. */
  name: string;
};

/** The next key that is pressed is told here, and does nothing else (SPEC-010, F-9). Null for Escape. */
export function captureKey(onKey: (key: CapturedKey | null) => void): () => void {
  const onDown = (event: KeyboardEvent) => {
    if (!event.isTrusted && !event.code) return; // A guitar or controller that acts as a key of the menus
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    // Else the button that has the focus would be pressed when a space goes up
    addEventListener("keyup", (up) => up.preventDefault(), { capture: true, once: true });
    if (event.code === "Escape") onKey(null);
    else if (isAssignableKey(event.code)) onKey({ code: event.code, name: event.key.length === 1 ? event.key : "" });
  };
  addEventListener("keydown", onDown, { capture: true });
  return () => removeEventListener("keydown", onDown, { capture: true });
}
