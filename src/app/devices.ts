// Keyboard, guitar, and controller: for songs, for menus, and for the player who assigns their controls (SPEC-010).
import { type Action, type Press, toAction } from "../input/action";
import { captureKey } from "../input/capture-key";
import { createGuitar, type GuitarProblem, type GuitarState } from "../input/guitar";
import { type GuitarSupport, guitarSupport } from "../input/guitar-support";
import { joinDevices, type Source } from "../input/join-devices";
import { readKeyboard } from "../input/keyboard";
import { assign, assignmentOf, type Control, type DeviceKind, type PadKind } from "../settings/controls";
import type { ControlsActions, ControlsView } from "../ui/controls-panel";
import type { PadMenuAction } from "../ui/pad-menu";
import type { GuitarView } from "../ui/play-step";
import type { KeptControls } from "./kept-play-settings";
import { createMenuPresses } from "./menu-presses";

const ASSIGNING_LIMIT = 10_000; // Milliseconds without a press (F-9)

/** Milliseconds. Who still presses when a song ends must not choose something in its result. The value is our choice. */
const REST_AFTER_SONG = 500;

const PROBLEMS: Readonly<Record<GuitarProblem, string>> = {
  "nothing chosen": "No guitar was chosen.",
  "could not open": "The guitar could not be opened. Close other programs that use it, and connect it again.",
  disconnected: "The guitar was disconnected.",
};

function guitarText({ reader, canChoose, hidesList, problem }: GuitarState, support: GuitarSupport, kind: PadKind) {
  if (reader && hidesList && kind === "guitar") {
    return "A controller is connected. If it is not the guitar, disconnect it.";
  }
  if (reader) return `The ${kind} is connected.`;
  if (support === "impossible") return "Guitars may not work in this browser. The keyboard does.";
  const next = canChoose ? "Connect it, and choose it once." : "Connect it, and press a fret.";
  return `${problem ? PROBLEMS[problem] : "No guitar is connected."} ${next}`;
}

type Options = {
  controls: KeptControls;
  isLefty: () => boolean;
  onAction: (action: Action, device: DeviceKind) => void;
  onMenuAction: (action: PadMenuAction) => void;
  onGuitarGone: () => void;
  /** Presses belong to a song or the calibration, and not to a menu. */
  isPlaying: () => boolean;
  onChange: () => void;
};

