import { expect, test } from "vitest";
import { guitarSupport } from "../../src/input/guitar-support";

test.each([
  ["(Windows NT 10.0) Chrome/159.0 Safari/537.36 Edg/159.0", "Google Inc.", "tested"],
  ["(Windows NT 10.0) Gecko/20100101 Firefox/162.0", "", "tested"],
  ["(Macintosh; Intel) Chrome/159.0 Safari/537.36", "Google Inc.", "tested"],
  ["(Windows NT 10.0) Chrome/159.0 Safari/537.36", "Google Inc.", "untested"],
  ["(Macintosh; Intel) Chrome/159.0 Safari/537.36 Edg/159.0", "Google Inc.", "untested"],
  ["(X11; Linux x86_64) Chrome/159.0 Safari/537.36", "Google Inc.", "untested"],
  ["(Macintosh; Intel) Version/26.0 Safari/605.1.15", "Apple Computer, Inc.", "impossible"],
])("%s", (agent, vendor, support) => {
  expect(guitarSupport({ userAgent: `Mozilla/5.0 ${agent}`, vendor })).toBe(support);
});
