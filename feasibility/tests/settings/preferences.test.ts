import { expect, test } from "vitest";
import { toPreferences, usualPreferences } from "../../src/settings/preferences";

test("missing or damaged preferences become the usual ones, each for itself", () => {
  expect(usualPreferences).toEqual({ volume: 100, optionalStrumming: true, resolution: "automatic" });
  for (const saved of [
    undefined,
    null,
    5,
    {},
    { volume: 101, optionalStrumming: 1 },
    { volume: Number.NaN, resolution: 541 },
  ]) {
    expect(toPreferences(saved)).toEqual(usualPreferences);
  }
  expect(toPreferences({ volume: 0, optionalStrumming: "no" })).toMatchObject({ volume: 0, optionalStrumming: true });
  expect(toPreferences({ volume: -1, optionalStrumming: false })).toMatchObject({
    volume: 100,
    optionalStrumming: false,
  });
  expect(toPreferences({ resolution: 720 }).resolution).toBe(720);
});
