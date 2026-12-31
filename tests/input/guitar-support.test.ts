import { expect, test } from "vitest";
import { mayReadGuitars } from "../../src/input/guitar-support";

test.each([
  ["Edge and Chrome", "Google Inc.", true],
  ["Firefox", "", true],
  ["Safari", "Apple Computer, Inc.", false],
])("%s", (_, vendor, mayRead) => {
  expect(mayReadGuitars({ vendor })).toBe(mayRead);
});
