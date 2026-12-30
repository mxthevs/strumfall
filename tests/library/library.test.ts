import { expect, test } from "vitest";
import type { ScanStep } from "../../src/library/scan-folder";
import { type Files, sng } from "../formats/build-files";
import { fakeFolder } from "./fake-folder";
import { chartWith, DAY_ONE, folderOf, iniOf } from "./files";
import { chosenFiles, chosenFolder, type FakeBrowser, fakeBrowser, openPage, readerHere } from "./library-page";

const song = (path: string, notes: number, sound = "sound"): Files => {
  return { [`${path}/notes.chart`]: chartWith(notes), [`${path}/song.ogg`]: sound };
};
const TWO = { ...song("One", 1), ...song("Two", 2) };
const NEVER = new Promise<never>(() => {});
const contentOf = (browser: FakeBrowser) => structuredClone([...browser.records.songs.values()]);
const textOf = async (blob: Blob | undefined) => blob?.text();

test("adds folders beside each other, and keeps them for the next page (AC-1, AC-10)", async () => {
  const browser = fakeBrowser();
  const page = openPage(browser);
  await page.library.start();
  expect(page.states[0]?.isLoaded).toBe(true);
  await page.library.add(chosenFolder("A", TWO));
  await page.library.add(chosenFolder("B", { ...song("Three", 3), "Empty/song.ini": iniOf({ name: "Four" }) }));
  expect(page.show().songs).toEqual(["Four no-chart", "One", "Three", "Two"]);
  expect(page.show().folders).toEqual(["A 2 open", "B 2 open"]);
  expect(page.show().outcome).toMatchObject({ added: 2, songs: 2, problems: 1 });
  expect(page.problems).toEqual(["no-chart 1"]);
  expect(page.firstImports()).toBe(1);

  const later = openPage(browser);
  expect(later.library.state.isLoaded).toBe(false);
  await later.library.start();
  expect(later.show().songs).toEqual(page.show().songs);
  expect(later.show().folders).toEqual(["A 2 closed", "B 2 closed"]);
  // The same folder again: nothing is new, and its songs can be opened
  await later.library.add(chosenFolder("A", TWO));
  expect(later.show().folders).toEqual(["B 2 closed", "A 2 open"]);
  expect(later.show().outcome).toMatchObject({ added: 0, changed: 0, songs: 2 });
});

test("reads single files, each .sng as a song of its own (AC-2)", async () => {
  const page = openPage(fakeBrowser());
  const container = (name: string, notes: number) => {
    return sng({ name }, [
      ["notes.chart", chartWith(notes)],
      ["song.ogg", "s"],
    ]);
  };
  await page.library.add(chosenFiles({ "a.sng": container("A", 1), "b.sng": container("B", 2) }));
  await page.library.add(chosenFiles({ "c.chart": chartWith(3) }));
  expect(page.show().songs).toEqual(["A", "B", "c chart-without-audio-chosen"]);
  await page.library.add(chosenFiles({ "c.chart": chartWith(3), "song.ogg": "s", "song.ini": iniOf({ name: "C" }) }));
  expect(page.show().songs).toEqual(["A", "B", "C"]);
  await page.library.add(chosenFiles({ "song.ogg": "s" }));
  expect(page.show().outcome).toBe("nothing");
  await page.library.add(chosenFolder("Pictures", { "cover.png": "x" }));
  expect(page.show()).toMatchObject({ songs: ["A", "B", "C"], outcome: "nothing" });
});

test("a song directly in the added folder is named after it", async () => {
  const page = openPage(fakeBrowser());
  await page.library.add(chosenFolder("My song", { "notes.chart": chartWith(1), "song.ogg": "s" }));
  expect(page.show().songs).toEqual(["My song"]);
});

