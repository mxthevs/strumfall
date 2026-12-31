import { expect, test } from "vitest";
import { findSongs } from "../../src/library/find-songs";
import { readSong } from "../../src/library/read-song";
import { recognizeFolder } from "../../src/library/same-folder";
import { mergeScan, songsToRead, stateOf } from "../../src/library/scan";
import type { Folder, Song, SongFacts } from "../../src/library/song";
import type { FolderFile } from "../../src/storage/folder-files";
import type { Files } from "../formats/build-files";
import { chartWith, folderOf, goneFile, iniOf } from "./files";

const DAY_TWO = 2_000_000;

type Options = { folderId?: string; seesSettings?: boolean; isComplete?: boolean };
/** Scans like the library does, and says which songs were read. */
async function scan(songs: readonly Song[], files: FolderFile[], options: Options = {}) {
  const { folderId = "A", seesSettings = true, isComplete = false } = options;
  const visible = seesSettings ? files : files.filter(({ path }) => !path.endsWith("song.ini"));
  const found = findSongs(visible);
  const states = found.map(stateOf);
  const known = songs.filter((song) => song.folderId === folderId);
  const toRead = songsToRead(known, states, { seesSettings, isComplete }).map(({ path }) => path);
  const read = new Map<string, SongFacts>();
  for (const song of found) {
    if (!toRead.includes(song.path)) continue;
    const before = known.find(({ path }) => path === song.path) ?? null;
    read.set(song.path, await readSong(song, { seesSettings, known: before, isLoose: false, nameOfRoot: "Root" }));
  }
  let last = songs.length;
  const newId = () => {
    last += 1;
    return `${last}`;
  };
  const merged = mergeScan(songs, { folderId, found: states, read, seesSettings, newId });
  const counts = Object.entries(merged.counts).filter(([, count]) => count);
  return { songs: merged.songs, toRead, counts: Object.fromEntries(counts) };
}

const song = (path: string, notes: number, values: Record<string, string> = {}): Files => {
  return {
    [`${path}/notes.chart`]: chartWith(notes),
    [`${path}/song.ogg`]: "sound",
    [`${path}/song.ini`]: iniOf(values),
  };
};
const show = (songs: readonly Song[]) => {
  return Object.fromEntries(
    songs.map(({ id, path, parts, isMissing, problem }) => {
      return [id, `${path} ${problem?.code ?? parts[0]?.notes}${isMissing ? " missing" : ""}`];
    }),
  );
};
const FIRST = { ...song("One", 1), ...song("Two", 2), ...song("Three", 3, { hopo_frequency: "170" }) };
const FIRST_IDS = { 1: "One 1", 2: "Three 3", 3: "Two 2" };
const without = (files: Files, path: string) => {
  return Object.fromEntries(Object.entries(files).filter(([name]) => !name.startsWith(path)));
};

test("the first scan adds every song, and the next one reads nothing (AC-6)", async () => {
  const first = await scan([], folderOf(FIRST));
  expect(first.counts).toEqual({ added: 3 });
  expect(show(first.songs)).toEqual(FIRST_IDS);
  const second = await scan(first.songs, folderOf({ ...FIRST, "One/.DS_Store": "x" }));
  expect(second).toEqual({ songs: first.songs, toRead: [], counts: {} });
});

test("songs of an earlier version are read again for the song list, without counting as changed (SPEC-008, AC-15)", async () => {
  const files = folderOf(song("One", 1, { diff_guitar: "4" }));
  const first = await scan([], files);
  const old = first.songs.map(({ intensities, preview, ...rest }) => rest);
  const hidden = await scan(old, files, { seesSettings: false });
  expect(hidden).toEqual({ songs: old, toRead: [], counts: {} });
  expect(await scan(old, files)).toEqual({ songs: first.songs, toRead: ["One"], counts: {} });
});

