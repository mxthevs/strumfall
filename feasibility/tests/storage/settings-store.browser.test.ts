import { expect, test } from "vitest";
import { openSettings, rememberSettings } from "../../src/storage/settings-store";

const remove = (name: string) => {
  return new Promise<void>((done) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => done();
  });
};

test.each([
  ["in the browser", () => openSettings("test-contract")],
  ["in memory", rememberSettings],
])("keeps and deletes values %s", async (_, create) => {
  const store = create();
  expect(await store.read("one")).toBeUndefined();
  await store.write("one", { sound: -40.5 });
  await store.write("two", 2);
  await store.write("one", { sound: 3 });
  expect(await store.read("one")).toEqual({ sound: 3 });
  await store.remove("one");
  expect(await store.read("one")).toBeUndefined();
  expect(await store.read("two")).toBe(2);
  await store.remove("two");
});

test("another store finds what was saved, also after the browser threw everything away", async () => {
  const store = openSettings("test-again");
  await store.write("one", 1);
  expect(await openSettings("test-again").read("one")).toBe(1);
  await remove("test-again"); // Closes both, which must not break them
  expect(await store.read("one")).toBeUndefined();
  await store.write("one", 2);
  expect(await store.read("one")).toBe(2);
});

test("says when it cannot save, and works again afterwards", async () => {
  const store = openSettings("test-fail");
  await expect(store.write("one", () => {})).rejects.toThrow();
  const { open } = IDBFactory.prototype;
  IDBFactory.prototype.open = () => {
    throw new DOMException("no", "SecurityError");
  };
  const refused = openSettings("test-refused");
  await expect(refused.read("one")).rejects.toThrow();
  IDBFactory.prototype.open = open;
  await refused.write("one", 1);
  expect(await refused.read("one")).toBe(1);
});
