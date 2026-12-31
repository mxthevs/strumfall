import { type Assignment, CONTROLS, type Control } from "../settings/controls";
import type { EmitPress, Press } from "./action";

const isTyping = (target: EventTarget | null) => {
  return target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && target.type === "number");
};
const isShortcut = ({ ctrlKey, altKey, metaKey }: KeyboardEvent) => ctrlKey || altKey || metaKey;

type KeyboardOptions = {
  emit: EmitPress;
  /** Places on the keyboard, not letters, so they are the same in every language (SPEC-010, F-11). */
  assignment: () => Assignment;
  /** Whether a key that is pressed now belongs to a song, and not to a menu. */
  isForSong?: (press: Pick<Press, "control" | "time">) => boolean;
};

/**
 * Reads the keyboard until the returned function is called. The events carry the time of the press. It is read in menus
 * too, because a player may hold frets before the song goes on, and the list of controls shows what is pressed.
 */
export function readKeyboard({ emit, assignment, isForSong = () => true }: KeyboardOptions): () => void {
  const held = new Map<string, Control>(); // By key, because the assignment can change while one is down
  const controlOf = (code: string) => {
    const assigned = assignment();
    return CONTROLS.find((control) => assigned[control] === code);
  };
  const onDown = (event: KeyboardEvent) => {
    const control = controlOf(event.code);
    if (!control || isShortcut(event) || isTyping(event.target)) return;
    if (isForSong({ control, time: event.timeStamp })) event.preventDefault(); // The arrows would scroll the page
    if (event.repeat || held.has(event.code)) return; // Some systems do not mark a repeated key
    held.set(event.code, control);
    emit({ control, isDown: true, time: event.timeStamp });
  };
  // Without the conditions above, because a fret must never stay down
  const letGo = (code: string, time: number) => {
    const control = held.get(code);
    held.delete(code);
    if (control) emit({ control, isDown: false, time });
  };
  const onUp = ({ code, timeStamp }: KeyboardEvent) => letGo(code, timeStamp);
  const onBlur = () => {
    for (const code of [...held.keys()]) letGo(code, performance.now());
  };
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
