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
  await checkRecords(saved, lasts);
  expect(await saved.deleteEverything()).toBe(true);
  expect(await saved.read("two")).toBeUndefined();
  expect(await saved.readRecords("songs")).toEqual([]);
  await saved.write("two", 5);
  expect(await saved.read("two")).toBe(5);
  await saved.deleteEverything();
}

async function checkRecords(saved: SavedData, lasts: boolean) {
  expect(await saved.readRecords("songs")).toEqual([]);
  const [one, two, three] = [1, 2, 3].map((value) => ({ id: `${value}`, value }));
  if (!one || !two || !three) throw new Error("A record is missing");
  const all = { songs: { put: [one, two], remove: [] }, folders: { put: [three], remove: [] } };
  expect(await saved.changeRecords(all)).toBe(lasts);
  one.value = 0; // A later change of the object must not reach the saved copy
  expect(await saved.readRecords("folders")).toEqual([{ id: "3", value: 3 }]);
  expect(await saved.changeRecords({ songs: { put: [{ ...two, id: "2" }, three], remove: ["1"] } })).toBe(lasts);
  expect(await saved.readRecords("songs")).toEqual([
    { id: "2", value: 2 },
    { id: "3", value: 3 },
  ]);
  const stopped = AbortSignal.abort();
  expect(await saved.changeRecords({ songs: { put: [one], remove: ["2"] } }, stopped)).toBe(false);
  expect(await saved.readRecords("songs")).toHaveLength(2);
}
