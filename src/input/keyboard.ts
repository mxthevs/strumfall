import { type Action, type Emit, type FretNumber, trackFrets } from "./action";

// Places on the keyboard, not letters, so they are the same in every language (SPEC-009, F-22)
const FRETS: Partial<Record<string, FretNumber>> = { KeyA: 1, KeyS: 2, KeyJ: 3, KeyK: 4, KeyL: 5 };
const STRUMS = ["ArrowUp", "ArrowDown"];
const PAUSE = "Escape";

const isTyping = (target: EventTarget | null) => {
  return target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && target.type === "number");
};
const isShortcut = ({ ctrlKey, altKey, metaKey }: KeyboardEvent) => ctrlKey || altKey || metaKey;

function toAction({ code, timeStamp: time }: KeyboardEvent): Action | null {
  const fret = FRETS[code];
  if (fret) return { kind: "fret down", fret, time };
  if (STRUMS.includes(code)) return { kind: "strum", time };
  return code === PAUSE ? { kind: "pause", time } : null;
}

/**
 * Reads the keyboard until the returned function is called. The events carry the time of the press. While `isPlaying`
 * says no, the keys belong to a menu, and only the frets are followed: a player may hold them before the song goes on.
 */
export function readKeyboard(emit: Emit, isPlaying: () => boolean = () => true): () => void {
  const frets = trackFrets(emit);
  const onDown = (event: KeyboardEvent) => {
    const action = toAction(event);
    if (!action || isShortcut(event) || isTyping(event.target)) return;
    const isMenuKey = !("fret" in action);
    if (!isPlaying() && isMenuKey) return;
    if (isPlaying()) event.preventDefault(); // The arrows would scroll the page
    if (!event.repeat) frets.emit(action);
  };
  // Without the conditions above, because a fret must never stay down
  const onUp = ({ code, timeStamp: time }: KeyboardEvent) => {
    const fret = FRETS[code];
    if (fret) frets.emit({ kind: "fret up", fret, time });
  };
  const onBlur = () => frets.letGo(performance.now());
  addEventListener("keydown", onDown);
  addEventListener("keyup", onUp);
  addEventListener("blur", onBlur);
  return () => {
    removeEventListener("keydown", onDown);
    removeEventListener("keyup", onUp);
    removeEventListener("blur", onBlur);
    onBlur();
  };
}
