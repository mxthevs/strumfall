// Finds the guitar or controller and reads it in the way that this browser allows (SPEC-010, F-4 to F-7, and ADR-0012).
import type { Assignment } from "../settings/controls";
import { type PadState, understandPadInput } from "../settings/pad-inputs";
import { type EmitPress, trackPresses } from "./action";
import { capturePad } from "./capture-pad";
import type { ChosenReader, FromWorker, ToWorker } from "./guitar-messages";
import { createPadPresses } from "./pad-presses";
import { fromGamepad, GUITAR, isGuitar } from "./pad-signals";
import { createWaiting, type Waiting } from "./waiting";

export type GuitarProblem = "nothing chosen" | "could not open" | "disconnected";
export type GuitarState = {
  reader: ChosenReader | "Gamepad API" | null;
  /** The browser can show a list in which the player chooses the guitar. */
  canChoose: boolean;
  /** A controller is connected, and the list would be there without it. The guitar may still be missing. */
  hidesList: boolean;
  problem: GuitarProblem | null;
};
type GuitarOptions = {
  emit: EmitPress;
  /** What the player pressed for each control. Another one counts from the next reading on. */
  assignment: () => Assignment;
  onChange: (state: GuitarState) => void;
  /** With the name of the browser's error, never its text. */
  onReadFailed?: (error: string) => void;
};

type OnState = (state: PadState, time: number) => void;
/** One way of reading that goes on until it is stopped. */
type Reading = {
  stop: () => void;
  measureAgain: () => void;
  readonly waiting: Waiting | null;
};

const POLL_EVERY = 4; // Milliseconds between two looks at the Gamepad API, which sends no events (ADR-0012)

/** The reader that was verified on this system with the tested guitar, if the Gamepad API does not show it. */
function readerFor(userAgent: string): ChosenReader | null {
  if (userAgent.includes("Windows") && navigator.hid) return "WebHID";
  if (userAgent.includes("Macintosh") && navigator.usb) return "WebUSB";
  return null;
}

function pollGamepad(index: number, onState: OnState, onGone: () => void): Reading {
  const measured = createWaiting();
  const timer = setInterval(() => {
    const pad = navigator.getGamepads()[index];
    if (!pad?.connected) {
      onGone();
      return;
    }
    const now = performance.now();
    measured.read(now);
    onState(fromGamepad(pad), now);
  }, POLL_EVERY);
  return {
    stop: () => clearInterval(timer),
    measureAgain: measured.reset,
    get waiting() {
      return measured.result();
    },
  };
}

type WorkerCallbacks = { onState: OnState; onReading: () => void; onEnded: (error: string) => void };
function readInWorker(reader: ChosenReader, { onState, onReading, onEnded }: WorkerCallbacks): Reading {
  const worker = new Worker(new URL("./guitar.worker.ts", import.meta.url), { type: "module" });
  const send = (message: ToWorker) => worker.postMessage(message);
  let waiting: Waiting | null = null;
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    if (data.kind === "buttons") onState({ buttons: data.buttons, axes: [] }, data.time - performance.timeOrigin);
    else if (data.kind === "waiting") waiting = data.waiting;
    else if (data.kind === "reading") onReading();
    else onEnded(data.error);
  };
  worker.onerror = () => onEnded("the worker did not start");
  send({ kind: "start", reader });
  return {
    stop: () => worker.terminate(),
    measureAgain() {
      waiting = null;
      send({ kind: "measure again" });
    },
    get waiting() {
      return waiting;
    },
  };
}

