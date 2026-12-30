import { expect, test } from "vitest";
import { chooseAudio } from "../../src/library/audio-files";
import { findSongs } from "../../src/library/find-songs";

const find = (...paths: string[]) => {
  return findSongs(paths.map((path) => ({ path }))).map(({ path, files }) => [path, [...files.keys()].join(" ")]);
};

test("finds songs at every depth, and leaves ordinary folders out (AC-1)", () => {
  expect(
    find(
      "One/notes.chart",
      "One/song.ogg",
      "One/Thumbs.db",
      "Pack/Deep/Deeper/NOTES.MID",
      "Pack/Deep/Deeper/._notes.chart",
      "Pack/desktop.ini",
      "Pack/Container.SNG",
      "Pack/No chart/song.ini",
      "Pack/Only audio/guitar.mp3",
      "Music/track 1.mp3",
      "Pictures/._notes.chart",
      "Pictures/cover.png",
      ".DS_Store",
    ),
  ).toEqual([
    ["One", "notes.chart song.ogg"],
    ["Pack/Container.SNG", "Container.SNG"],
    ["Pack/Deep/Deeper", "NOTES.MID"],
    ["Pack/No chart", "song.ini"],
    ["Pack/Only audio", "guitar.mp3"],
  ]);
});

test("a chosen folder can be the song itself, and may be empty", () => {
  expect(find("notes.chart", "song.ogg")).toEqual([["", "notes.chart song.ogg"]]);
  expect(find()).toEqual([]);
});

test("orders numbers in names by their value", () => {
  expect(find("10.sng", "9.sng", "a.SNG").map(([path]) => path)).toEqual(["9.sng", "10.sng", "a.SNG"]);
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
])("the audio of %j is %j", (names, play, hasOthers) => {
  expect(chooseAudio(names)).toEqual({ play, hasOthers });
});
