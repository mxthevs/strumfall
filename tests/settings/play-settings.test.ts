import { expect, test } from "vitest";
import { STANDARD_PLAY_SETTINGS, toGain, understandPlaySettings } from "../../src/settings/play-settings";

test("takes over what fits, and nothing else (AC-12)", () => {
  const settings = { volume: 40, timing: -45, hasOptionalStrumming: false };
  expect(understandPlaySettings({ ...settings, more: 1 })).toEqual(settings);
  for (const wrong of [
    ...[null, "loud", {}, { ...settings, volume: 101 }, { ...settings, volume: "40" }, { ...settings, timing: 251 }],
    ...[
      { ...settings, timing: 0.5 },
      { ...settings, timing: Number.NaN },
      { ...settings, hasOptionalStrumming: 1 },
    ],
  ]) {
    expect(understandPlaySettings(wrong)).toBeUndefined();
  }
  expect(understandPlaySettings(STANDARD_PLAY_SETTINGS)).toEqual(STANDARD_PLAY_SETTINGS);
});

test("the volume rises slowly at first", () => {
  expect([0, 50, 100].map(toGain)).toEqual([0, 0.25, 1]);
});
