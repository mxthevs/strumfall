import { expect, test } from "vitest";
import { openPreview, previewTimes } from "../../src/library/open-preview";
import { sng } from "../formats/build-files";
import { aSong } from "./a-song";

test.each([
  ["both times", { start: 61_000, end: 80_000 }, 180_000, [61_000, 80_000]],
  ["the start of the song", { start: 0, end: null }, 180_000, [0, 30_000]],
  ["only the start", { start: 61_000, end: null }, 180_000, [61_000, 91_000]],
  ["only the end", { start: null, end: 80_000 }, 180_000, [50_000, 80_000]],
  ["only an early end", { start: null, end: 10_000 }, 180_000, [0, 10_000]],
  ["neither", { start: null, end: null }, 180_000, [20_000, 50_000]],
  ["neither, in a song of 50 seconds", undefined, 50_000, [20_000, 50_000]],
  ["neither, in a shorter song", undefined, 40_000, [5_000, 35_000]],
  ["neither, in a very short song", undefined, 29_000, [0, null]],
  ["a start after the song", { start: 200_000, end: null }, 180_000, [20_000, 50_000]],
  ["an end before the start", { start: 61_000, end: 60_000 }, 180_000, [20_000, 50_000]],
])("with %s (AC-21)", (_, preview, ms, [start, end]) => {
  expect(previewTimes({ preview, length: { ms, isEstimate: false } })).toEqual({ start, end });
});

test("a song of unknown length begins at the usual place (AC-21)", () => {
  expect(previewTimes({ preview: undefined, length: null })).toEqual({ start: 20_000, end: 50_000 });
});

const files = (...names: string[]) => names.map((name) => ({ name, size: 1, modified: 1 }));
const opener = async (path: string) => new File([path], path);
const textsOf = async (found: { files: Blob[] } | null) => Promise.all((found?.files ?? []).map((file) => file.text()));

test("plays all files but the crowd, or the one that was made for it (AC-21)", async () => {
  const song = aSong("1", { path: "One", files: files("notes.chart", "Song.ogg", "bass.opus", "crowd.ogg") });
  const all = await openPreview(song, opener);
  expect(await textsOf(all)).toEqual(["One/Song.ogg", "One/bass.opus"]);
  expect(all?.start).toBe(20_000);
  const own = await openPreview({ ...song, files: files("song.ogg", "Preview.mp3") }, opener);
  expect(await textsOf(own)).toEqual(["One/Preview.mp3"]);
  expect(own).toMatchObject({ start: 0, end: null });
});

test("reads the files inside a .sng (AC-21)", async () => {
  const content = sng({ name: "One" }, [
    ["notes.chart", "x"],
    ["song.ogg", "sound"],
  ]);
  const boxed = aSong("1", { path: "One.sng", files: files("One.sng") });
  const found = await openPreview(boxed, async () => new File([new Uint8Array(content)], "One.sng"));
  expect(await textsOf(found)).toEqual(["sound"]);
});

test("is silent if there is no audio, or a file cannot be opened (AC-21)", async () => {
  const song = aSong("1", { path: "One", files: files("song.ogg", "bass.ogg") });
  expect(await openPreview({ ...song, files: files("crowd.ogg") }, opener)).toBeNull();
  expect(await openPreview(song, async (path) => (path.includes("bass") ? null : opener(path)))).toBeNull();
  const refuses = async () => {
    throw new DOMException("gone", "NotReadableError");
  };
  expect(await openPreview(song, refuses)).toBeNull();
});
