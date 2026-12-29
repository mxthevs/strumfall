// Finds the guitar and reads it in the way that this browser allows (SPEC-001, F-18 and F-19).
import { type Emit, trackFrets } from "./action";
import { createComparison, fromGamepad, guitar } from "./layout";
import type { UnknownSignal } from "./unknown-signals";
import { createWaiting, type Waiting } from "./waiting";
import type { ChosenReader, FromWorker, ToWorker } from "./worker-messages";

export type GuitarState = {
  reader: ChosenReader | "Gamepad API" | null;
  /** The browser can show a list in which the player chooses the guitar. */
  canChoose: boolean;
  /** A controller is connected, and the list would be there without it. The guitar may still be missing. */
  hidesList: boolean;
  problem: "nothing chosen" | "could not open" | "disconnected" | null;
};

const pollEvery = 4; // Milliseconds between two looks at the Gamepad API, which sends no events (ADR-0012)

/** The reader that was verified on this system with the owner's guitar, if the Gamepad API does not show it. */
function readerFor(userAgent: string): ChosenReader | null {
  if (userAgent.includes("Windows") && navigator.hid) return "WebHID";
  if (userAgent.includes("Macintosh") && navigator.usb) return "WebUSB";
  return null;
}

export function createGuitar(emit: Emit, onChange: (state: GuitarState) => void) {
  const chosenReader = readerFor(navigator.userAgent);
  const devices = { WebHID: navigator.hid, WebUSB: navigator.usb, none: undefined }[chosenReader ?? "none"];
  const frets = trackFrets(emit);
  let state: GuitarState = { reader: null, canChoose: chosenReader !== null, hidesList: false, problem: null };
  let stopReading: (() => void) | null = null;
  let measureAgain = () => {};
  let waiting: Waiting | null = null;
  let disconnections = 0;
  const failures = new Map<string, number>();
  let signals: UnknownSignal[] = [];

  function change(next: Partial<GuitarState>) {
    state = { ...state, ...next };
    onChange(state);
  }

  function end(problem: GuitarState["problem"]) {
    if (problem === "disconnected") disconnections++;
    stopReading?.();
    stopReading = null;
    frets.letGo(performance.now());
    change({ reader: null, canChoose: chosenReader !== null, hidesList: false, problem });
  }

  function readGamepad(index: number) {
    if (stopReading) return; // Otherwise a press could count twice
    const measured = createWaiting();
    const compare = createComparison(frets.emit);
    const timer = setInterval(() => {
      const pad = navigator.getGamepads()[index];
      if (!pad?.connected) {
        end("disconnected");
        return;
      }
      const now = performance.now();
      measured.read(now);
      compare(fromGamepad(pad), now);
    }, pollEvery);
    const summary = setInterval(() => {
      waiting = measured.result();
    }, 1000);
    measureAgain = measured.reset;
    stopReading = () => {
      clearInterval(timer);
      clearInterval(summary);
    };
    change({ reader: "Gamepad API", canChoose: false, hidesList: chosenReader !== null, problem: null });
  }

  function readInWorker(reader: ChosenReader) {
    if (stopReading) return;
    const worker = new Worker(new URL("./guitar.worker.ts", import.meta.url), { type: "module" });
    const send = (message: ToWorker) => worker.postMessage(message);
    const failed = (error: string) => {
      failures.set(error, (failures.get(error) ?? 0) + 1);
      end(state.reader ? "disconnected" : "could not open");
    };
    worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if (data.kind === "action") frets.emit({ ...data.action, time: data.action.time - performance.timeOrigin });
      else if (data.kind === "waiting") waiting = data.waiting;
      else if (data.kind === "reading") change({ reader, problem: null });
      else if (data.kind === "ended") failed(data.error);
      else signals.push(data.signal);
    };
    worker.onerror = () => failed("the worker did not start");
    measureAgain = () => send({ kind: "measure again" });
    stopReading = () => worker.terminate();
    change({ canChoose: false, problem: null });
    send({ kind: "start", reader });
  }

  /** Reads the guitar without a question if the browser remembers it. */
  async function readRemembered() {
    try {
      const known = (await devices?.getDevices()) ?? [];
      if (chosenReader && known.some(isGuitar)) readInWorker(chosenReader);
    } catch (error) {
      // A page inside another one may not be allowed to look. The player can still try to choose the guitar
      const name = error instanceof Error ? error.name : "an unknown error";
      failures.set(name, (failures.get(name) ?? 0) + 1);
    }
  }

  return {
    /** Looks for a guitar from now on. It may report a change at once. */
    start() {
      addEventListener("gamepadconnected", ({ gamepad }) => readGamepad(gamepad.index));
      // One that was used while the page was still starting sends no second event
      const present = navigator.getGamepads().find((pad) => pad?.connected);
      if (present) readGamepad(present.index);
      devices?.addEventListener("connect", () => void readRemembered());
      devices?.addEventListener("disconnect", (event) => {
        const { device } = event as Event & { device?: DeviceFilter };
        if (state.reader === chosenReader && device && isGuitar(device)) end("disconnected");
      });
      void readRemembered();
    },
    get state() {
      return state;
    },
    /** Must run directly on a click, because the browser then shows its list. */
    async choose() {
      if (!chosenReader || !state.canChoose) return;
      try {
        if (chosenReader === "WebHID") {
          const chosen = await navigator.hid?.requestDevice({ filters: [guitar] });
          if (!chosen?.length) throw new DOMException("Nothing chosen", "NotFoundError");
        } else await navigator.usb?.requestDevice({ filters: [guitar] });
      } catch (error) {
        const nothing = error instanceof DOMException && error.name === "NotFoundError";
        change({ problem: nothing ? "nothing chosen" : "could not open" });
        return;
      }
      readInWorker(chosenReader);
    },
    /** Forgets the readings so far, and the signals without a meaning. */
    measureAgain() {
      waiting = null;
      signals = [];
      measureAgain();
    },
    get facts() {
      return { reader: state.reader, waiting, disconnections, failures, signals };
    },
  };
}
export type Guitar = ReturnType<typeof createGuitar>;

function isGuitar({ vendorId, productId }: DeviceFilter) {
  return vendorId === guitar.vendorId && productId === guitar.productId;
}
