import { afterEach, expect, test, vi } from "vitest";
import type { Action, Emit } from "../../../src/input/action";
import { type CheckOptions, runCheck, type Step, steps } from "../../src/input/check";

afterEach(() => vi.useRealTimers());

const quick = { quietMs: 15, pauseMs: 1, timeoutMs: 60 };

/** A player that reacts to each prompt. `play` returns the actions for a step and a try. */
function player(play: (step: Step, attempt: number) => Action[] | "skip") {
  let emit: Emit = () => {};
  const tries = new Map<string, number>();
  const options: CheckOptions = {
    ...quick,
    listen(listener) {
      emit = listener;
      return () => {
        emit = () => {};
      };
    },
    show(say, skip) {
      const step = steps.find((each) => each.say === say);
      if (!step) return;
      const attempt = (tries.get(say) ?? 0) + 1;
      tries.set(say, attempt);
      const actions = play(step, attempt);
      if (actions === "skip") skip?.();
      else {
        setTimeout(() => {
          for (const action of actions) emit(action);
        });
      }
    },
  };
  return options;
}

const exactly = ({ frets, strums, pauses }: Step): Action[] => {
  return [
    ...frets.map((fret) => ({ kind: "fret down" as const, fret, time: 0 })),
    ...Array.from({ length: strums }, () => ({ kind: "strum" as const, time: 0 })),
    ...Array.from({ length: pauses }, () => ({ kind: "pause" as const, time: 0 })),
    ...frets.toReversed().map((fret) => ({ kind: "fret up" as const, fret, time: 0 })),
  ];
};

test("covers each fret, five chords, both strums, and the pause", () => {
  expect(steps.filter(({ frets }) => frets.length === 1).flatMap(({ frets }) => frets)).toEqual([1, 2, 3, 4, 5]);
  expect(steps.filter(({ frets }) => frets.length > 1)).toHaveLength(5);
  expect(steps.filter(({ frets, strums }) => !frets.length && strums)).toHaveLength(2);
  expect(steps.filter(({ pauses }) => pauses)).toHaveLength(1);
});

test("an exact player passes every step on the first try", async () => {
  const results = await runCheck(player(exactly));
  expect(results).toHaveLength(steps.length);
  expect(results.every(({ ok, tries, skipped }) => ok && tries === 1 && !skipped)).toBe(true);
});

test("a press that counts twice fails, also on the second try", async () => {
  const results = await runCheck(player((step) => exactly(step).flatMap((action) => [action, action])));
  expect(results.every(({ ok, tries }) => !ok && tries === 2)).toBe(true);
  expect(results[0]?.got).toBe("fret down 1: 2, fret up 1: 2");
});

test("a slip may be repeated once", async () => {
  const [result] = await runCheck(
    player((step, attempt) => [...exactly(step), ...(attempt === 1 ? exactly(step) : [])]),
    steps.slice(0, 1),
  );
  expect(result).toMatchObject({ ok: true, tries: 2 });
});

test("nothing at all ends by itself, and a skipped step is not repeated", async () => {
  const [silent] = await runCheck(
    player(() => []),
    steps.slice(0, 1),
  );
  expect(silent).toMatchObject({ ok: false, tries: 2, skipped: false, got: "nothing" });
  const [skipped] = await runCheck(
    player(() => "skip"),
    steps.slice(0, 1),
  );
  expect(skipped).toMatchObject({ ok: false, tries: 1, skipped: true });
});

test("waits until nothing more happens, so that a late extra action is noticed", async () => {
  vi.useFakeTimers();
  let emit: Emit = () => {};
  const running = runCheck(
    {
      quietMs: 800,
      pauseMs: 1,
      listen(listener) {
        emit = listener;
        return () => {};
      },
      show: () => {},
    },
    steps.slice(10, 11),
  );
  await vi.advanceTimersByTimeAsync(1);
  for (const pause of [700, 700, 800]) {
    emit({ kind: "strum", time: 0 });
    await vi.advanceTimersByTimeAsync(pause);
  }
  await vi.runAllTimersAsync(); // The second try, in which nothing happens
  expect((await running)[0]).toMatchObject({ ok: false, tries: 2, got: "nothing" });
});

test("a second try does not begin a new step, so what the first one found is kept", async () => {
  let begun = 0;
  const onStep = () => {
    begun++;
  };
  const [result] = await runCheck({ ...player(() => []), onStep }, steps.slice(0, 1));
  expect(result?.tries).toBe(2);
  expect(begun).toBe(1);
});

test("ends at once when it is told to, with the steps so far", async () => {
  const ending = new AbortController();
  const options = player((step) => {
    if (step !== steps[1]) return exactly(step);
    setTimeout(() => ending.abort());
    return [];
  });
  const results = await runCheck({ ...options, timeoutMs: 60_000, signal: ending.signal });
  expect(results.map(({ say }) => say)).toEqual([steps[0]?.say]);
});