test("asks about a folder with the same name and few of the known songs (AC-3)", async () => {
  for (const [isSame, folders] of [
    [true, ["Songs 5 open"]],
    [false, ["Songs 4 open", "Songs 2 open"]],
  ] as const) {
    const page = openPage(fakeBrowser());
    await page.library.add(chosenFolder("Songs", { ...TWO, ...song("Three", 3), ...song("Four", 4) }));
    const done = page.library.add(chosenFolder("Songs", { ...song("One", 1), ...song("Five", 5) }));
    const asked = () => page.library.state.step as Extract<ScanStep, { stage: "asking" }>;
    await expect.poll(() => asked()?.stage).toBe("asking");
    expect(asked().name).toBe("Songs");
    asked().answer(isSame);
    await done;
    expect(page.show().folders).toEqual(folders);
    expect(page.library.state.step).toBeNull();
  }
});

test.each(["searching", "reading", "comparing", "saving"])(
  "stopping while %s changes nothing (AC-4)",
  async (stage) => {
    const browser = fakeBrowser();
    const page = openPage(browser);
    await page.library.add(chosenFolder("A", song("One", 1)));
    const [before, shown] = [contentOf(browser), page.show().songs];
    const stopping = openPage(browser);
    await stopping.library.start();
    const push = stopping.states.push.bind(stopping.states);
    stopping.states.push = (state) => {
      if (state.step?.stage === stage) stopping.library.stop();
      return push(state);
    };
    await stopping.library.add(chosenFolder("A", { ...song("One", 9), ...song("Two", 2) }));
    expect(stopping.show()).toMatchObject({ songs: shown, outcome: "stopped" });
    expect(contentOf(browser)).toEqual(before);
    expect(stopping.reports).toEqual([]);
    // And the next import works
    stopping.states.push = push;
    await stopping.library.add(chosenFolder("B", song("Three", 3)));
    expect(stopping.show().songs).toEqual(["One", "Three"]);
  },
);

test("what never answers can be stopped, and does not hold up an import (AC-4, AC-5)", async () => {
  const page = openPage(fakeBrowser(), { openReader: () => ({ ...readerHere(), read: () => NEVER }) });
  const done = page.library.add(chosenFolder("A", TWO));
  await expect.poll(() => page.library.state.step?.stage).toBe("reading");
  page.library.stop();
  await done;
  expect(page.show()).toMatchObject({ songs: [], outcome: "stopped" });

  const other = openPage(fakeBrowser());
  await other.library.add(chosenFolder("A", TWO, NEVER));
  expect(other.show().folders).toEqual(["A 2 open"]);
});

test("a remembered folder is opened and compared at the start (AC-6)", async () => {
  const browser = fakeBrowser();
  const folder = fakeFolder("A", { ...TWO });
  await openPage(browser).library.add(chosenFolder("A", TWO, Promise.resolve(folder.handles)));
  Object.assign(folder.files, song("Three", 3));
  const page = openPage(browser);
  await page.library.start();
  expect(page.show()).toMatchObject({ songs: ["One", "Three", "Two"], folders: ["A 3 open"], outcome: { added: 1 } });
  // Where song.ini is hidden, a new song waits for the player (AC-7)
  Object.assign(folder.files, song("Four", 4), { "Four/song.ini": iniOf({ name: "Quatre" }) });
  const windows = openPage(browser, { handlesShowSettings: false });
  await windows.library.start();
  expect(windows.show().songs).toEqual(["Four settings-hidden", "One", "Three", "Two"]);
  await windows.library.add(chosenFolder("A", folder.files, Promise.resolve(folder.handles)));
  expect(windows.show()).toMatchObject({ songs: ["One", "Quatre", "Three", "Two"], folders: ["A 4 open"] });
});

test("a permission that arrives late is kept for the next page", async () => {
  const browser = fakeBrowser();
  const folder = fakeFolder("A", { ...TWO });
  let arrive = (_: typeof folder.handles) => {};
  const late = new Promise<typeof folder.handles>((done) => {
    arrive = done;
  });
  const page = openPage(browser);
  await page.library.add(chosenFolder("A", TWO, late));
  arrive(folder.handles);
  await expect.poll(() => [...browser.records.folders.values()]).toMatchObject([{ handles: folder.handles }]);
});

