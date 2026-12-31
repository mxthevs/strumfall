// Several devices at once. A fret is down while any of them holds it (SPEC-009, edge cases).
import { type Control, FRET_CONTROLS } from "../settings/controls";
import { isFretControl, type Press } from "./action";

/** The game reads one guitar or controller at a time. */
export type Source = "keyboard" | "pad";

export function joinDevices(emit: (press: Press, source: Source) => void) {
  const down: Readonly<Record<Source, Set<Control>>> = { keyboard: new Set(), pad: new Set() };
  const isDown = (control: Control) => down.keyboard.has(control) || down.pad.has(control);
  return {
    /** From a device that reports only real changes. */
    take(press: Press, source: Source) {
      const { control } = press;
      const wasDown = isDown(control);
      if (press.isDown) down[source].add(control);
      else down[source].delete(control);
      // A fret is one for both. Everything else counts for each
      if (isFretControl(control) && wasDown === isDown(control)) return;
      emit(press, source);
    },
    isDownOn: (control: Control, source: Source) => down[source].has(control),
    /** The frets, from green to orange. */
    get held(): boolean[] {
      return FRET_CONTROLS.map(isDown);
    },
  };
}
