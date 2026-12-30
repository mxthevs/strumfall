import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { answer, type Step } from "../../src/storage/database";
import { keepInBrowser, STEPS } from "../../src/storage/in-browser";
import { keepInMemory } from "../../src/storage/in-memory";
import { checkContract } from "./contract";

const NAME = "test-saved-data";
const connections: IDBDatabase[] = [];

/** A connection of a test, which lets go of the data only at the end of the test. */
async function openRaw(version?: number, prepare = (_: IDBDatabase) => {}) {
  const request = indexedDB.open(NAME, version);
  request.onupgradeneeded = () => prepare(request.result);
  const database = await answer(request);
  connections.push(database);
  return database;
}
const closeRaw = () => {
  for (const connection of connections.splice(0)) connection.close();
};
const readRaw = async (key: string) => {
  const database = await openRaw();
  const value = await answer(database.transaction("settings").objectStore("settings").get(key));
  const { version } = database;
  closeRaw();
  return { version, value };
};

/** Like one page of the game. Two of them have their own connections, like two pages. */
function openPage(steps: readonly Step[] = STEPS) {
  const problems: string[] = [];
  const saved = keepInBrowser({
    name: NAME,
    steps,
    onProblem: (code, versions) => {
      return problems.push(versions ? `${code} ${versions.fromVersion}-${versions.toVersion}` : code);
    },
    onSolved(code) {
      // Like the game, which has nothing to take back for a problem that was not reported
      if (problems.some((problem) => problem.startsWith(code))) problems.push(`solved ${code}`);
    },
  });
  return { saved, problems };
}

const clean = async () => {
  vi.restoreAllMocks();
  closeRaw();
  await answer(indexedDB.deleteDatabase(NAME));
};
beforeEach(clean);
afterEach(clean);

test("keeps the contract in the browser and in memory (AC-9)", async () => {
  await checkContract(openPage().saved, { lasts: true });
  await checkContract(keepInMemory(), { lasts: false });
});

test("another page finds what was saved", async () => {
  const { saved, problems } = openPage();
  await saved.write("one", 1);
  expect(await openPage().saved.read("one")).toBe(1);
  expect(problems).toEqual([]);
});

test("a refused change is reported, never said to be saved, and leaves the old value (AC-10)", async () => {
  const { saved, problems } = openPage();
  await saved.write("one", 1);
  const { put } = IDBObjectStore.prototype;
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, value, key) {
    const request = put.call(this, value, key);
    request.addEventListener("success", () => this.transaction.abort()); // As when the disk is full at the end
    return request;
  });
  expect(await saved.write("one", 2)).toBe(false);
  expect(problems).toEqual(["could-not-save"]);
  vi.restoreAllMocks();
  expect(await saved.read("one")).toBe(1);
  expect(await saved.write("two", 2)).toBe(true);
  expect(problems).toEqual(["could-not-save"]); // The first change is still not saved
  expect(await saved.write("one", 3)).toBe(true);
  expect(problems).toEqual(["could-not-save", "solved could-not-save"]);
});

test("records are saved together or not at all (SPEC-007, AC-4)", async () => {
  const { saved, problems } = openPage();
  await saved.changeRecords({ songs: { put: [{ id: "1" }], remove: [] } });
  const stop = new AbortController();
  const many = Array.from({ length: 2000 }, (_, i) => ({ id: `new ${i}` }));
  const isSaved = saved.changeRecords({ songs: { put: many, remove: ["1"] } }, stop.signal);
  const { put } = IDBObjectStore.prototype;
  let left = 1000;
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, value) {
    left -= 1;
    if (!left) queueMicrotask(() => stop.abort());
    return put.call(this, value);
  });
  expect(await isSaved).toBe(false);
  expect(left).toBeLessThan(1); // It was stopped on the way, not before it began
  expect(problems).toEqual([]);
  vi.restoreAllMocks();
  expect(await saved.readRecords("songs")).toEqual([{ id: "1" }]);
  // Something that cannot be saved leaves the rest out too
  const wrong = [{ id: "2" }, { id: "3", value: () => {} }];
  expect(await saved.changeRecords({ songs: { put: wrong, remove: ["1"] } })).toBe(false);
  expect(problems).toEqual(["could-not-save"]);
  expect(await saved.readRecords("songs")).toEqual([{ id: "1" }]);
});

test("a page that is cut off from its data does not call it empty (SPEC-007)", async () => {
  const { saved } = openPage();
  await saved.changeRecords({ songs: { put: [{ id: "1" }], remove: [] } });
  await openPage().saved.deleteEverything();
  expect(await saved.readRecords("songs")).toBeNull();
});

test("settings of the version before the library are kept (SPEC-007, AC-12)", async () => {
  await openRaw(1, (database) => database.createObjectStore("settings").put(7, "one"));
  closeRaw();
  const { saved, problems } = openPage();
  expect(await saved.read("one")).toBe(7);
  expect(await saved.changeRecords({ songs: { put: [{ id: "1" }], remove: [] } })).toBe(true);
  expect(problems).toEqual([]);
});

test("a browser that refuses to open a database leaves a working game (AC-18)", async () => {
  vi.spyOn(IDBFactory.prototype, "open").mockImplementation(() => {
    throw new DOMException("refused", "SecurityError");
  });
  const { saved, problems } = openPage();
  expect(await saved.write("one", 1)).toBe(false);
  expect(await saved.read("one")).toBe(1);
  expect(problems).toEqual(["could-not-open"]);
});

