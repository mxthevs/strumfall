import { expect, test } from "vitest";
import { joinDevices, type Source } from "../../src/input/join-devices";
import type { Control } from "../../src/settings/controls";

test("a fret is down while any device holds it, and strums of both count", () => {
  const seen: string[] = [];
  const devices = joinDevices(({ control, isDown }, source) => seen.push(`${source} ${isDown ? "+" : "-"}${control}`));
  const press = (control: Control, isDown: boolean, source: Source) => {
    return devices.take({ control, isDown, time: 0 }, source);
  };
  press("red", true, "keyboard");
  press("red", true, "pad");
  press("red", false, "keyboard");
  expect(devices.held).toEqual([false, true, false, false, false]);
  expect([devices.isDownOn("red", "keyboard"), devices.isDownOn("red", "pad")]).toEqual([false, true]);
  press("strum-up", true, "keyboard");
  press("strum-up", true, "pad");
  press("red", false, "pad");
  expect(devices.held).toEqual([false, false, false, false, false]);
  expect(seen).toEqual(["keyboard +red", "keyboard +strum-up", "pad +strum-up", "pad -red"]);
});