export function createDevices(options: Options) {
  const { controls, isLefty, onAction, onMenuAction, onGuitarGone, isPlaying, onChange } = options;
  const support = guitarSupport(navigator);
  let hadGuitar = false;
  let last: Source = "keyboard";
  let lastSongPress = Number.NEGATIVE_INFINITY;
  let watchers = 0; // Of the list of controls, which shows every press
  let assigning: { device: DeviceKind; control: Control; stop: () => void } | null = null;

  const assignment = (device: DeviceKind) => assignmentOf(controls.state, device, isLefty());
  const kindOf = (source: Source) => (source === "keyboard" ? source : controls.state.padKind);
  const use = (source: Source) => {
    if (last === source) return;
    last = source;
    onChange();
  };
  const menu = createMenuPresses({
    act: onMenuAction,
    isTurned: () => isLefty() && controls.state.padKind === "guitar",
  });

  /** Also right after a song, until the player has stopped pressing. Nobody pauses by accident, so that ends it too. */
  const isForSong = ({ control, time }: Pick<Press, "control" | "time">) => {
    return isPlaying() || (control !== "pause" && time - lastSongPress < REST_AFTER_SONG);
  };

  /** A press counts either in the song or in the menu, depending on where it began (F-16). */
  function takeInMenu(press: Press, belongsToSong: boolean) {
    if (press.isDown && !press.isOld) use("pad");
    if (belongsToSong) menu.leave();
    else menu.take(press);
  }
  function onPress(press: Press, source: Source) {
    if (watchers) onChange();
    const belongsToSong = isForSong(press);
    // Who pauses has stopped, and may use the menu at once
    if (belongsToSong) lastSongPress = press.control === "pause" ? Number.NEGATIVE_INFINITY : press.time;
    const action = toAction(press);
    // Escape in a menu is for the menu. Frets are followed everywhere, because they may be held when the song goes on
    if (action && (isPlaying() || source === "pad" || "fret" in action)) onAction(action, kindOf(source));
    if (source === "pad") takeInMenu(press, belongsToSong);
  }
  const devices = joinDevices(onPress);

  const guitar = createGuitar({
    emit: (press) => devices.take(press, "pad"),
    assignment: () => assignment(controls.state.padKind),
    onChange({ reader, problem }) {
      if (hadGuitar && problem === "disconnected") onGuitarGone();
      hadGuitar = reader !== null;
      if (!reader) {
        last = "keyboard";
        if (assigning?.device !== "keyboard") stopAssigning();
      }
      onChange();
    },
  });

  function stopAssigning() {
    assigning?.stop();
    assigning = null;
  }
  function finish(device: DeviceKind, control: Control, input: string, keyName = "") {
    const { assignments, keyNames } = controls.state;
    stopAssigning();
    controls.change({
      assignments: { ...assignments, [device]: assign(assignment(device), control, input) },
      keyNames: keyName ? { ...keyNames, [input]: keyName } : keyNames,
    });
  }
  function beginAssigning(device: DeviceKind, control: Control) {
    stopAssigning();
    const cancel = () => {
      stopAssigning();
      onChange();
    };
    const timer = setTimeout(cancel, ASSIGNING_LIMIT);
    const stopKeys = captureKey((key) => {
      if (!key) cancel();
      else if (device === "keyboard") finish(device, control, key.code, key.name);
    });
    // Also for a key, so that the guitar does not move the menu meanwhile
    const stopPad = guitar.capture((input) => {
      if (device !== "keyboard") finish(device, control, input);
    });
    const stop = () => {
      clearTimeout(timer);
      stopKeys();
      stopPad();
    };
    assigning = { device, control, stop };
    onChange();
  }

  const guitarView = (): GuitarView => {
    const { state } = guitar;
    return {
      text: guitarText(state, support, controls.state.padKind),
      canChoose: state.canChoose,
      choose: () => void guitar.choose(),
    };
  };
  const actions: ControlsActions = {
    setPadKind(padKind) {
      stopAssigning();
      controls.change({ padKind });
    },
    assign: beginAssigning,
    reset(device) {
      stopAssigning();
      controls.change({ assignments: { ...controls.state.assignments, [device]: null } });
    },
    watch() {
      watchers++;
      return () => {
        watchers--;
        stopAssigning();
      };
    },
  };
  return {
    actions,
    start() {
      readKeyboard({
        emit: (press) => devices.take(press, "keyboard"),
        assignment: () => assignment("keyboard"),
        isForSong,
      });
      // Not for the keys that the menus get from a guitar or controller
      for (const type of ["keydown", "pointerdown"]) {
        addEventListener(type, ({ isTrusted }) => isTrusted && use("keyboard"), { capture: true });
      }
      guitar.start();
    },
    get held() {
      return devices.held;
    },
    /** The one that the player used last, for the hints (F-14). */
    get used(): DeviceKind {
      return kindOf(last);
    },
    get guitar() {
      return guitarView();
    },
    get view(): ControlsView {
      const { padKind, keyNames } = controls.state;
      return {
        padKind,
        guitar: guitarView(),
        assignments: { keyboard: assignment("keyboard"), pad: assignment(padKind) },
        keyNames,
        assigning: assigning && { device: assigning.device, control: assigning.control },
        isDown: devices.isDownOn,
        isMissing: (input) => !guitar.hasInput(input),
      };
    },
  };
}
export type Devices = ReturnType<typeof createDevices>;
