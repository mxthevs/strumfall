// The guitar as the Gamepad API shows it. The other two ways need the real build (feasibility/tests/controls.spec.ts).
import { afterEach, expect, test, vi } from "vitest";
import { createDevices } from "../../src/app/devices";
import { createKeptControls } from "../../src/app/kept-play-settings";
import { createKeptSettings } from "../../src/app/kept-settings";
import type { Action } from "../../src/input/action";
import { keepInMemory } from "../../src/storage/in-memory";
import { gamepad } from "../input/guitar-signals";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** Timers run only when a test lets them, so that every reading of the controller is at a known moment. */
function open() {
  vi.useFakeTimers();
  let pad: ReturnType<typeof gamepad> | null = gamepad({});
  vi.spyOn(navigator, "getGamepads").mockImplementation(() => {
    return [pad && ({ ...pad, index: 0, connected: true } as unknown as Gamepad)];
  });
  const state = { isPlaying: false };
  const actions: string[] = [];
  const menu: string[] = [];
  const onGuitarGone = vi.fn();
  const controls = createKeptControls(
    createKeptSettings(keepInMemory(), () => {}),
    () => {},
  );
  const devices = createDevices({
    controls,
    isLefty: () => false,
    onAction: (action: Action, device) => actions.push(`${device} ${action.kind}`),
    onMenuAction: (action) => menu.push(action),
    isPlaying: () => state.isPlaying,
    ...{ onGuitarGone, onChange: () => {} },
  });
  devices.start();
  const show = (signals: Parameters<typeof gamepad>[0] | null) => {
    pad = signals && gamepad(signals);
    vi.advanceTimersByTime(8);
  };
  show({});
  const key = (code: string, more: KeyboardEventInit = {}) => {
    dispatchEvent(new KeyboardEvent("keydown", { code, cancelable: true, ...more }));
    dispatchEvent(new KeyboardEvent("keyup", { code }));
  };
  return { state, actions, menu, onGuitarGone, controls, devices, show, key };
}

test("presses are for the song or for the menu, depending on when they began (AC-9)", () => {
  const { state, actions, menu, show, key, devices } = open();
  show({ frets: [1] });
  expect(menu).toEqual(["choose"]);
  state.isPlaying = true;
  show({ frets: [1], down: true });
  expect(devices.held).toEqual([true, false, false, false, false]); // It counts as held, and was no press of the song
  show({});
  key("ArrowDown");
  expect(actions).toEqual(["guitar fret down", "guitar strum", "guitar fret up", "keyboard strum"]);
  state.isPlaying = false;
  key("ArrowDown");
  key("Escape");
  expect(actions).toHaveLength(4);
  expect(menu).toEqual(["choose"]);
});

test("the player says whether it is a guitar, which songs then know (AC-6)", () => {
  const { state, actions, devices, show } = open();
  state.isPlaying = true;
  show({ down: true });
  devices.actions.setPadKind("controller");
  show({});
  show({ down: true });
  expect(actions).toEqual(["guitar strum", "controller strum"]);
  expect(devices.guitar.text).toBe("The controller is connected.");
});

test("a window without the keyboard ignores the guitar, and lets go of it (AC-9)", () => {
  const { menu, devices, show } = open();
  show({ frets: [2] });
  dispatchEvent(new Event("blur"));
  expect(devices.held).toEqual([false, false, false, false, false]);
  show({});
  show({ frets: [1], up: true });
  dispatchEvent(new Event("focus"));
  expect(menu).toEqual(["back"]);
  show({});
  show({ up: true });
  expect(menu).toEqual(["back", "up"]);
});

test("a control is assigned by pressing it, which does nothing else (AC-2, AC-3)", () => {
  const { menu, devices, controls, show, key } = open();
  show({ frets: [1] }); // It chose the row
  devices.actions.assign("guitar", "strum-up");
  show({ frets: [1] });
  expect(devices.view.assigning).toEqual({ device: "guitar", control: "strum-up" });
  show({});
  show({ start: true });
  expect(devices.view.assigning).toBeNull();
  expect(devices.view.assignments.pad).toMatchObject({ "strum-up": "button 9", pause: "button 12" });
  expect(controls.state.assignments.keyboard).toBeNull();
  show({});
  show({ start: true });
  expect(menu).toEqual(["choose", "up"]);

  devices.actions.assign("keyboard", "green");
  key("KeyA", { key: "q" });
  expect(devices.view.keyNames).toEqual({ KeyA: "q" });
  devices.actions.assign("keyboard", "green");
  key("Escape", { key: "Escape" });
  expect(devices.view.assigning).toBeNull();
  devices.actions.assign("keyboard", "green");
  vi.advanceTimersByTime(10_000);
  expect(devices.view.assigning).toBeNull();
  expect(devices.view.assignments.keyboard.green).toBe("KeyA");
  devices.actions.reset("guitar");
  expect(devices.view.assignments.pad["strum-up"]).toBe("button 12");
});

test("tells once that the guitar is gone, and the hints go back to the keyboard", () => {
  const { devices, onGuitarGone, show } = open();
  show({ frets: [3] });
  expect(devices.used).toBe("guitar");
  show(null);
  expect(onGuitarGone).toHaveBeenCalledOnce();
  expect(devices.used).toBe("keyboard");
  expect(devices.guitar.text).toContain("The guitar was disconnected.");
  expect(devices.held).toEqual([false, false, false, false, false]);
});

test("says when an assigned button is not on the device", () => {
  const { devices, controls } = open();
  const { pad } = devices.view.assignments;
  controls.change({ assignments: { ...controls.state.assignments, guitar: { ...pad, green: "button 20" } } });
  expect([devices.view.isMissing("button 20"), devices.view.isMissing("button 16")]).toEqual([true, false]);
});
