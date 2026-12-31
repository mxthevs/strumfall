// The guitar as the Gamepad API shows it. The other two ways need the real build (feasibility/tests/controls.spec.ts).
import { afterEach, expect, test, vi } from "vitest";
import { createPlayDevices } from "../../src/app/play-devices";
import type { Action } from "../../src/input/action";
import { gamepad } from "../input/guitar-signals";

const cleanUp: (() => void)[] = [];
afterEach(() => {
  for (const each of cleanUp.splice(0)) each();
  vi.restoreAllMocks();
});

function open() {
  let pad: ReturnType<typeof gamepad> | null = null;
  vi.spyOn(navigator, "getGamepads").mockImplementation(() => {
    return [pad && ({ ...pad, index: 0, connected: true } as unknown as Gamepad)];
  });
  const actions: string[] = [];
  const onGuitarGone = vi.fn();
  const devices = createPlayDevices({
    onAction: (action: Action, device) => actions.push(`${device} ${action.kind}`),
    ...{ onGuitarGone, isPlaying: () => true, onChange: () => {} },
  });
  const start = () => {
    const stop = devices.open();
    cleanUp.push(stop);
    return stop;
  };
  return {
    ...{ actions, devices, onGuitarGone, start },
    show(controls: Parameters<typeof gamepad>[0] | null) {
      pad = controls && gamepad(controls);
    },
  };
}

test("reads keyboard and guitar until it is stopped, and can begin again (AC-11, AC-14)", async () => {
  const { actions, devices, show, start } = open();
  show({});
  const stop = start();
  expect(devices.guitar.text).toBe("The guitar is connected.");
  await new Promise((done) => setTimeout(done, 20)); // A press that is there at the start is not a new one
  show({ frets: [2], down: true });
  await vi.waitFor(() => expect(actions).toEqual(["guitar fret down", "guitar strum"]));
  expect(devices.held).toEqual([false, true, false, false, false]);
  dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowDown" }));
  expect(actions.at(-1)).toBe("keyboard strum");
  stop();
  expect(devices.held).toEqual([false, false, false, false, false]);
  const before = actions.length;
  dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowDown" }));
  show({ frets: [3] });
  await new Promise((done) => setTimeout(done, 30));
  expect(actions).toHaveLength(before);
  start();
  await vi.waitFor(() => expect(devices.held).toEqual([false, false, true, false, false]));
});

test("tells once that the guitar is gone, but not when nobody plays any more (AC-9)", async () => {
  const { devices, onGuitarGone, show, start } = open();
  show({});
  const stop = start();
  show(null);
  await vi.waitFor(() => expect(onGuitarGone).toHaveBeenCalledOnce());
  expect(devices.guitar.text).toContain("The guitar was disconnected.");
  stop();
  show({});
  start()();
  expect(onGuitarGone).toHaveBeenCalledOnce();
});
