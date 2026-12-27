import { readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { expect, test } from "vitest";
import { chooseAudio } from "../../src/library/audio-files";
import type { SourceFile } from "../../src/library/find-songs";
import { importSongs } from "../../src/library/import-songs";
import type { Song } from "../../src/library/song";
import { expected, songFolders, writeFolders } from "./song-folders";

async function importAll(files: readonly SourceFile[]) {
  const songs: Song[] = [];
  let found = -1;
  await importSongs(
    files,
    (count) => {
      found = count;
    },
    (song) => songs.push(song),
  );
  expect(songs).toHaveLength(found);
  return songs.sort((a, b) => a.id - b.id);
}
const sources = (files: Record<string, Uint8Array>): SourceFile[] => {
  return Object.entries(files).map(([path, bytes]) => ({ path, bytes: async () => bytes.slice().buffer }));
};
const show = ({ folder, title, parts, problem }: Song) => {
  const listed = parts.map(({ instrument, difficulty, notes }) => `${instrument} ${difficulty} ${notes}`);
  return [folder, title, problem ?? listed.join(", ")];
};
const one = async (changed: Record<string, Uint8Array>) => {
  const { "One/notes.chart": notes, "One/song.ogg": song } = songFolders;
  if (!notes || !song) throw new Error("The song is missing");
  const songs = await importAll(sources({ "One/notes.chart": notes, "One/song.ogg": song, ...changed }));
  return songs[0];
};

test("lists every song of a real folder, or says what is wrong with it, and changes no file (AC-1)", async () => {
  const root = writeFolders();
  try {
    const paths = readdirSync(root, { recursive: true, encoding: "utf8" })
      .map((path) => join(root, path))
      .filter((path) => statSync(path).isFile());
    const state = () => paths.map((path) => [path, statSync(path).mtimeMs, readFileSync(path).toString("hex")]);
    const before = state();
    const songs = await importAll(
      paths.map((path) => {
        return {
          path: `${basename(root)}/${path.slice(root.length + 1)}`,
          bytes: async () => new Uint8Array(readFileSync(path)).buffer,
        };
      }),
    );
    expect(songs.map(show)).toEqual(expected.map(([folder, ...rest]) => [`${basename(root)}/${folder}`, ...rest]));
    expect(state()).toEqual(before);
  } finally {
    rmSync(dirname(root), { recursive: true });
  }
});

test("says which features and audio files are not used", async () => {
  const song = await one({ "One/notes.mp3": new Uint8Array(1) });
  expect(song?.notices).toEqual(["audio files with other names or formats"]);
  expect((await one({}))?.notices).toEqual([]);
});

test("a file that cannot be opened is the problem of its song only", async () => {
  const files = sources(songFolders).map((file) => {
    if (file.path !== "Pack/Two/NOTES.MID") return file;
    return { ...file, bytes: () => Promise.reject(new DOMException("secret/path", "NotFoundError")) };
  });
  const songs = await importAll(files);
  expect(songs.at(-1)?.problem).toBe("A file of this song could not be opened. Choose the folder again.");
  expect(songs.map(show).slice(0, -1)).toEqual(expected.slice(0, -1));
});

test("a fault of the game does not stop the import, and is not blamed on the song", async () => {
  const files = sources(songFolders).map((file) => {
    if (file.path !== "One/notes.chart") return file;
    return { ...file, bytes: () => Promise.reject(new TypeError("secret/path")) };
  });
  const songs = await importAll(files);
  expect(songs[0]?.problem).toBe("The game failed while it read this song. This is a fault of the game.");
  expect(songs).toHaveLength(expected.length);
});

test("reads the other songs while one file does not arrive", async () => {
  const never = sources(songFolders).map((file) => {
    return file.path === "One/notes.chart" ? { ...file, bytes: () => new Promise<never>(() => {}) } : file;
  });
  const songs: Song[] = [];
  void importSongs(
    never,
    () => {},
    (song) => songs.push(song),
  );
  await expect.poll(() => songs.length).toBe(expected.length - 1);
});

test("an empty folder and one song without a folder around it", async () => {
  expect(await importAll([])).toEqual([]);
  const alone = Object.entries(songFolders).filter(([path]) => path.startsWith("Pack/Two/"));
  const songs = await importAll(sources(Object.fromEntries(alone.map(([path, bytes]) => [path.slice(9), bytes]))));
  expect(songs.map(show)).toEqual([["", "Song without a name", "lead expert 3"]]);
});

test("orders numbers in folder names by their value", async () => {
  const { "Pack/Container.sng": file } = songFolders;
  if (!file) throw new Error("The file is missing");
  const songs = await importAll(sources({ "10.sng": file, "9.sng": file, "a.SNG": file }));
  expect(songs.map(({ folder }) => folder)).toEqual(["9.sng", "10.sng", "a.SNG"]);
});

test.each([
  [["song.ogg", "guitar.ogg", "crowd.opus"], ["song.ogg", "guitar.ogg", "crowd.opus"], false],
  [["Song.OGG", "preview.ogg"], ["Song.OGG"], false],
  [["drums.ogg", "drums_1.ogg", "drums_2.ogg"], ["drums_1.ogg", "drums_2.ogg"], false],
  [["vocals.ogg", "vocals_1.ogg"], ["vocals_1.ogg"], false],
  // The explicit files hold only the words that were cut from the others
  [["vocals.ogg", "vocals_explicit.ogg"], ["vocals.ogg", "vocals_explicit.ogg"], false],
  [["vocals.ogg", "vocals_explicit_1.ogg"], ["vocals.ogg", "vocals_explicit_1.ogg"], false],
  [["vocals_explicit.ogg", "vocals_explicit_1.ogg"], ["vocals_explicit_1.ogg"], false],
  // Two formats of one file
  [["song.mp3", "song.ogg", "guitar.ogg"], ["song.ogg", "guitar.ogg"], true],
  [["song.opus", "song.ogg"], ["song.opus"], true],
  [["song.wav", "notes.txt"], [], true],
  [["song.ogg", "my song.ogg"], ["song.ogg"], true],
])("the audio of %j is %j", (names, play, others) => {
  expect(chooseAudio(names)).toEqual({ play, others });
});
