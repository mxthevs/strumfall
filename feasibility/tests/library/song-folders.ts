// A folder with synthetic songs of both formats, damaged ones, and folders without songs (AC-1).
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { chart, midi, note, track } from "../../../tests/formats/build-files";

/** Stands in every path, title, and chart text, so a leak can be found (AC-21). */
export const marker = "Private-Marker";

const text = (value: string) => new TextEncoder().encode(value);
const ini = `[song]\nname = ${marker} One\nartist = ${marker} Artist\n`;
const goodChart = chart(
  {
    ExpertSingle: "0 = N 0 0\n192 = N 1 0",
    EasySingle: "0 = N 0 0",
    ExpertDoubleBass: "0 = N 2 0",
    EasyDoubleBass: "0 = N 2 0",
  },
  { events: `0 = E "section ${marker}"` },
);
const goodMidi = midi([track("PART GUITAR", note(0, 96), note(480, 97), note(960, 98))]);
const sound = new Uint8Array(4); // Import looks only at the names of audio files

export const songFolders: Record<string, Uint8Array> = {
  "One/notes.chart": text(goodChart),
  "One/song.ini": text(ini),
  "One/song.ogg": sound,
  "One/commentary.wav": sound,
  "Pack/Two/NOTES.MID": goodMidi,
  "Pack/Two/Guitar.mp3": sound,
  "Pack/Two/._notes.chart": text("written by the operating system"),
  "Pack/Cut off/notes.mid": goodMidi.slice(0, -6),
  "Pack/Cut off/song.ogg": sound,
  "Pack/Empty/notes.chart": new Uint8Array(),
  "Pack/Empty/song.ogg": sound,
  "Pack/Drums only/notes.chart": text(chart({ ExpertDrums: "0 = N 0 0" })),
  "Pack/Drums only/song.ogg": sound,
  "Pack/No chart/song.ini": text(ini),
  "Pack/No audio/notes.chart": text(goodChart),
  "Pack/No audio/preview.ogg": sound,
  "Pack/Container.sng": sound,
  "Pack/Only audio/song.ogg": sound,
  "Pictures/cover.png": sound,
  "Pictures/._notes.chart": text("written by the operating system"),
  "Ordinary music/track 1.mp3": sound,
  "readme.txt": text(marker),
};

/** Every song in the order of the list, with its parts or its problem. Written by hand. */
export const expected: [folder: string, title: string, result: string][] = [
  ["One", `${marker} One`, "lead easy 1, lead expert 2, bass easy 1, bass expert 1"],
  ["Pack/Container.sng", "Container.sng", "The game cannot read .sng files yet."],
  ["Pack/Cut off", "Cut off", "The chart file is cut off."],
  ["Pack/Drums only", "Drums only", "This chart has no guitar or bass notes that the game can play."],
  ["Pack/Empty", "Empty", "This is not a .chart file."],
  [
    "Pack/No audio",
    "No audio",
    "This folder has no audio that the game can play, such as song.ogg, song.opus, or song.mp3.",
  ],
  ["Pack/No chart", `${marker} One`, "This folder has no chart: no .chart file, and no notes.mid."],
  ["Pack/Only audio", "Only audio", "This folder has no chart: no .chart file, and no notes.mid."],
  ["Pack/Two", "Two", "lead expert 3"],
];

/** Writes the files into a new temporary folder and returns its path. */
export function writeFolders(files = songFolders): string {
  const root = join(mkdtempSync(join(tmpdir(), "strumfall-")), `${marker} songs`);
  for (const [path, bytes] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), bytes);
  }
  return root;
}