test.each<[string, FolderFile[], string[], Record<string, number>, Record<string, string>]>([
  ["a new song", folderOf({ ...FIRST, ...song("Four", 4) }), ["Four"], { added: 1 }, { ...FIRST_IDS, 4: "Four 4" }],
  [
    "a changed chart",
    [...folderOf(without(FIRST, "One")), ...folderOf(song("One", 9), DAY_TWO)],
    ["One"],
    { changed: 1 },
    { ...FIRST_IDS, 1: "One 9" },
  ],
  [
    "a renamed song",
    folderOf({ ...without(FIRST, "One"), ...song("Uno", 1) }),
    ["Uno"],
    { moved: 1 },
    { ...FIRST_IDS, 1: "Uno 1" },
  ],
  ["a song that is gone", folderOf(without(FIRST, "One")), [], { missing: 1 }, { ...FIRST_IDS, 1: "One 1 missing" }],
  [
    "two songs that trade places",
    folderOf({ ...without(without(FIRST, "One"), "Two"), ...song("One", 2), ...song("Two", 1) }, DAY_TWO),
    ["One", "Three", "Two"],
    { changed: 1, moved: 2 },
    { 1: "Two 1", 2: "Three 3", 3: "One 2" },
  ],
  [
    "a copy, which must not take the place of the song it was made from",
    folderOf({ ...FIRST, ...song("A copy", 1) }),
    ["A copy"],
    { added: 1 },
    { ...FIRST_IDS, 4: "A copy 1" },
  ],
  [
    "a copy with other settings beside a song that is gone",
    folderOf({ ...without(FIRST, "One"), ...song("Uno", 1, { hopo_frequency: "250" }) }),
    ["Uno"],
    { added: 1, missing: 1 },
    { ...FIRST_IDS, 1: "One 1 missing", 4: "Uno 1" },
  ],
  ["an empty folder", [], [], { missing: 3 }, { 1: "One 1 missing", 2: "Three 3 missing", 3: "Two 2 missing" }],
])("recognizes %s (AC-6)", async (_, files, toRead, counts, after) => {
  const { songs } = await scan([], folderOf(FIRST));
  const result = await scan(songs, files);
  expect(result.toRead).toEqual(toRead);
  expect(result.counts).toEqual(counts);
  expect(show(result.songs)).toEqual(after);
});

test("songs that were gone return without being read", async () => {
  const { songs } = await scan([], folderOf(FIRST));
  const gone = await scan(songs, []);
  const back = await scan(gone.songs, folderOf(FIRST));
  expect(back).toEqual({ songs, toRead: [], counts: { returned: 3 } });
});

test("a song that is gone from one folder is found in another", async () => {
  const { songs } = await scan([], folderOf(FIRST));
  const gone = await scan(songs, []);
  const other = await scan(gone.songs, folderOf(FIRST), { folderId: "B" });
  expect(other.counts).toEqual({ moved: 3 });
  expect(other.songs.map(({ id, folderId, isMissing }) => [id, folderId, isMissing])).toEqual([
    ["1", "B", false],
    ["2", "B", false],
    ["3", "B", false],
  ]);
});

test("a file that cannot be opened now changes nothing that is known", async () => {
  const { songs } = await scan([], folderOf(FIRST));
  const rest = folderOf(FIRST).filter(({ path }) => path !== "One/notes.chart");
  const { songs: after, counts } = await scan(songs, [...rest, goneFile("One/notes.chart")]);
  expect(counts).toEqual({ missing: 1 });
  expect(after).toEqual(songs.map((each) => (each.path === "One" ? { ...each, isMissing: true } : each)));
  expect((await scan(after, folderOf(FIRST))).songs).toEqual(songs);
});

