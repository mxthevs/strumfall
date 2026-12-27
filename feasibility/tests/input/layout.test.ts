import { describe, expect, test } from "vitest";
import type { Action } from "../../src/input/action";
import { createComparison, fromGamepad, fromHid, fromUsb } from "../../src/input/layout";
import { type Controls, gamepad, hidReport, usbPacket } from "./guitar-signals";

/** The actions of a series of readings, as "kind fret@time". The first reading comes at 0, the next at 1. */
function actions(read: (controls: Controls) => number | null, readings: Controls[]) {
  const all: string[] = [];
  const compare = createComparison((action: Action) => {
    all.push(`${action.kind}${"fret" in action ? ` ${action.fret}` : ""}@${action.time}`);
  });
  readings.forEach((controls, time) => {
    const pressed = read(controls);
    if (pressed !== null) compare(pressed, time);
  });
  return all;
}

describe.each([
  { reader: "WebHID", read: (controls: Controls) => fromHid(hidReport(controls)), pauses: [] },
  { reader: "WebUSB", read: (controls: Controls) => fromUsb(usbPacket(controls)), pauses: ["pause@1"] },
  { reader: "Gamepad API", read: (controls: Controls) => fromGamepad(gamepad(controls)), pauses: ["pause@1"] },
])("the guitar through $reader", ({ read, pauses }) => {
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

  test("Start pauses, if its place is known", () => {
    expect(actions(read, [{}, { start: true }, { start: true }, {}])).toEqual(pauses);
  });

  test("a fret comes before a strum of the same reading", () => {
    expect(actions(read, [{}, { frets: [2], down: true }])).toEqual(["fret down 2@1", "strum@1"]);
  });

  test("at the start, frets that are down count, and a strum does not", () => {
    expect(actions(read, [{ frets: [3], up: true, start: true }, {}])).toEqual(["fret down 3@0", "fret up 3@1"]);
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
