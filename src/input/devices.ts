// Several devices at once. A fret is down while any of them holds it (SPEC-009, edge cases).
import type { Action, FretNumber } from "./action";

export type Device = "keyboard" | "guitar";

export function joinDevices(emit: (action: Action, device: Device) => void) {
  const holders = new Map<FretNumber, Set<Device>>();
  const holdersOf = (fret: FretNumber) => {
    const known = holders.get(fret) ?? new Set();
    holders.set(fret, known);
    return known;
  };
  return {
    /** From a device that reports only real changes. */
    take(action: Action, device: Device) {
      if ("fret" in action) {
        const all = holdersOf(action.fret);
        const wasHeld = all.size > 0;
        if (action.kind === "fret down") all.add(device);
        else all.delete(device);
        if (wasHeld === all.size > 0) return;
      }
      emit(action, device);
    },
    /** From green to orange. */
    get held(): boolean[] {
      return ([1, 2, 3, 4, 5] as const).map((fret) => holdersOf(fret).size > 0);
    },
  };
}
