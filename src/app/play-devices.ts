import type { Action } from "../input/action";
import { type Device, joinDevices } from "../input/devices";
import { createGuitar, type GuitarProblem, type GuitarState } from "../input/guitar";
import { type GuitarSupport, guitarSupport } from "../input/guitar-support";
import { readKeyboard } from "../input/keyboard";
import type { GuitarView } from "../ui/play-step";

const PROBLEMS: Readonly<Record<GuitarProblem, string>> = {
  "nothing chosen": "No guitar was chosen.",
  "could not open": "The guitar could not be opened. Close other programs that use it, and connect it again.",
  disconnected: "The guitar was disconnected.",
};

function guitarText({ reader, canChoose, hidesList, problem }: GuitarState, support: GuitarSupport): string {
  if (support === "impossible") return "The guitar does not work in this browser. The keyboard does.";
  if (reader && hidesList) return "A controller is connected. If it is not the guitar, disconnect it.";
  if (reader) return "The guitar is connected.";
  const next = canChoose ? "Connect it, and choose it once." : "Connect it, and press a fret.";
  const doubt = support === "untested" ? " Nobody has tried it in this browser." : "";
  return `${problem ? PROBLEMS[problem] : "No guitar is connected."} ${next}${doubt}`;
}

type Options = {
  onAction: (action: Action, device: Device) => void;
  onGuitarGone: () => void;
  /** The keys belong to the song. Otherwise only its frets are followed. */
  isPlaying: () => boolean;
  onChange: () => void;
};

/** Keyboard and guitar, read from the choice of the part until the player is back in the list (SPEC-009, F-21 to F-23). */
export function createPlayDevices({ onAction, onGuitarGone, isPlaying, onChange }: Options) {
  const devices = joinDevices(onAction);
  const support = guitarSupport(navigator);
  let hadGuitar = false;
  const guitar = createGuitar({
    emit: (action) => devices.take(action, "guitar"),
    onChange({ reader, problem }) {
      if (hadGuitar && problem === "disconnected") onGuitarGone();
      hadGuitar = reader !== null;
      onChange();
    },
  });
  let stopKeyboard: (() => void) | null = null;
  return {
    /** Gives a way to let go of them. */
    open() {
      stopKeyboard ??= readKeyboard((action) => devices.take(action, "keyboard"), isPlaying);
      guitar.start();
      return () => {
        stopKeyboard?.();
        stopKeyboard = null;
        guitar.stop();
      };
    },
    get held() {
      return devices.held;
    },
    get guitar(): GuitarView {
      const { state } = guitar;
      return { text: guitarText(state, support), canChoose: state.canChoose, choose: () => void guitar.choose() };
    },
  };
}
export type PlayDevices = ReturnType<typeof createPlayDevices>;
