import { expect, test } from "vitest";
import { starTurn } from "../../../src/rendering/highway/notes";

test("stars turn clockwise for the player, once in four seconds (F-31)", () => {
  // A rotation by this angle around the upward axis moves the far point of the star, which is up on the screen, to:
  const x = (seconds: number) => -Math.sin(starTurn(seconds));
  const up = (seconds: number) => Math.cos(starTurn(seconds));
  expect(x(1)).toBeCloseTo(1); // To the right after a quarter
  expect(up(2)).toBeCloseTo(-1);
  expect(x(3)).toBeCloseTo(-1);
  expect(up(4)).toBeCloseTo(1);
});
