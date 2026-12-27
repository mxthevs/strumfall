import { type Emit, type FretNumber, trackFrets } from "./action";

// Places on the keyboard, not letters, so they are the same in every language. Which keys is an assumption (F-20)
const frets: Partial<Record<string, FretNumber>> = { KeyA: 1, KeyS: 2, KeyD: 3, KeyF: 4, KeyG: 5 };
const strums = ["ArrowUp", "ArrowDown"];
const pause = "Escape";

const isTyping = (target: EventTarget | null) => {
  return target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && target.type === "number");
};

/** Reads the keyboard until the returned function is called. The events carry the time of the press. */
export function readKeyboard(emit: Emit): () => void {
  const tracked = trackFrets(emit);
  const onDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.altKey || event.metaKey || isTyping(event.target)) return;
    const fret = frets[event.code];
    const isStrum = strums.includes(event.code);
    if (!fret && !isStrum && event.code !== pause) return;
    event.preventDefault(); // The arrows would scroll the page
    if (event.repeat) return;
    const time = event.timeStamp;
    if (fret) tracked.emit({ kind: "fret down", fret, time });
    else tracked.emit({ kind: isStrum ? "strum" : "pause", time });
  };
  // Without the conditions above, because a fret must never stay down
  const onUp = (event: KeyboardEvent) => {
    const fret = frets[event.code];
    if (fret) tracked.emit({ kind: "fret up", fret, time: event.timeStamp });
  };
  const onBlur = () => tracked.letGo(performance.now());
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
