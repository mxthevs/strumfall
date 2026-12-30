// The library with the real worker, storage, locks, and handles of Chromium. Its private folder stands for one on the disk.
import { afterEach, beforeEach, expect, test } from "vitest";
import { createLibrary, type LibraryState } from "../../src/library/library";
import { openReader } from "../../src/library/reader";
import type { Chosen } from "../../src/storage/chosen-files";
import { keepInBrowser } from "../../src/storage/in-browser";
import { type Handles, listFiles } from "../../src/storage/remembered-folder";
import { takeTurn } from "../../src/storage/turns";
import { bytesOf, type Files, sng } from "../formats/build-files";
import { chartWith, folderOf, iniOf } from "./files";

const NAME = "Songs of the test";
const FILES: Files = {
  "One/notes.chart": chartWith(1),
  "One/song.ogg": "one",
  "One/song.ini": iniOf({ name: "First", artist: "Someone" }),
  "Deep/er/Two/notes.chart": chartWith(2),
  "Deep/er/Two/song.ogg": "two",
  "Boxed.sng": sng({ name: "Boxed" }, [
    ["notes.chart", chartWith(3)],
    ["song.ogg", "in the box"],
  ]),
  "Holiday/picture.png": "x",
};

async function clear() {
  const root = await navigator.storage.getDirectory();
  await root.removeEntry(NAME, { recursive: true }).catch(() => {});
  await keepInBrowser({ onProblem: () => {}, onSolved: () => {} }).deleteEverything();
}
beforeEach(clear);
afterEach(clear);

async function write(root: FileSystemDirectoryHandle, files: Files) {
  for (const [path, content] of Object.entries(files)) {
    const names = path.split("/");
    const name = names.pop() ?? "";
    let folder = root;
    for (const each of names) folder = await folder.getDirectoryHandle(each, { create: true });
    const file = await (await folder.getFileHandle(name, { create: true })).createWritable();
    await file.write(new Uint8Array(bytesOf(content)));
    await file.close();
  }
}
async function makeFolder(files: Files) {
  const root = await (await navigator.storage.getDirectory()).getDirectoryHandle(NAME, { create: true });
  await write(root, files);
  return root;
}

function openPage() {
  const reports: string[] = [];
  const states: LibraryState[] = [];
  const saved = keepInBrowser({ onProblem: (code) => reports.push(code), onSolved: () => {} });
  const library = createLibrary({
    ...{ saved, openReader, takeTurn, handlesShowSettings: true },
    newId: () => crypto.randomUUID(),
    onChange: (state) => states.push(state),
    report: (code) => reports.push(code),
    countProblem: ({ code }) => reports.push(code),
    onFirstImport: () => {},
  });
  return { library, saved, reports, states, titles: () => library.state.listing.listed.map(({ title }) => title) };
}
const chosen = (files: Files, handles: Promise<Handles> = Promise.resolve([])): Chosen => {
  return {
    folders: [{ name: NAME, list: async () => ({ files: folderOf(files), hasUnread: false }), handles }],
    files: [],
  };
};

test("reads in a worker, saves, and lists the same songs in the next page (AC-1, AC-10)", async () => {
  const page = openPage();
  await page.library.add(chosen(FILES));
  expect(page.reports).toEqual([]);
  expect(page.titles()).toEqual(["Boxed", "First", "Two"]);
  expect(page.library.state.outcome).toMatchObject({ added: 3, problems: 0 });
  const later = openPage();
  await later.library.start();
  expect(later.states[0]?.listing.listed).toEqual(page.library.state.listing.listed);
});

test("a remembered folder is opened by the next page, compared, and read there (AC-6, AC-13)", async () => {
  const root = await makeFolder(FILES);
  const page = openPage();
  const { files } = await listFiles([root]);
  await page.library.add({
    folders: [{ name: NAME, list: async () => ({ files, hasUnread: false }), handles: Promise.resolve([root]) }],
    files: [],
  });
  await write(root, { "Three/notes.chart": chartWith(4), "Three/song.ogg": "three" });
  const later = openPage();
  await later.library.start();
  expect(later.titles()).toEqual(["Boxed", "First", "Three", "Two"]);
  expect(later.library.state.outcome).toMatchObject({ added: 1, changed: 0, missing: 0 });
  const [boxed, first] = later.library.state.listing.listed;
  for (const [song, notes, sound] of [
    [boxed, 3, "in the box"],
    [first, 1, "one"],
  ] as const) {
    const opened = await later.library.open(song?.id ?? "");
    if ("problem" in opened) throw new Error(opened.problem.code);
    expect(opened.chart.tracks[0]?.notes).toHaveLength(notes);
    expect(await opened.audio[0]?.text()).toBe(sound);
  }

  await (await navigator.storage.getDirectory()).removeEntry(NAME, { recursive: true });
  const last = openPage();
  await last.library.start();
  expect(last.reports).toEqual(["folder-moved"]);
  expect(last.library.state.folders.map(({ access }) => access)).toEqual(["missing"]);
});

test("a worker that is stopped leaves the library as it was (AC-4)", async () => {
  const page = openPage();
  await page.library.add(chosen({ "One/notes.chart": chartWith(1), "One/song.ogg": "one" }));
  const many = Object.fromEntries(
    Array.from({ length: 500 }, (_, i) => {
      return [
        [`${i}/notes.chart`, chartWith(1 + i)],
        [`${i}/song.ogg`, "sound"],
      ];
    }).flat(),
  );
  const done = page.library.add(chosen(many));
  await expect.poll(() => page.library.state.step?.stage).toBe("reading");
  page.library.stop();
  await done;
  expect(page.library.state.outcome).toBe("stopped");
  expect(await page.saved.readRecords("songs")).toHaveLength(1);
});

test("two pages take turns, so the songs of both are kept (AC-4)", async () => {
  const [one, two] = [openPage(), openPage()];
  await Promise.all([
    one.library.add(chosen({ "One/notes.chart": chartWith(1), "One/song.ogg": "one" })),
    two.library.add(chosen({ "Two/notes.chart": chartWith(2), "Two/song.ogg": "two" })),
  ]);
  expect(await one.saved.readRecords("songs")).toHaveLength(2);
});

test("deleting everything leaves no song and no folder (AC-11)", async () => {
  const root = await makeFolder(FILES);
  const page = openPage();
  await page.library.add(chosen(FILES, Promise.resolve([root])));
  const adding = page.library.add(chosen({ "New/notes.chart": chartWith(9), "New/song.ogg": "new" }));
  expect(await page.library.deleteEverything(page.saved.deleteEverything)).toBe(true);
  await adding;
  const later = openPage();
  await later.library.start();
  expect(later.library.state).toMatchObject({ folders: [], listing: { listed: [] } });
});
