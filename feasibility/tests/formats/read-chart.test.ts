import { describe, expect, test } from "vitest";
import type { Note, Phrase } from "../../../src/chart/chart";
import { chooseChart, readChart } from "../../src/formats/read-chart";
import { ChartError } from "../../src/formats/result";
import { readIni } from "../../src/formats/song-ini";
import { decodeText } from "../../src/formats/text";
import { chart, midi, rawTrack, utf8 } from "./build-files";
import { type Case, chartCases, iniCases, midiCases } from "./cases";

type Files = Case[1];
const bytesOf = (content: string | Uint8Array) => (typeof content === "string" ? utf8(content) : content);

function read(files: Files) {
  const name = chooseChart(Object.keys(files));
  if (name === null) throw new Error("The case has no chart");
  const ini = readIni(decodeText(bytesOf(files["song.ini"] ?? "")));
  return readChart(name, bytesOf(files[name] ?? ""), ini);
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
    if (expected.error) {
      expect(() => read(files)).toThrow(ChartError);
      expect(() => read(files)).toThrow(expected.error);
      return;
    }
    const { chart, notices } = read(files);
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
  const { chart } = readChart("notes.chart", utf8(`${song}[ExpertSingle]\n{\n0 = N 0 384\n}\n`), new Map());
  // One beat at 120 BPM and one at 60 BPM
  expect(chart.tracks[0]?.notes[0]?.frets[0]?.end.seconds).toBe(1.5);
});

test("positions stay exact through a long song", () => {
  // 100 BPM is 600,000 microseconds for a beat, so 10,000 beats last exactly 6,000 seconds
  const beats = Array.from({ length: 10_001 }, (_, beat) => `${beat * 192} = B 100000`).join("\n");
  const text = `[Song]\n{\nResolution = 192\n}\n[SyncTrack]\n{\n${beats}\n}\n[ExpertSingle]\n{\n1920000 = N 0 0\n}\n`;
  const { chart } = readChart("notes.chart", utf8(text), new Map());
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
  expect(() => readChart("notes.mid", file, new Map())).toThrow(/damaged/);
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
    [[], null],
  ])("%j: %s", (names, expected) => {
    expect(chooseChart(names)).toBe(expected);
  });
});

// Whatever a file holds, the game gets a usable chart or a message for the player
describe("damage never escapes", () => {
  const check = (files: Files) => {
    try {
      for (const { notes, phrases } of read(files).chart.tracks) {
        const positions = [...notes, ...notes.flatMap(({ frets }) => frets.map(({ end }) => end))];
        for (const { start, end } of phrases) positions.push(start, end);
        if (
          !positions.every(({ tick, seconds }) => Number.isFinite(tick) && Number.isFinite(seconds) && seconds >= 0)
        ) {
          throw new Error("A position is not usable");
        }
        if (notes.some(({ tick }, i) => tick <= (notes[i - 1]?.tick ?? -1))) throw new Error("Notes are out of order");
      }
    } catch (error) {
      if (!(error instanceof ChartError)) throw error;
    }
  };
  // The same changes on every run
  let state = 1;
  const random = (below: number) => {
    state = (state * 48271) % 2147483647;
    return state % below;
  };

  test.each([...chartCases, ...midiCases])("%s", (_feature, files) => {
    const [name = "", content = ""] = Object.entries(files)[0] ?? [];
    const bytes = bytesOf(content);
    for (let length = 0; length < bytes.length; length += 1) check({ [name]: bytes.slice(0, length) });
    for (let run = 0; run < 300; run += 1) {
      const changed = bytes.slice();
      for (let i = 0; i <= random(3); i += 1) changed[random(changed.length)] = random(256);
      check({ [name]: changed });
    }
  });

  test("a MIDI file is refused at every place where it can be cut off", () => {
    const [, files] = midiCases[0] ?? [];
    const bytes = bytesOf(files?.["notes.mid"] ?? "");
    expect(() => read({ "notes.mid": bytes })).not.toThrow();
    for (let length = 0; length < bytes.length; length += 1) {
      expect(() => read({ "notes.mid": bytes.slice(0, length) })).toThrow(ChartError);
    }
  });
});