test("one click opens the folders that need permission again", async () => {
  const browser = fakeBrowser();
  const folder = fakeFolder("A", { ...TWO });
  await openPage(browser).library.add(chosenFolder("A", TWO, Promise.resolve(folder.handles)));
  folder.permission = "prompt";
  const page = openPage(browser);
  await page.library.start();
  expect(page.show()).toMatchObject({ songs: ["One", "Two"], folders: ["A 2 asks"] });
  await page.library.openRemembered();
  expect(page.show().folders).toEqual(["A 2 open"]);
});

test("a renamed folder leaves its songs in the list, and they are the same when it is added again (AC-6)", async () => {
  const browser = fakeBrowser();
  const folder = fakeFolder("A", { ...TWO });
  await openPage(browser).library.add(chosenFolder("A", TWO, Promise.resolve(folder.handles)));
  const ids = [...browser.records.songs.keys()];
  folder.isGone = true;
  const page = openPage(browser);
  await page.library.start();
  expect(page.show()).toMatchObject({ songs: ["One missing", "Two missing"], folders: ["A 2 missing"] });
  expect(page.reports).toEqual(["folder-moved"]);
  await page.library.add(chosenFolder("B", TWO, Promise.resolve(fakeFolder("B", { ...TWO }).handles)));
  expect(page.show()).toMatchObject({ songs: ["One", "Two"], folders: ["B 2 open"], outcome: { moved: 2 } });
  expect([...browser.records.songs.keys()]).toEqual(ids);
});

test("copies in two folders are listed once, and a different one is a question that keeps its answer (AC-8)", async () => {
  const browser = fakeBrowser();
  const page = openPage(browser);
  const container = sng({}, [
    ["notes.chart", chartWith(1)],
    ["song.ogg", "sound"],
  ]);
  await page.library.add(chosenFolder("A", TWO));
  await page.library.add(chosenFolder("B", { "One.sng": container, ...song("Better", 2, "louder") }));
  expect(page.show().songs).toEqual(["One", "Two"]);
  const [question] = page.library.state.listing.questions;
  expect(question?.map(({ title }) => title)).toEqual(["Two", "Better"]);
  await page.library.prefer(question?.[1]?.id ?? "");
  const later = openPage(browser);
  await later.library.start();
  for (const { show, library } of [page, later]) {
    expect(show().songs).toEqual(["Better", "One"]);
    expect(library.state.listing.questions).toEqual([]);
  }
  // Without the folder of the first, the copy is what is left
  await later.library.removeFolder([...browser.records.folders.keys()][0] ?? "");
  expect(later.show()).toMatchObject({ songs: ["Better", "One"], folders: ["B 2 closed"] });
});

test("removed songs and folders stay away until the player wants them back (AC-9)", async () => {
  const browser = fakeBrowser();
  const page = openPage(browser);
  await page.library.add(chosenFolder("A", TWO));
  const id = page.idOf("One");
  await page.library.removeSong(id);
  await page.library.add(chosenFolder("A", TWO));
  expect(page.show().songs).toEqual(["Two"]);
  expect(page.library.state.listing.removed.map(({ title }) => title)).toEqual(["One"]);
  await page.library.restoreSong(id);
  expect(page.show().songs).toEqual(["One", "Two"]);
  await page.library.removeSong(id);
  await page.library.removeFolder(page.library.state.folders[0]?.folder.id ?? "");
  expect(page.show()).toMatchObject({ songs: [], folders: [] });
  expect(browser.records.songs.size).toBe(0);
  await page.library.add(chosenFolder("A", TWO));
  expect(page.show().songs).toEqual(["One", "Two"]);
});

test("a song that was removed during an import stays removed when the import is stopped", async () => {
  const page = openPage(fakeBrowser());
  await page.library.add(chosenFolder("A", TWO));
  const adding = page.library.add(chosenFolder("B", song("Three", 3)));
  const removing = page.library.removeSong(page.idOf("One"));
  page.library.stop();
  await Promise.all([adding, removing]);
  expect(page.show().songs).toEqual(["Two"]);
});

