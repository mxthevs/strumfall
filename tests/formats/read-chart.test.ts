import { describe, expect, test } from "vitest";
import type { Chart, Note, Phrase } from "../../src/chart/chart";
import type { ReadResult } from "../../src/formats/format-codes";
import { chooseChart, readChart } from "../../src/formats/read-chart";
import { readIni } from "../../src/formats/song-ini";
import { decodeText } from "../../src/formats/text";
import { bytesOf, changedAtRandom, chart, type Files, midi, rawTrack, utf8 } from "./build-files";
import { chartCases, iniCases, midiCases } from "./cases";

function read(files: Files): ReadResult {
  const name = chooseChart(Object.keys(files));
  if (name === null) throw new Error("The case has no chart");
  const ini = readIni(decodeText(bytesOf(files["song.ini"] ?? "")));
  return readChart(name, bytesOf(files[name] ?? ""), ini);
}
function chartOf(result: ReadResult): Chart {
  if ("failure" in result) throw new Error(result.failure);
  return result.chart;
}

// The notation is explained in cases.ts
const showNotes = (notes: readonly Note[]) => {
  return notes
    .map(({ tick, type, frets }) => {
      const shown = frets.map(({ fret, end }) => (end.tick === tick ? `${fret}` : `${fret}:${end.tick - tick}`));
      return `${tick} ${type} ${shown.join("+")}`;
    })
    .join("; ");
};
const showPhrases = (phrases: readonly Phrase[]) => {
  return phrases.map(({ kind, start, end }) => `${kind} ${start.tick}-${end.tick}`).join("; ");
};

describe.each([
  [".chart", chartCases],
  ["MIDI", midiCases],
  ["song.ini", iniCases],
])("%s", (_, cases) => {
  test.each(cases)("%s", (_feature, files, expected) => {
    const result = read(files);
    if (expected.failure || "failure" in result) {
      expect(result).toEqual({ failure: expected.failure });
      return;
    }
    const { chart, notices } = result;
    const byTrack = <T>(show: (track: (typeof chart.tracks)[number]) => T) => {
      return Object.fromEntries(chart.tracks.map((track) => [`${track.instrument} ${track.difficulty}`, show(track)]));
    };

    expect(byTrack(({ notes }) => showNotes(notes))).toEqual(expected.tracks ?? { "lead expert": expected.notes });
    const phrases = expected.phraseTracks ?? (expected.phrases ? { "lead expert": expected.phrases } : {});
    expect(byTrack((track) => showPhrases(track.phrases))).toEqual(
      byTrack((track) => phrases[`${track.instrument} ${track.difficulty}`] ?? ""),
    );
    expect(notices).toEqual(expected.notices ?? []);
    expect(chart.offsetMs).toBe(expected.offset ?? 0);
    expect(chart.sections.map(({ tick, name }) => `${tick} ${name}`).join("; ")).toBe(expected.sections ?? "");
    if (expected.signs) {
      const signs = chart.timeSignatures.map(({ tick, top, bottom }) => `${tick} ${top}/${bottom}`);
      expect(signs.join("; ")).toBe(expected.signs);
    }
    if (expected.tempos) {
      // MIDI stores whole microseconds for each beat, so a tempo is only nearly the written one
      const tempos = chart.tempos.map(
        ({ tick, bpm, seconds }) => `${tick} ${+bpm.toFixed(3)} at ${+seconds.toFixed(9)}`,
      );
      expect(tempos.join("; ")).toBe(expected.tempos);
    }
    if (expected.times || !expected.tempos) {
      const times = expected.times?.split(" ").map(Number);
      for (const { notes } of chart.tracks) {
        for (const [i, { tick, seconds }] of notes.entries()) {
          expect(seconds).toBeCloseTo(times?.[i] ?? tick / chart.resolution / 2, 9);
        }
      }
    }
  });
});

test("the end of a sustain follows a tempo change inside it", () => {
  const song = "[Song]\n{\nResolution = 192\n}\n[SyncTrack]\n{\n0 = B 120000\n192 = B 60000\n}\n";
  const chart = chartOf(readChart("notes.chart", utf8(`${song}[ExpertSingle]\n{\n0 = N 0 384\n}\n`), new Map()));
  // One beat at 120 BPM and one at 60 BPM
  expect(chart.tracks[0]?.notes[0]?.frets[0]?.end.seconds).toBe(1.5);
});

test("positions stay exact through a long song", () => {
  // 100 BPM is 600,000 microseconds for a beat, so 10,000 beats last exactly 6,000 seconds
  const beats = Array.from({ length: 10_001 }, (_, beat) => `${beat * 192} = B 100000`).join("\n");
  const text = `[Song]\n{\nResolution = 192\n}\n[SyncTrack]\n{\n${beats}\n}\n[ExpertSingle]\n{\n1920000 = N 0 0\n}\n`;
  const chart = chartOf(readChart("notes.chart", utf8(text), new Map()));
  expect(chart.tracks[0]?.notes[0]?.seconds).toBeCloseTo(6000, 6);
});

