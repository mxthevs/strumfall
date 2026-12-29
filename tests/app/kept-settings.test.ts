import { expect, test } from "vitest";
import { createKeptSettings } from "../../src/app/kept-settings";
import { keepInMemory } from "../../src/storage/in-memory";
import type { SavedData } from "../../src/storage/saved-data";

const understand = (value: unknown) => (typeof value === "number" ? value : undefined);

function openSettings(changes: Partial<SavedData> = {}) {
  let notUnderstood = 0;
  const saved: SavedData = { ...keepInMemory(), ...changes };
  const settings = createKeptSettings(saved, () => {
    notUnderstood += 1;
  });
  return { saved, settings, read: () => settings.read("one", understand, 5), notUnderstood: () => notUnderstood };
}

test("gives the default if nothing was saved, and says nothing", async () => {
  const { read, notUnderstood } = openSettings();
  expect(await read()).toBe(5);
  expect(notUnderstood()).toBe(0);
});

test("a value of the wrong kind gives the default, and stays as it is (AC-16)", async () => {
  const { saved, settings, read, notUnderstood } = openSettings();
  await saved.write("one", "Private-Marker");
  expect(await read()).toBe(5);
  expect(notUnderstood()).toBe(1);
  expect(await saved.read("one")).toBe("Private-Marker");
  await settings.write("one", 6);
  expect(await saved.read("one")).toBe(6);
});

test("a value that could not be saved is used until the page is closed (AC-10)", async () => {
  const { settings, read } = openSettings({ write: async () => false });
  expect(await settings.write("one", 6)).toBe(false);
  expect(await read()).toBe(6);
});

test("the values in use stay when the saved ones are lost (AC-15)", async () => {
  const { saved, read } = openSettings();
  await saved.write("one", 6);
  expect(await read()).toBe(6);
  await saved.deleteEverything();
  expect(await read()).toBe(6);
});

test("a choice made while the saved value is read counts", async () => {
  const { saved, settings, read } = openSettings();
  await saved.write("one", 6);
  const reading = read();
  await settings.write("one", 7);
  expect(await reading).toBe(7);
});

test("deleting everything brings the defaults back, and a failure does not (AC-17)", async () => {
  const { settings, read } = openSettings();
  await settings.write("one", 6);
  expect(await settings.deleteEverything()).toBe(true);
  expect(await read()).toBe(5);
  const failing = openSettings({ deleteEverything: async () => false });
  await failing.settings.write("one", 6);
  expect(await failing.settings.deleteEverything()).toBe(false);
  expect(await failing.read()).toBe(6);
});

test("a choice made during the deletion stays", async () => {
  const { settings, read } = openSettings();
  await settings.write("one", 6);
  const deletion = settings.deleteEverything();
  await settings.write("one", 7);
  await deletion;
  expect(await read()).toBe(7);
});
