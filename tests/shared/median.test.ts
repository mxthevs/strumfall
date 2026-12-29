import { expect, test } from "vitest";
import { median } from "../../src/shared/median";

test("the middle value, whatever the order", () => {
  expect(median([5])).toBe(5);
  expect(median([30, -10, 20])).toBe(20);
});

test("the average of the two in the middle, if their number is even", () => {
  expect(median([1, 10, 2, 4])).toBe(3);
});

test("no value has no middle", () => {
  expect(median([])).toBeNaN();
});

test("the values keep their order", () => {
  const values = [3, 1, 2];
  median(values);
  expect(values).toEqual([3, 1, 2]);
});
