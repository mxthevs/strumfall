import { expect, test } from "vitest";
import { noCalibration, toCalibration } from "../../src/settings/calibration";

test("damaged saved values are zeros (F-29)", () => {
  expect(toCalibration({ sound: -40.5, picture: -3, more: 1 })).toEqual({ sound: -40.5, picture: -3 });
  for (const saved of [
    undefined,
    null,
    5,
    "x",
    {},
    { sound: 1 },
    { sound: "1", picture: 0 },
    { sound: Number.NaN, picture: 0 },
  ]) {
    expect(toCalibration(saved)).toEqual(noCalibration);
  }
});
