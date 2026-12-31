import { expect, test } from "vitest";
import { readChart } from "../../src/formats/read-chart";
import { KEYS_THAT_CHANGE_CHARTS, readIni } from "../../src/formats/song-ini";
import { findSongs } from "../../src/library/find-songs";
import { type ReadOptions, readSong } from "../../src/library/read-song";
import type { SongFacts } from "../../src/library/song";
import type { FolderFile } from "../../src/storage/folder-files";
import { type Files, midi, note, sng, track } from "../formats/build-files";
import { chartWith, folderOf, goneFile, iniOf } from "./files";

const read = async (files: Files | FolderFile[], options: Partial<ReadOptions> = {}) => {
  const [song] = findSongs(Array.isArray(files) ? files : folderOf(files));
  if (!song) throw new Error("No song was found");
  return readSong(song, { seesSettings: true, known: null, isLoose: false, nameOfRoot: "Root", ...options });
};
const GOOD = { "One/notes.chart": chartWith(3), "One/song.ogg": "sound" };
const INI = iniOf({
  name: "<color=#ff0000>Red</color> title",
  artist: "Artist",
  frets: "Somebody",
  hopo_frequency: "170",
});

test("reads what the library saves, and nothing else (F-9)", async () => {
  const facts = await read({ ...GOOD, "One/song.ini": INI });
  expect(facts).toEqual({
    title: "Red title",
    artist: "Artist",
    album: "",
    year: "",
    genre: "",
    charter: "Somebody",
    length: { ms: 1000, isEstimate: true },
    parts: [{ instrument: "lead", difficulty: "expert", notes: 3 }],
    settings: { hopo_frequency: "170" },
    chartHash: expect.stringMatching(/^[0-9a-f]{64}$/),
    audio: ["song.ogg"],
    notices: [],
    problem: null,
    intensities: {},
    preview: { start: null, end: null },
  });
});

test("reads how hard each instrument is, and the times of the preview (SPEC-008, AC-3)", async () => {
  const ini = iniOf({
    ...{ diff_guitar: "0", diff_bass: "6 ; hard", diff_rhythm: "7", diff_guitar_coop: "-1", diff_drums: "3" },
    ...{ preview_start_time: "55000", preview_end_time: "-1" },
  });
  expect(await read({ ...GOOD, "One/song.ini": ini })).toMatchObject({
    intensities: { lead: 0, bass: 6, rhythm: 6 },
    preview: { start: 55000, end: null },
  });
  const none = await read({ ...GOOD, "One/song.ini": iniOf({ diff_guitar: "hard", preview_start_time: "-1" }) });
  expect(none).toMatchObject({ intensities: {}, preview: { start: null, end: null } });
  const chartOnly = { ...GOOD, "One/notes.chart": chartWith(1, "PreviewStart = 45.28\nPreviewEnd = 0") };
  expect((await read(chartOnly)).preview).toEqual({ start: 45280, end: null });
});

test("the length is the written one if there is one (F-10)", async () => {
  const lengthWith = async (song_length: string) => {
    return (await read({ ...GOOD, "One/song.ini": iniOf({ song_length }) })).length;
  };
  expect(await lengthWith("90000")).toEqual({ ms: 90000, isEstimate: false });
  for (const wrong of ["0", "-1", "long"]) expect(await lengthWith(wrong)).toEqual({ ms: 1000, isEstimate: true });
});

test("titles come from song.ini, then from the chart, then from the folder", async () => {
  const song = 'Resolution = 192\nName = "In the chart"\nArtist = "Somebody"\nYear = ", 2008"';
  const files = { "One/notes.chart": chartWith(1, song), "One/song.ogg": "sound" };
  expect(await read(files)).toMatchObject({ title: "In the chart", artist: "Somebody", year: "2008" });
  expect(await read({ ...files, "One/song.ini": iniOf({ name: "In the file" }) })).toMatchObject({
    title: "In the file",
    artist: "Somebody",
  });
  expect(await read(GOOD)).toMatchObject({ title: "One", artist: "" });
});

