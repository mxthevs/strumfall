// What every device is turned into (ADR-0012). Times are on the page's performance.now() clock, in milliseconds.
export type FretNumber = 1 | 2 | 3 | 4 | 5;
export type Action =
  | { kind: "fret down" | "fret up"; fret: FretNumber; time: number }
  | { kind: "strum"; time: number }
  | { kind: "pause"; time: number };
export type Emit = (action: Action) => void;

/**
 * Passes on only real changes of the frets, and can let go of all that are down. Without that, a guitar that is
 * unplugged or a window that loses the keyboard would leave them down forever.
 */
export function trackFrets(emit: Emit) {
  const down = new Set<FretNumber>();
  return {
    emit(action: Action) {
      if (action.kind === "fret down") {
        if (down.has(action.fret)) return;
        down.add(action.fret);
      } else if (action.kind === "fret up" && !down.delete(action.fret)) return;
      emit(action);
    },
    letGo(time: number) {
      for (const fret of [...down]) this.emit({ kind: "fret up", fret, time });
    },
  };
}