test("deleting everything stops an import, and nothing comes back (AC-11)", async () => {
  const browser = fakeBrowser();
  const page = openPage(browser);
  await page.library.add(chosenFolder("A", TWO));
  const adding = page.library.add(chosenFolder("B", song("Three", 3)));
  const isDeleted = page.library.deleteEverything(async () => {
    for (const records of Object.values(browser.records)) records.clear();
    return true;
  });
  expect(await isDeleted).toBe(true);
  await adding;
  expect(page.show()).toEqual({ songs: [], folders: [], outcome: null });
  expect(browser.records.songs.size + browser.records.folders.size).toBe(0);
  expect(await page.library.deleteEverything(async () => false)).toBe(false);
});

test("opens the chart and the audio of a folder and of an .sng (AC-13)", async () => {
  const page = openPage(fakeBrowser());
  const container = sng({ name: "Boxed" }, [
    ["notes.chart", chartWith(4)],
    ["song.ogg", "in the box"],
  ]);
  await page.library.add(chosenFolder("A", { ...TWO, "Boxed.sng": container }));
  for (const [title, notes, sound] of [
    ["Two", 2, "sound"],
    ["Boxed", 4, "in the box"],
  ] as const) {
    const opened = await page.library.open(page.idOf(title));
    if ("problem" in opened) throw new Error(opened.problem.code);
    expect(opened.chart.tracks[0]?.notes).toHaveLength(notes);
    expect(await Promise.all(opened.audio.map(textOf))).toEqual([sound]);
  }
});

test("never opens the wrong song (AC-13)", async () => {
  const browser = fakeBrowser();
  const folder = fakeFolder("A", { ...TWO });
  await openPage(browser).library.add(chosenFolder("A", TWO, Promise.resolve(folder.handles)));
  const page = openPage(browser);
  await page.library.start();
  const id = page.idOf("One");
  folder.files["One/notes.chart"] = chartWith(7);
  folder.modified += 1;
  expect(await page.library.open(id)).toMatchObject({ chart: { tracks: [{ notes: { length: 7 } }] } });
  delete folder.files["One/notes.chart"];
  expect(await page.library.open(id)).toMatchObject({ problem: { code: "no-chart" } });
  expect(await page.library.open("unknown")).toMatchObject({ problem: { code: "song-missing" } });
  // Without a remembered folder, only the player can open it
  const other = fakeBrowser();
  await openPage(other).library.add(chosenFolder("A", TWO));
  const later = openPage(other);
  await later.library.start();
  expect(await later.library.open(later.idOf("One"))).toMatchObject({ problem: { code: "folder-not-open" } });
});

test("two pages that import at the same time both keep their songs (AC-4)", async () => {
  const browser = fakeBrowser();
  const [one, two] = [openPage(browser), openPage(browser)];
  await Promise.all([
    one.library.add(chosenFolder("A", song("One", 1))),
    two.library.add(chosenFolder("B", song("Two", 2))),
  ]);
  const later = openPage(browser);
  await later.library.start();
  expect(later.show().songs).toEqual(["One", "Two"]);
});

test("the library works on when the browser refuses to save, and tries again", async () => {
  const browser = fakeBrowser();
  const page = openPage(browser);
  browser.refusesToSave = true;
  await page.library.add(chosenFolder("A", song("One", 1)));
  await page.library.add(chosenFolder("B", song("Two", 2)));
  expect(page.show().songs).toEqual(["One", "Two"]);
  browser.refusesToSave = false;
  await page.library.add(chosenFolder("C", song("Three", 3)));
  expect(browser.records.songs.size).toBe(3);
});

test("a complete scan reads the songs that look unchanged (F-17)", async () => {
  const browser = fakeBrowser();
  const page = openPage(browser);
  await page.library.add(chosenFolder("A", TWO));
  const other = chartWith(1).replace("N 0 0", "N 3 0");
  await page.library.add(chosenFolder("A", { ...TWO, "One/notes.chart": other }));
  expect(page.show().outcome).toMatchObject({ changed: 0 });
  await page.library.scan(page.library.state.folders[0]?.folder.id ?? "", true);
  expect(page.show().outcome).toMatchObject({ changed: 1, songs: 2 });
  const opened = await page.library.open(page.idOf("One"));
  expect(opened).toMatchObject({ chart: { tracks: [{ notes: [{ frets: [{ fret: 4 }] }] }] } });
});