test.each([
  ["UTF-8", [0x53, 0xc3, 0xa9]],
  ["UTF-8 with a mark", [0xef, 0xbb, 0xbf, 0x53, 0xc3, 0xa9]],
  ["UTF-16, little end first", [0xff, 0xfe, 0x53, 0, 0xe9, 0]],
  ["UTF-16, big end first", [0xfe, 0xff, 0, 0x53, 0, 0xe9]],
  ["the encoding of older Windows programs", [0x53, 0xe9]],
])("text in %s", (_, bytes) => {
  expect(decodeText(Uint8Array.from(bytes))).toBe("S\u00e9");
});

test("a MIDI position beyond every real song is damage", () => {
  // Each text event is as far from the one before as the format allows
  const far = [0xff, 0xff, 0xff, 0x7f, 0xff, 1, 0];
  const file = midi([rawTrack(Array.from({ length: 17 }, () => far).flat())]);
  expect(readChart("notes.mid", file, new Map())).toEqual({ failure: "damaged" });
});

test("a damaged line in song.ini does not hold up the import", () => {
  const spaces = " ".repeat(500_000);
  const begin = performance.now();
  const ini = readIni(`name${spaces}x\ndelay = 1${spaces}x\ndelay = ${spaces}5`);
  readChart("notes.chart", utf8(chart({ ExpertSingle: "0 = N 0 0" })), new Map([...ini, ["delay", `1${spaces}x`]]));
  expect(ini.get("delay")).toBe("5");
  // With a time that grows with the square of the length, this took minutes
  expect(performance.now() - begin).toBeLessThan(1000);
});

describe("which file is the chart", () => {
  test.each([
    [["song.ini", "Notes.CHART", "notes.mid"], "notes.mid"],
    [["notes.chart", "notes.midi"], "notes.midi"],
    [["a.chart", "b [F].chart"], "b [F].chart"],
    [["song.ini", "song.ogg", "other.mid"], null],
    [["images/a.chart", "charts\\b [Y].chart", "old/notes.mid"], null],
    [[], null],
  ])("%j: %s", (names, expected) => {
    expect(chooseChart(names)).toBe(expected);
  });
});

// Whatever a file holds, the game gets a usable chart or a code (N-1)
describe("damage never escapes", () => {
  const check = (files: Files) => {
    const result = read(files);
    if ("failure" in result) return;
    for (const { notes, phrases } of result.chart.tracks) {
      const positions = [...notes, ...notes.flatMap(({ frets }) => frets.map(({ end }) => end))];
      for (const { start, end } of phrases) positions.push(start, end);
      const isUsable = ({ tick, seconds }: (typeof positions)[number]) => {
        return Number.isFinite(tick) && Number.isFinite(seconds) && tick >= 0 && seconds >= 0;
      };
      if (!positions.every(isUsable)) throw new Error("A position is not usable");
      if (notes.some(({ tick }, i) => tick <= (notes[i - 1]?.tick ?? -1))) throw new Error("Notes are out of order");
    }
  };

  test.each([...chartCases, ...midiCases])("%s", (_feature, files) => {
    const [name = "", content = ""] = Object.entries(files)[0] ?? [];
    const bytes = bytesOf(content);
    for (let length = 0; length < bytes.length; length += 1) check({ [name]: bytes.slice(0, length) });
    for (const changed of changedAtRandom(bytes, 300)) check({ [name]: changed });
  });

  test("a MIDI file is refused at every place where it can be cut off", () => {
    const [, files] = midiCases[0] ?? [];
    const bytes = bytesOf(files?.["notes.mid"] ?? "");
    expect(read({ "notes.mid": bytes })).toHaveProperty("chart");
    for (let length = 0; length < bytes.length; length += 1) {
      expect(read({ "notes.mid": bytes.slice(0, length) })).toHaveProperty("failure");
    }
  });

  test("numbers with hundreds of digits", () => {
    const huge = "9".repeat(400);
    const sync = `0 = B ${huge}\n0 = TS ${huge}\n0 = TS 4 ${huge}`;
    const result = read({
      "notes.chart": chart({ ExpertSingle: `0 = N 0 ${huge}\n${huge} = N 0 0\n0 = N 1 0` }, { sync }),
    });
    expect(chartOf(result).tempos).toEqual([{ tick: 0, bpm: 120, seconds: 0 }]);
    expect(result).toHaveProperty("notices", ["damaged-parts"]);
  });
});

test("nothing that a file says is in a code (AC-7)", () => {
  const secret = "Marker of the test";
  const words = `0 = E "${secret}"`;
  const inChart = chart(
    { ExpertSingle: `0 = N 0 0\n${words}\n${secret}`, [secret]: words },
    { song: `Resolution = 192\nOffset = ${secret}`, events: words },
  );
  for (const [name, content] of Object.entries({ "notes.chart": inChart, "notes.mid": secret })) {
    const result = readChart(name, utf8(content), new Map([["delay", secret]]));
    const codes = "failure" in result ? [result.failure] : result.notices;
    expect(codes.length).toBeGreaterThan(0);
    expect(codes.join()).not.toContain("Marker");
  }
});
