// Connects the devices with the page, the songs, and the report.
import { type Action, type Emit, type Press, toAction } from "../../../src/input/action";
import { createGuitar, type GuitarState } from "../../../src/input/guitar";
import { guitarSupport } from "../../../src/input/guitar-support";
import { readKeyboard } from "../../../src/input/keyboard";
import type { Waiting } from "../../../src/input/waiting";
import { assignmentOf, STANDARD_CONTROLS } from "../../../src/settings/controls";
import { runCheck, type StepResult } from "../input/check";
import type { ControlsView } from "../ui/controls-panel";

const busyMs = 10; // In every frame (AC-14)
const measureSeconds = 15;

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Keeps the page busy, to show whether the guitar is still read in time. */
function keepBusy() {
  let on = true;
  const frame = () => {
    if (!on) return;
    for (const until = performance.now() + busyMs; performance.now() < until; );
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return () => {
    on = false;
  };
}

function guitarText({ reader, canChoose, hidesList, problem }: GuitarState) {
  if (hidesList) {
    return "A controller is connected. If it is not the guitar, disconnect it. Then the guitar can be chosen here.";
  }
  if (reader) return "The guitar or controller is connected.";
  const how = canChoose
    ? "Press Choose the guitar and pick it from the browser's list. It may take about five seconds to appear there. " +
      "Edge asks again after a restart."
    : "Press any fret on the guitar.";
  const support = guitarSupport(navigator);
  if (support === "impossible") {
    return "This guitar does not work in Safari. Use Chrome on a Mac, or play with the keyboard.";
  }
  const untested = support === "tested" ? "" : " Guitars were not tested in this browser on this system.";
  return `${problem ? `${problems[problem]} ` : ""}${how}${untested}`;
}
const problems = {
  "nothing chosen": "No guitar was chosen.",
  "could not open": "The browser could not open the guitar. Close other pages and programs that use it.",
  disconnected: "The guitar was disconnected.",
};

const waitingText = ({ readings, perSecond, medianMs, p99Ms, longestMs }: Waiting) => {
  const ms = (value: number) => `${value.toFixed(2)} ms`;
  return `${readings} readings, ${Math.round(perSecond)} per second, waiting time: median ${ms(medianMs)}, 99% below ${ms(p99Ms)}, longest gap ${ms(longestMs)}`;
};

const resultText = ({ say, tries, ok, skipped, got }: StepResult) => {
  return `${say}: ${ok ? "ok" : "NOT as expected"}${tries > 1 ? ", second try" : ""}${skipped ? ", skipped" : ""}${ok ? "" : `, got ${got}`}`;
};

export function createControls(
  onOpenFailed: () => void,
  onView: (view: ControlsView) => void,
  onAction: (action: Action, isKeyboard: boolean) => void,
  onGuitarLost: () => void,
) {
  const held = new Set<number>();
  const listeners = new Set<Emit>();
  let last = "";
  let prompt: ControlsView["prompt"] = null;
  let checkLines: string[] = [];
  let counted = 0;
  let running: AbortController | null = null;
  let hadGuitar = false;
  let disconnections = 0;
  const failures = new Map<string, number>();

  const heldFrets = () => [1, 2, 3, 4, 5].map((fret) => held.has(fret));
  const current = (): ControlsView => {
    return {
      guitar: guitarText(guitar.state),
      canChoose: guitar.state.canChoose,
      canCheck: guitar.state.reader !== null && prompt === null,
      held: heldFrets(),
      last,
      prompt,
      results: checkLines,
    };
  };
  const view = () => onView(current());
  const show = (say: string | null, skip?: () => void) => {
    prompt = say === null ? null : { say, skip };
    view();
  };
  const handle = (action: Action, isKeyboard: boolean) => {
    if (action.kind === "fret down") held.add(action.fret);
    else if (action.kind === "fret up") held.delete(action.fret);
    else {
      counted++;
      last = `${action.kind === "strum" ? "Strum" : "Pause"} (${counted})`;
    }
    view();
    onAction(action, isKeyboard);
  };
  const guitar = createGuitar({
    assignment: () => assignmentOf(STANDARD_CONTROLS, "guitar", false),
    emit(press) {
      const action = toAction(press);
      if (!action) return;
      handle(action, false);
      for (const listener of listeners) listener(action);
    },
    onReadFailed(error) {
      failures.set(error, (failures.get(error) ?? 0) + 1);
    },
    onChange(state) {
      if (state.problem === "disconnected" && hadGuitar) disconnections++;
      if (state.problem === "could not open") onOpenFailed();
      if (!state.reader) running?.abort();
      if (hadGuitar && !state.reader) onGuitarLost();
      hadGuitar = state.reader !== null;
      view();
    },
  });
  async function check() {
    if (prompt || !guitar.state.reader) return;
    const { reader } = guitar.state;
    checkLines = [];
    running = new AbortController();
    const { signal } = running;
    const results = await runCheck({
      listen(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      show,
      signal,
      onStep: guitar.measureAgain,
    });
    checkLines = [`Reader: ${reader}`, ...results.map(resultText)];
    if (!signal.aborted) {
      show(`Play anything for ${measureSeconds} seconds, with many strums.`);
      const rest = keepBusy();
      guitar.measureAgain();
      await wait(measureSeconds * 1000);
      const { waiting } = guitar;
      rest();
      const result = signal.aborted || !waiting ? "not measured" : waitingText(waiting);
      checkLines.push(`Page busy for ${busyMs} ms in every frame: ${result}`);
    }
    if (signal.aborted) checkLines.push("Ended early, because the guitar was disconnected");
    running = null;
    show(null);
  }

  return {
    get view() {
      return current();
    },
    /** From green to orange. */
    get held() {
      return heldFrets();
    },
    /** Shows the controls and reads the devices from now on. */
    start() {
      const emit = (press: Press) => {
        const action = toAction(press);
        if (action) handle(action, true);
      };
      readKeyboard({ emit, assignment: () => assignmentOf(STANDARD_CONTROLS, "keyboard", false) });
      view();
      guitar.start();
    },
    choose: guitar.choose,
    check,
    /** The lines of the report (F-35). */
    lines(): string[] {
      const { waiting } = guitar;
      const { reader } = guitar.state;
      return [
        `Reader: ${reader ?? "none"}`,
        ...(waiting ? [`Since the start or the last check: ${waitingText(waiting)}`] : []),
        `Disconnections: ${disconnections}`,
        ...[...failures].map(([error, count]) => `Reading ended with ${error}: ${count}`),
        ...(checkLines.length ? ["Guided check:", ...checkLines.map((line) => `  ${line}`)] : []),
      ];
    },
  };
}
