// The guided check of the guitar (AC-13): every prompted movement must give exactly the prompted actions.
import type { Action, Emit, FretNumber } from "../../../src/input/action";

export type Step = { say: string; frets: FretNumber[]; strums: number; pauses: number };
export type StepResult = { say: string; tries: number; ok: boolean; skipped: boolean; got: string };

const step = (say: string, frets: FretNumber[], strums = 0, pauses = 0): Step => ({ say, frets, strums, pauses });
export const steps: readonly Step[] = [
  step("Press and release: green", [1]),
  step("Press and release: red", [2]),
  step("Press and release: yellow", [3]),
  step("Press and release: blue", [4]),
  step("Press and release: orange", [5]),
  step("Hold together, then release: green + red", [1, 2]),
  step("Hold together, then release: green + orange", [1, 5]),
  step("Hold together, then release: red + yellow + blue", [2, 3, 4]),
  step("Hold together, then release: all five frets", [1, 2, 3, 4, 5]),
  step("Hold green + yellow, strum once, then release", [1, 3], 1),
  step("Strum up once, without frets", [], 1),
  step("Strum down once, without frets", [], 1),
  step("Press Start once", [], 0, 1),
];

const name = (action: Action) => ("fret" in action ? `${action.kind} ${action.fret}` : action.kind);

/** The number of each action. The order does not matter, because no chord is pressed at one moment. */
function count(names: readonly string[]) {
  const counts = new Map<string, number>();
  for (const each of names) counts.set(each, (counts.get(each) ?? 0) + 1);
  return [...counts]
    .map(([what, times]) => `${what}: ${times}`)
    .sort()
    .join(", ");
}

const expected = ({ frets, strums, pauses }: Step) => {
  return [
    ...frets.flatMap((fret) => [`fret down ${fret}`, `fret up ${fret}`]),
    ...Array<string>(strums).fill("strum"),
    ...Array<string>(pauses).fill("pause"),
  ];
};

export type CheckOptions = {
  /** Calls the function for every action, and returns a function that ends it. */
  listen: (emit: Emit) => () => void;
  /** Shows what to do, with a way to skip it. */
  show: (say: string, skip?: () => void) => void;
  /** Ends the check early. The results are then those of the steps before. */
  signal?: AbortSignal;
  /** Runs before each step, but not before its second try. */
  onStep?: () => void;
  quietMs?: number;
  pauseMs?: number;
  timeoutMs?: number;
};

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Waits until enough happened, and then until nothing happens any more, so that extra actions are noticed. */
function record(
  wanted: number,
  prompt: Step,
  { listen, show, signal, quietMs = 800, timeoutMs = 20_000 }: CheckOptions,
) {
  return new Promise<{ actions: Action[]; skipped: boolean }>((done) => {
    const actions: Action[] = [];
    let quiet: ReturnType<typeof setTimeout> | undefined;
    const finish = (skipped: boolean) => {
      stop();
      clearTimeout(quiet);
      clearTimeout(timeout);
      done({ actions, skipped });
    };
    const stop = listen((action) => {
      actions.push(action);
      clearTimeout(quiet);
      if (actions.length >= wanted) quiet = setTimeout(finish, quietMs, false);
    });
    const timeout = setTimeout(finish, timeoutMs, false);
    signal?.addEventListener("abort", () => finish(true));
    show(prompt.say, () => finish(true));
  });
}

/** Each step may be tried twice, because a finger slips easily (SPK-021). */
export async function runCheck(options: CheckOptions, all: readonly Step[] = steps): Promise<StepResult[]> {
  const results: StepResult[] = [];
  for (const each of all) {
    const wanted = expected(each);
    for (let tries = 1; tries <= 2; tries++) {
      options.show("Let go of everything.");
      await wait(options.pauseMs ?? 700);
      if (options.signal?.aborted) return results;
      if (tries === 1) options.onStep?.();
      const { actions, skipped } = await record(wanted.length, each, options);
      if (options.signal?.aborted) return results;
      const got = count(actions.map(name));
      const ok = got === count(wanted);
      if (!ok && !skipped && tries === 1) continue;
      results.push({ say: each.say, tries, ok, skipped, got: got || "nothing" });
      break;
    }
  }
  return results;
}
