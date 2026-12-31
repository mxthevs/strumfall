import { expect, test } from "vitest";
import { type Device, joinDevices } from "../../src/input/devices";

test("a fret is down while any device holds it, and strums of both count", () => {
  const seen: string[] = [];
  const devices = joinDevices((action, device) => seen.push(`${device} ${action.kind}`));
  const fret = (kind: "fret down" | "fret up", device: Device) => devices.take({ kind, fret: 2, time: 0 }, device);
  fret("fret down", "keyboard");
  fret("fret down", "guitar");
  fret("fret up", "keyboard");
  expect(devices.held).toEqual([false, true, false, false, false]);
  for (const device of ["keyboard", "guitar"] as const) devices.take({ kind: "strum", time: 0 }, device);
  fret("fret up", "guitar");
  expect(devices.held).toEqual([false, false, false, false, false]);
  expect(seen).toEqual(["keyboard fret down", "keyboard strum", "guitar strum", "guitar fret up"]);
});