test("a deletion that the browser refuses is not called done", async () => {
  const { saved, problems } = openPage();
  await saved.write("one", 1);
  vi.spyOn(IDBFactory.prototype, "deleteDatabase").mockImplementation(() => {
    throw new DOMException("refused", "UnknownError");
  });
  expect(await saved.deleteEverything()).toBe(false);
  expect(problems).toEqual(["could-not-delete"]);
  expect(await saved.read("one")).toBe(1);
  vi.restoreAllMocks();
  expect(await saved.deleteEverything()).toBe(true);
  expect(problems).toEqual(["could-not-delete", "solved could-not-delete"]);
});

test("the next change is saved after the browser threw the data away (AC-15)", async () => {
  const opened: IDBDatabase[] = [];
  const { open } = IDBFactory.prototype;
  vi.spyOn(IDBFactory.prototype, "open").mockImplementation(function (this: IDBFactory, ...values) {
    const request = open.apply(this, values);
    request.addEventListener("success", () => opened.push(request.result));
    return request;
  });
  const { saved, problems } = openPage();
  await saved.write("one", 1);
  // No page can make the browser do this, so the test does the same things in the same order
  const [database] = opened;
  database?.close();
  await answer(indexedDB.deleteDatabase(NAME));
  database?.dispatchEvent(new Event("close"));
  expect(await saved.read("one")).toBeUndefined();
  expect(await saved.write("one", 2)).toBe(true);
  expect((await readRaw("one")).value).toBe(2);
  expect(problems).toEqual([]);
});

/** Two later versions: the second doubles every number, and the third turns it into an object. */
const convertAll = (change: (value: number) => unknown): Step => {
  return async (_, transaction) => {
    const store = transaction.objectStore("settings");
    for (const key of await answer(store.getAllKeys())) {
      await answer(store.put(change(await answer(store.get(key))), key));
    }
  };
};
const LATER_STEPS = [...STEPS, convertAll((value) => value * 2), convertAll((value) => ({ value }))];

test("data of every earlier version arrives in the new form (AC-11)", async () => {
  // Version 2 only added places for the library
  for (const [version, expected] of [
    [1, { value: 14 }],
    [2, { value: 14 }],
    [3, { value: 7 }],
  ] as const) {
    await openRaw(version, (database) => database.createObjectStore("settings").put(7, "one"));
    closeRaw();
    const { saved, problems } = openPage(LATER_STEPS);
    expect(await saved.read("one")).toEqual(expected);
    expect(problems).toEqual([]);
    await saved.deleteEverything();
    await clean();
  }
});

test.each([
  ["throws", () => Promise.reject(new Error("synthetic"))],
  [
    "makes a request that fails",
    async (_: IDBDatabase, transaction: IDBTransaction) => {
      await answer(transaction.objectStore("settings").add(1, "one")); // There is one already
    },
  ],
] as [string, Step][])("a last step that %s leaves the old data unchanged (AC-12)", async (_, lastStep) => {
  await openPage().saved.write("one", 7);
  const { saved, problems } = openPage([...LATER_STEPS, lastStep]);
  expect(await saved.write("one", 1)).toBe(false);
  expect(problems).toEqual(["could-not-convert 2-5"]);
  expect(await readRaw("one")).toEqual({ version: 2, value: 7 });
});

test("newer data stays unchanged (AC-13)", async () => {
  await openRaw(9, (database) => database.createObjectStore("settings").put(7, "one"));
  closeRaw();
  const { saved, problems } = openPage();
  expect(await saved.write("one", 1)).toBe(false);
  expect(problems).toEqual(["newer-data"]);
  expect(await readRaw("one")).toEqual({ version: 9, value: 7 });
  // Only the player can want it gone
  expect(await saved.deleteEverything()).toBe(true);
  expect(await saved.write("one", 1)).toBe(true);
  expect(problems).toEqual(["newer-data", "solved newer-data"]);
});

test("an older page lets go of the data for a newer one (AC-14)", async () => {
  const older = openPage();
  await older.saved.write("one", 7);
  const newer = openPage(LATER_STEPS);
  expect(await newer.saved.read("one")).toEqual({ value: 14 });
  expect(newer.problems).toEqual([]);
  expect(older.problems).toEqual(["newer-game-in-another-page"]);
  expect(await older.saved.write("one", 1)).toBe(false);
  expect(await newer.saved.read("one")).toEqual({ value: 14 });
});

test("a page that holds the data is reported, and the new one goes on when it is closed (AC-14)", async () => {
  await openPage().saved.write("one", 7);
  await openRaw();
  const start = performance.now();
  const newer = openPage(LATER_STEPS);
  await expect.poll(() => newer.problems, { timeout: 5000 }).toEqual(["busy-in-another-page"]);
  expect(performance.now() - start).toBeGreaterThan(1900);
  closeRaw();
  expect(await newer.saved.read("one")).toEqual({ value: 14 });
  expect(newer.problems).toEqual(["busy-in-another-page", "solved busy-in-another-page"]);
});

test("nothing comes back after everything was deleted in another page (AC-17)", async () => {
  const other = openPage();
  await other.saved.write("one", 7);
  const page = openPage();
  expect(await page.saved.deleteEverything()).toBe(true);
  expect(await other.saved.write("one", 7)).toBe(false);
  expect(other.problems).toEqual(["deleted-in-another-page"]);
  expect(page.problems).toEqual([]);
  expect((await readRaw("one")).value).toBeUndefined();
});

test("a change made during the deletion is saved after it", async () => {
  const { saved } = openPage();
  await saved.write("one", 1);
  const isDeleted = saved.deleteEverything();
  expect(await saved.write("two", 2)).toBe(true);
  expect(await isDeleted).toBe(true);
  expect(await saved.read("one")).toBeUndefined();
  expect(await saved.read("two")).toBe(2);
});