test("new songs with hidden settings are incomplete until the folder is added again (AC-7)", async () => {
  const known = await scan([], folderOf(FIRST));
  const files = folderOf({ ...FIRST, ...song("Four", 4, { name: "Four" }) });
  const hidden = await scan(known.songs, files, { seesSettings: false });
  expect(hidden.toRead).toEqual(["Four"]);
  expect(show(hidden.songs)).toEqual({ ...FIRST_IDS, 4: "Four settings-hidden" });
  expect((await scan(hidden.songs, files, { seesSettings: false })).toRead).toEqual([]);
  const seen = await scan(hidden.songs, files);
  expect(seen.toRead).toEqual(["Four"]);
  expect(show(seen.songs)).toEqual({ ...FIRST_IDS, 4: "Four 4" });
  expect((await scan(seen.songs, files)).toRead).toEqual([]);
});

test("a song that has no song.ini becomes complete too", async () => {
  const files = folderOf({ "One/notes.chart": chartWith(1), "One/song.ogg": "sound" });
  const hidden = await scan([], files, { seesSettings: false });
  expect(show((await scan(hidden.songs, files)).songs)).toEqual({ 1: "One 1" });
});

test("a moved song keeps its settings if they are hidden now, and a changed chart too", async () => {
  const { songs } = await scan([], folderOf(FIRST));
  const settings = { hopo_frequency: "170" };
  const moved = folderOf({ ...without(FIRST, "Three"), ...song("Trois", 3) });
  const after = await scan(songs, moved, { seesSettings: false });
  expect(after.counts).toEqual({ moved: 1 });
  expect(after.songs[1]).toMatchObject({ id: "2", path: "Trois", settings, problem: null });
  const changed = [...folderOf(without(FIRST, "Three")), ...folderOf(song("Three", 9), DAY_TWO)];
  expect((await scan(songs, changed, { seesSettings: false })).songs[1]).toMatchObject({
    settings,
    parts: [{ notes: 9 }],
    problem: null,
  });
});

test("a change that keeps size and date is found by reading everything (F-17)", async () => {
  const { songs } = await scan([], folderOf(FIRST));
  const secret = folderOf({ ...FIRST, "One/notes.chart": chartWith(1).replace("N 0 0", "N 1 0") });
  expect((await scan(songs, secret)).toRead).toEqual([]);
  const complete = await scan(songs, secret, { isComplete: true });
  expect(complete.toRead).toHaveLength(3);
  expect(complete.counts).toEqual({ changed: 1 });
});

const folder = (id: string, name = "Songs", isLoose = false): Folder => {
  return { id, name, isLoose, handles: [], isMissing: false };
};
test("recognizes a folder by its name and its songs (AC-3)", async () => {
  const { songs } = await scan([], folderOf(FIRST));
  const folders = [folder("A")];
  const recognize = (files: Files, name = "Songs", isLoose = false) => {
    return recognizeFolder({ name, isLoose }, findSongs(folderOf(files)).map(stateOf), { folders, songs });
  };
  expect(recognize(FIRST)).toEqual({ kind: "same", folder: folders[0] });
  expect(recognize(FIRST, "Other")).toEqual({ kind: "new" });
  expect(recognize(FIRST, "Songs", true)).toEqual({ kind: "new" });
  expect(recognize(song("Four", 4))).toEqual({ kind: "new" });
  expect(recognize({ ...without(FIRST, "One"), ...song("Four", 4) })).toEqual({ kind: "same", folder: folders[0] });
  expect(recognize({ ...song("One", 1), ...song("Four", 4) })).toEqual({ kind: "unclear", folder: folders[0] });
});

test("a single chart that lacked its audio is replaced when both are chosen", async () => {
  const alone = folderOf({ "notes.chart": chartWith(1) });
  const { songs } = await scan([], alone);
  const both = findSongs(folderOf({ "notes.chart": chartWith(1), "song.ogg": "sound" })).map(stateOf);
  const library = { folders: [folder("A", "notes.chart", true)], songs };
  expect(recognizeFolder({ name: "notes.chart", isLoose: true }, both, library).kind).toBe("same");
});
