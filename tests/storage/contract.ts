import { expect } from "vitest";
import type { SavedData } from "../../src/storage/saved-data";

/** What every version of the storage must do (SPEC-002, AC-9). It ends with nothing saved. */
export async function checkContract(saved: SavedData, { lasts }: { lasts: boolean }) {
  expect(await saved.read("one")).toBeUndefined();
  const value = { sound: -40.5 };
  expect(await saved.write("one", value)).toBe(lasts);
  value.sound = 0; // A later change of the object must not reach the saved copy
  expect(await saved.read("one")).toEqual({ sound: -40.5 });
  await saved.write("two", 2);
  await saved.write("one", { sound: 3 });
  expect(await saved.read("one")).toEqual({ sound: 3 });
  expect(await saved.remove("one")).toBe(lasts);
  expect(await saved.read("one")).toBeUndefined();
  expect(await saved.read("two")).toBe(2);
  expect(await saved.deleteEverything()).toBe(true);
  expect(await saved.read("two")).toBeUndefined();
  await saved.write("two", 5);
  expect(await saved.read("two")).toBe(5);
  await saved.deleteEverything();
}