test("markup that is no style stays as it is, for the page to show as text", async () => {
  const name = '<img src=x onerror="alert(1)"> 1 < 2';
  expect((await read({ ...GOOD, "One/song.ini": iniOf({ name }) })).title).toBe(name);
});

test("an .sng gives the same as its folder (AC-13)", async () => {
  const values = { name: "Title", hopo_frequency: "170" };
  const inFolder = await read({ ...GOOD, "One/song.ini": iniOf(values) });
  const container = sng(values, [
    ["notes.chart", GOOD["One/notes.chart"]],
    ["song.ogg", "sound"],
  ]);
  expect(await read({ "One.sng": container })).toEqual(inFolder);
  // No browser hides what is inside
  expect(await read({ "One.sng": container }, { seesSettings: false })).toEqual(inFolder);
});

test("neither a folder nor an .sng has its audio read (N-1)", async () => {
  const [opened] = folderOf({ "One/notes.chart": chartWith(1) });
  if (!opened) throw new Error("No file");
  expect((await read([opened, goneFile("One/song.ogg")])).problem).toBeNull();
});

test.each<[string, Files, Partial<ReadOptions>, SongFacts["problem"]]>([
  ["no chart", { "One/song.ini": INI }, {}, { part: "library", code: "no-chart" }],
  ["no audio", { "One/notes.chart": chartWith(1) }, {}, { part: "library", code: "no-audio" }],
  [
    "a chart alone",
    { "notes.chart": chartWith(1) },
    { isLoose: true },
    { part: "library", code: "chart-without-audio-chosen" },
  ],
  ["a cut chart", { ...GOOD, "One/notes.chart": "[Song]\n{" }, {}, { part: "formats", code: "cut-off" }],
  ["no container", { "One.sng": "text" }, {}, { part: "formats", code: "not-an-sng-file" }],
  ["hidden settings", GOOD, { seesSettings: false }, { part: "library", code: "settings-hidden" }],
])("says why a song cannot be played: %s (F-25)", async (_, files, options, problem) => {
  expect((await read(files, options)).problem).toEqual(problem);
});

test("a file that cannot be opened is the problem of its song", async () => {
  const gone = [goneFile("One/notes.chart"), ...folderOf({ "One/song.ogg": "sound" })];
  expect((await read(gone)).problem).toEqual({ part: "library", code: "file-not-opened" });
});

test("hidden settings are taken from what is known (F-16)", async () => {
  const known = await read({ ...GOOD, "One/song.ini": `${INI}\nsong_length = 90000` });
  expect(await read(GOOD, { seesSettings: false, known })).toEqual(known);
  const incomplete = await read(GOOD, { seesSettings: false });
  expect(await read(GOOD, { seesSettings: false, known: incomplete })).toEqual(incomplete);
});

test("audio with other names is mentioned", async () => {
  expect((await read({ ...GOOD, "One/commentary.wav": "sound" })).notices).toEqual(["other-audio"]);
});

test("the saved settings alone give the same chart as the whole song.ini (F-9)", () => {
  const values: Record<string, string> = {
    ...{ delay: "250", eighthnote_hopo: "1", end_events: "0", hopo_frequency: "300", hopofreq: "3" },
    ...{ multiplier_note: "103", star_power_note: "103", sustain_cutoff_threshold: "200" },
  };
  expect(Object.keys(values)).toEqual(KEYS_THAT_CHANGE_CHARTS);
  const notes = midi([
    track("PART GUITAR", ...[0, 1, 2, 3].map((i) => note(i * 240, 96 + i, 190)), note(0, 103, 500), note(0, 116, 10)),
  ]);
  for (const key of KEYS_THAT_CHANGE_CHARTS) {
    const only = readChart("notes.mid", notes, readIni(iniOf({ [key]: values[key] ?? "", name: "Title" })));
    expect(only, key).toEqual(readChart("notes.mid", notes, new Map([[key, values[key] ?? ""]])));
    // Each of them must matter here, or this test would prove nothing. hopofreq only counts without hopo_frequency
    expect(only, key).not.toEqual(readChart("notes.mid", notes, new Map()));
  }
});
