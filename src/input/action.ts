// What every device is turned into (ADR-0012). Times are on the page's performance.now() clock, in milliseconds.
export type FretNumber = 1 | 2 | 3 | 4 | 5;
export type FretAction = { kind: "fret down" | "fret up"; fret: FretNumber; time: number };
export type Action = FretAction | { kind: "strum"; time: number } | { kind: "pause"; time: number };
export type Emit = (action: Action) => void;

/**
 * Passes on only real changes of the frets, and can let go of all that are down. Without that, a guitar that is
 * unplugged or a window that loses the keyboard would leave them down forever.
 */
export function trackFrets(emit: Emit) {
  const down = new Set<FretNumber>();
  const isChange = ({ kind, fret }: FretAction) => {
    if (kind === "fret up") return down.delete(fret);
    const isNew = !down.has(fret);
    down.add(fret);
    return isNew;
  };
  const track = (action: Action) => {
    if (!("fret" in action) || isChange(action)) emit(action);
  };
  return {
    emit: track,
    letGo(time: number) {
      for (const fret of [...down]) track({ kind: "fret up", fret, time });
    },
  };
}