test("a folder that cannot be listed is reported, and nothing else happens", async () => {
  const page = openPage(fakeBrowser());
  const list = () => Promise.reject(new DOMException("secret/path", "NotReadableError"));
  await page.library.add({ folders: [{ name: "A", list, handles: Promise.resolve([]) }], files: [] });
  expect(page.reports).toEqual(["folder-not-read"]);
  expect(page.library.state.step).toBeNull();
});

test("removing a copy that is listed removes the song, and it comes back as a whole", async () => {
  const browser = fakeBrowser();
  const page = openPage(browser);
  await page.library.add(chosenFolder("A", song("One", 1)));
  await page.library.add(chosenFolder("B", song("Copy", 1)));
  const later = openPage(browser);
  await later.library.start();
  await later.library.add(chosenFolder("B", song("Copy", 1)));
  expect(later.show().songs).toEqual(["Copy"]); // Because its folder is open
  await later.library.removeSong(later.idOf("Copy"));
  expect(later.show().songs).toEqual([]);
  expect(later.library.state.listing.removed).toHaveLength(1);
  await later.library.restoreSong(later.library.state.listing.removed[0]?.id ?? "");
  expect(later.show().songs).toEqual(["Copy"]);
  expect(later.library.state.listing.removed).toEqual([]);
});

test("a folder that was missing can be opened with a click when the browser asks again", async () => {
  const browser = fakeBrowser();
  const folder = fakeFolder("A", { ...TWO });
  await openPage(browser).library.add(chosenFolder("A", TWO, Promise.resolve(folder.handles)));
  folder.isGone = true;
  await openPage(browser).library.start();
  folder.isGone = false;
  folder.permission = "prompt";
  const page = openPage(browser);
  await page.library.start();
  expect(page.show().folders).toEqual(["A 2 asks"]);
  await page.library.openRemembered();
  expect(page.show()).toMatchObject({ songs: ["One", "Two"], folders: ["A 2 open"] });
});

test("an import that is asked for during a deletion comes after it", async () => {
  const browser = fakeBrowser();
  const page = openPage(browser);
  await page.library.add(chosenFolder("A", TWO));
  let finish = () => {};
  const isDeleted = page.library.deleteEverything(async () => {
    await new Promise<void>((done) => {
      finish = done;
    });
    for (const records of Object.values(browser.records)) records.clear();
    return true;
  });
  const adding = page.library.add(chosenFolder("B", song("Three", 3)));
  await new Promise((done) => setTimeout(done, 20)); // Long enough for an import that does not wait
  finish();
  await Promise.all([isDeleted, adding]);
  expect(page.show()).toMatchObject({ songs: ["Three"], folders: ["B 1 open"] });
  expect(browser.records.songs.size).toBe(1);
});

test("a copy whose audio was replaced by one of the same size is compared again", async () => {
  const page = openPage(fakeBrowser());
  const other = song("Other", 2);
  await page.library.add(chosenFolder("A", song("One", 1, "sound")));
  await page.library.add(chosenFolder("B", { ...other, ...song("Copy", 1, "sound") }));
  expect(page.library.state.listing.questions).toEqual([]);
  const files = [...folderOf(other), ...folderOf(song("Copy", 1, "other"), DAY_ONE + 1)];
  const list = async () => ({ files, hasUnread: false });
  await page.library.add({ folders: [{ name: "B", list, handles: Promise.resolve([]) }], files: [] });
  expect(page.show().folders).toHaveLength(2);
  expect(page.library.state.listing.questions).toHaveLength(1);
});

test("the list stays when the saved one can no longer be read", async () => {
  const browser = fakeBrowser();
  const page = openPage(browser);
  await page.library.add(chosenFolder("A", TWO));
  browser.isCutOff = true;
  await page.library.removeSong(page.idOf("One"));
  expect(page.show().songs).toEqual(["Two"]);
});
