import { describe, expect, test } from "vitest";
import { type Press, toAction } from "../../src/input/action";
import { createPadPresses } from "../../src/input/pad-presses";
import { fromGamepad, fromHid, fromUsb } from "../../src/input/pad-signals";
import { assign, assignmentOf, STANDARD_CONTROLS } from "../../src/settings/controls";
import type { PadState } from "../../src/settings/pad-inputs";
import { gamepad, hidReport, type Signals, usbPacket } from "./guitar-signals";

const STANDARD = assignmentOf(STANDARD_CONTROLS, "guitar", false);

/** The actions of a series of readings, as "kind fret@time". The first reading comes at 0, the next at 1. */
function actions(read: (signals: Signals) => PadState | null, readings: Signals[], assignment = STANDARD) {
  const all: string[] = [];
  const emit = (press: Press) => {
    const action = toAction(press);
    if (action) all.push(`${action.kind}${"fret" in action ? ` ${action.fret}` : ""}@${action.time}`);
  };
  const presses = createPadPresses(() => assignment, emit);
  readings.forEach((signals, time) => {
    const state = read(signals);
    if (state) presses.read(state, time);
  });
  return all;
}
const onlyButtons = (buttons: number | null) => (buttons === null ? null : { buttons, axes: [] });

describe.each([
  { reader: "WebHID", read: (signals: Signals) => onlyButtons(fromHid(hidReport(signals))) },
  { reader: "WebUSB", read: (signals: Signals) => onlyButtons(fromUsb(usbPacket(signals))) },
  { reader: "Gamepad API", read: (signals: Signals) => fromGamepad(gamepad(signals)) },
])("the guitar through $reader", ({ read }) => {
  test.each([1, 2, 3, 4, 5])("fret %i alone, once however often it is reported", (fret) => {
    const down = { frets: [fret] };
    expect(actions(read, [{}, down, down, down, {}, {}])).toEqual([`fret down ${fret}@1`, `fret up ${fret}@4`]);
  });

  test.each([[[1, 2]], [[1, 5]], [[2, 3, 4]], [[1, 2, 3, 4, 5]], [[1, 3]]])("the chord %j", (frets) => {
    expect(actions(read, [{}, { frets }, {}])).toEqual([
      ...frets.map((fret) => `fret down ${fret}@1`),
      ...frets.map((fret) => `fret up ${fret}@2`),
    ]);
  });

  test("both strums, only when they begin", () => {
    expect(actions(read, [{}, { up: true }, { up: true }, {}, { down: true }, {}])).toEqual(["strum@1", "strum@4"]);
  });

  test("Start pauses, once", () => {
    expect(actions(read, [{}, { start: true }, { start: true }, {}])).toEqual(["pause@1"]);
  });

  test("a fret comes before a strum of the same reading", () => {
    expect(actions(read, [{}, { frets: [2], down: true }])).toEqual(["fret down 2@1", "strum@1"]);
  });

  test("at the start, frets that are down count, and a strum does not", () => {
    expect(actions(read, [{ frets: [3], up: true, start: true }, {}])).toEqual(["fret down 3@0", "fret up 3@1"]);
  });

  test("one assignment means the same for every reader (SPEC-010, AC-5)", () => {
    const changed = assign(assign(STANDARD, "green", "button 4"), "strum-up", "button 9");
    const readings = [{}, { frets: [5] }, {}, { frets: [1] }, {}, { start: true }, {}, { up: true }];
    expect(actions(read, readings, changed)).toEqual([
      ...["fret down 1@1", "fret up 1@2", "fret down 5@3", "fret up 5@4", "strum@5", "pause@7"],
    ]);
  });

  test("the whammy bar gives no action", () => {
    expect(actions(read, [{}, { whammy: 0.5 }, { whammy: 1 }, {}])).toEqual([]);
  });
});

test("messages that are something else are left out", () => {
  expect(fromHid(new DataView(new ArrayBuffer(8)))).toBeNull();
  expect(fromUsb(new DataView(new ArrayBuffer(11)))).toBeNull();
  const lights = usbPacket({ frets: [1] });
  lights.setUint8(0, 1);
  expect(fromUsb(lights)).toBeNull();
});

test("a strum lever that reports a diagonal still strums once", () => {
  const strum = (direction: number) => {
    const data = hidReport({});
    data.setUint8(8, direction);
    return fromHid(data);
  };
  expect(new Set([8, 1, 2].map(strum)).size).toBe(1);
  expect(new Set([4, 5, 6].map(strum)).size).toBe(1);
  expect([0, 3, 7, 15].map(strum)).toEqual([0, 0, 0, 0]);
});