export function createGuitar({ emit, assignment, onChange, onReadFailed = () => {} }: GuitarOptions) {
  const chosenReader = readerFor(navigator.userAgent);
  const devices = { WebHID: navigator.hid, WebUSB: navigator.usb, none: undefined }[chosenReader ?? "none"];
  const tracked = trackPresses(emit);
  const presses = createPadPresses(assignment, tracked.emit);
  let last: PadState | null = null;
  let padIndex: number | null = null; // In the Gamepad API
  let capture: OnState | null = null; // While the player assigns a control
  let isAway = false; // The window has lost the keyboard, so presses belong to another program (F-4)
  let looking: AbortController | null = null; // Null while nobody wants the guitar
  let state: GuitarState = { reader: null, canChoose: chosenReader !== null, hidesList: false, problem: null };
  let reading: Reading | null = null;

  function change(next: Partial<GuitarState>) {
    state = { ...state, ...next };
    onChange(state);
  }
  const onState: OnState = (now, time) => {
    last = now;
    if (isAway) return;
    if (capture) capture(now, time);
    else presses.read(now, time);
  };
  const rest = () => {
    presses.forget();
    tracked.letGo(performance.now());
  };
  /** From here on, presses count again, but not those that are already down. */
  const goOn = () => {
    if (last && !isAway && !capture) presses.read(last, performance.now());
  };
  function end(problem: GuitarProblem | null) {
    reading?.stop();
    reading = null;
    last = null;
    padIndex = null;
    rest();
    change({ reader: null, canChoose: chosenReader !== null, hidesList: false, problem });
  }

  function useGamepad(index: number) {
    if (reading) return; // Otherwise a press could count twice
    padIndex = index;
    reading = pollGamepad(index, onState, () => end("disconnected"));
    change({ reader: "Gamepad API", canChoose: false, hidesList: chosenReader !== null, problem: null });
  }
  function useWorker(reader: ChosenReader) {
    if (reading) return;
    reading = readInWorker(reader, {
      onState,
      onReading: () => change({ reader, problem: null }),
      onEnded(error) {
        onReadFailed(error);
        end(state.reader ? "disconnected" : "could not open");
      },
    });
    change({ canChoose: false, problem: null });
  }

  /** Reads the guitar without a question if the browser remembers it. */
  async function readRemembered() {
    try {
      const known = (await devices?.getDevices()) ?? [];
      if (looking && chosenReader && known.some(isGuitar)) useWorker(chosenReader);
    } catch (error) {
      // A page inside another one may not be allowed to look. The player can still try to choose the guitar
      onReadFailed(error instanceof Error ? error.name : "an unknown error");
    }
  }
  /** Shows the browser's list. Rejects if nothing was chosen. */
  async function ask() {
    const filters = [GUITAR];
    if (chosenReader === "WebUSB") {
      await navigator.usb?.requestDevice({ filters });
      return;
    }
    const chosen = await navigator.hid?.requestDevice({ filters });
    if (!chosen?.length) throw new DOMException("Nothing chosen", "NotFoundError");
  }

  return {
    /** Looks for a guitar from now on. It may report a change at once. */
    start() {
      looking = new AbortController();
      const { signal } = looking;
      addEventListener("gamepadconnected", ({ gamepad }) => useGamepad(gamepad.index), { signal });
      // One that was used while the page was still starting sends no second event
      const present = navigator.getGamepads().find((pad) => pad?.connected);
      if (present) useGamepad(present.index);
      devices?.addEventListener("connect", () => void readRemembered(), { signal });
      const setAway = (next: boolean) => {
        isAway = next;
        if (isAway) rest();
        else goOn();
      };
      addEventListener("blur", () => setAway(true), { signal });
      addEventListener("focus", () => setAway(false), { signal });
      const onDisconnect = (event: Event) => {
        const { device } = event as Event & { device?: DeviceFilter };
        if (state.reader === chosenReader && device && isGuitar(device)) end("disconnected");
      };
      devices?.addEventListener("disconnect", onDisconnect, { signal });
      void readRemembered();
    },
    /** Nobody plays any more. It can start again later. */
    stop() {
      looking?.abort();
      looking = null;
      end(null);
    },
    get state() {
      return state;
    },
    /** Must run directly on a click, because the browser then shows its list. */
    async choose() {
      if (!chosenReader || !state.canChoose) return;
      try {
        await ask();
      } catch (error) {
        const isNothing = error instanceof DOMException && error.name === "NotFoundError";
        change({ problem: isNothing ? "nothing chosen" : "could not open" });
        return;
      }
      if (looking) useWorker(chosenReader);
    },
    /** The next control that is pressed is told here, and does nothing else. Gives a way to stop waiting for it. */
    capture(onInput: (input: string) => void) {
      const mine = capturePad(onInput);
      if (last) mine(last, performance.now());
      rest();
      capture = mine;
      return () => {
        if (capture !== mine) return;
        capture = null;
        goOn();
      };
    },
    /** Whether what is connected has this button or axis. True as long as nobody knows. */
    hasInput(input: string) {
      const pad = padIndex === null ? null : navigator.getGamepads()[padIndex];
      const wanted = understandPadInput(input);
      if (!pad || !wanted) return true;
      return "button" in wanted ? wanted.button < pad.buttons.length : wanted.axis < pad.axes.length;
    },
    /** How long presses wait until they are read. Null without a guitar. */
    get waiting() {
      return reading?.waiting ?? null;
    },
    /** Forgets the readings so far. */
    measureAgain: () => reading?.measureAgain(),
  };
}
export type Guitar = ReturnType<typeof createGuitar>;
