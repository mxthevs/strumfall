import { expect, test } from "vitest";
import { knownHidBits } from "../../src/input/layout";
import { createSearch } from "../../src/input/unknown-signals";
import { hidReport } from "./guitar-signals";

function search() {
  const found: string[] = [];
  const { read, again } = createSearch(knownHidBits, ({ byte, value }) => found.push(`${byte}=${value}`));
  const report = (bytes: Record<number, number>) => {
    const data = hidReport({});
    for (const [byte, value] of Object.entries(bytes)) data.setUint8(Number(byte), value);
    read(data);
  };
  return { found, report, again };
}

test("finds what a press changes, but not what is already explained", () => {
  const { found, report } = search();
  report({ 9: 7 }); // The first report only says how the guitar is at rest
  report({ 9: 7, 6: 0x1f, 8: 5, 2: 200, 3: 200 });
  report({ 9: 7, 6: 0x80, 7: 2 });
  report({ 9: 7 });
  expect(found).toEqual(["6=128", "7=2", "6=0", "7=0"]);
});

test("a byte that changes all the time does not hide another", () => {
  const { found, report } = search();
  for (let i = 0; i < 2000; i++) report({ 12: i % 256 });
  report({ 7: 2 });
  expect(found.filter((signal) => signal.startsWith("12="))).toHaveLength(4);
  expect(found).toContain("7=2");
});

test("reports the same press again for a new step", () => {
  const { found, report, again } = search();
  for (const value of [0, 2, 0, 2, 0]) report({ 7: value });
  again();
  for (const value of [2, 0]) report({ 7: value });
  expect(found).toEqual(["7=2", "7=0", "7=2", "7=0"]);
});
