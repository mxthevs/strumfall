import { expect, test } from "vitest";
import { chooseChart, readChart } from "../../src/formats/read-chart";
import { openSng, type Sng } from "../../src/formats/sng";
import { changedAtRandom, chart, midi, note, sng, track, utf8 } from "./build-files";

/** Opens bytes as a file would be opened, and keeps which ranges were asked for. */
function opened(bytes: Uint8Array) {
  const ranges: [start: number, end: number][] = [];
  const result = openSng(bytes.length, async (start, end) => {
    if (start < 0 || end < start || end > bytes.length) throw new Error(`Not in the file: ${start} to ${end}`);
    ranges.push([start, end]);
    return bytes.slice(start, end);
  });
  return { ranges, result };
}
async function openWell(bytes: Uint8Array): Promise<Sng> {
  const result = await opened(bytes).result;
  if ("failure" in result) throw new Error(result.failure);
  return result;
}

const guitar = "0 = N 0 0\n66 = N 1 0";
const values = { name: "Synthetic", Hopo_Frequency: " 66 " };
const audio = Uint8Array.from({ length: 1000 }, (_, i) => (i * 7) % 256);

test.each([
  ["notes.chart", utf8(chart({ ExpertSingle: guitar }))],
  ["notes.mid", midi([track("PART GUITAR", note(0, 96), note(66, 97))])],
])("%s inside gives the same as in a folder (AC-3)", async (name, content) => {
  const pack = await openWell(
    sng(values, [
      ["images/notes.mid", "No chart"],
      ["song.ogg", audio],
      [name, content],
    ]),
  );
  expect(chooseChart(pack.files.map((file) => file.name))).toBe(name);
  const inside = await pack.read(name);
  expect(inside).toEqual(content);
  const settings = new Map([["hopo_frequency", "66"]]);
  expect(pack.values.get("hopo_frequency")).toBe("66");
  const result = readChart(name, inside ?? new Uint8Array(), pack.values);
  expect(result).toEqual(readChart(name, content, settings));
  expect("chart" in result && result.chart.tracks[0]?.notes[1]?.type).toBe("hopo");
});

test("audio stays unread until it is asked for, and then only the part asked for (AC-3)", async () => {
  const bytes = sng(values, [
    ["notes.chart", chart({ ExpertSingle: guitar })],
    ["song.ogg", audio],
  ]);
  const { ranges, result } = opened(bytes);
  const pack = await result;
  if ("failure" in pack) throw new Error(pack.failure);
  const audioStart = bytes.length - audio.length;
  await pack.read("notes.chart");
  expect(Math.max(...ranges.map(([, end]) => end))).toBeLessThanOrEqual(audioStart);
  expect(pack.files[1]).toEqual({ name: "song.ogg", size: 1000 });

  expect(await pack.read("song.ogg", 301, 700)).toEqual(audio.slice(301, 700));
  expect(ranges.at(-1)).toEqual([audioStart + 301, audioStart + 700]);
  expect(await pack.read("song.ogg", 990, 5000)).toEqual(audio.slice(990));
  expect(await pack.read("song.ogg", 5000)).toEqual(new Uint8Array());
  expect(await pack.read("other.ogg")).toBeNull();
});

test("an empty container, and two files with one name", async () => {
  const empty = await openWell(sng({}, []));
  expect([empty.values.size, empty.files]).toEqual([0, []]);
  const twice = await openWell(
    sng({}, [
      ["a.txt", "first"],
      ["a.txt", "second"],
    ]),
  );
  expect(twice.files).toHaveLength(1);
  expect(await twice.read("a.txt")).toEqual(utf8("first"));
});

const whole = sng(values, [
  ["notes.chart", chart({ ExpertSingle: guitar })],
  ["song.ogg", audio.slice(0, 40)],
]);
const withNumber = (at: number, ...bytes: number[]) => {
  const changed = whole.slice();
  changed.set(bytes, at);
  return changed;
};
const lengthOfMetadata = whole[26] ?? 0;
const index = 26 + 8 + lengthOfMetadata;
const full = [255, 255, 255, 255, 255, 255, 255, 255];

test.each([
  ["empty", new Uint8Array(), "not-an-sng-file"],
  ["something else", utf8("Synthetic text that is no container"), "not-an-sng-file"],
  ["text with a byte order mark", utf8("\ufeffSNG, and more text than a header has"), "not-an-sng-file"],
  ["another version", sng({}, [], 2), "unknown-sng-version"],
  ["a list that is longer than the file", withNumber(26, ...full), "cut-off"],
  ["more values than there are", withNumber(34, ...full), "damaged"],
  ["a negative length", withNumber(42, 255, 255, 255, 255), "damaged"],
  ["more files than there are", withNumber(index + 8, ...full), "damaged"],
  ["a file that ends after the container", withNumber(index + 16 + 1 + "notes.chart".length, ...full), "cut-off"],
])("damaged: %s (AC-4)", async (_, bytes, failure) => {
  expect(await opened(bytes).result).toEqual({ failure });
});

test("cut off anywhere, it is refused, and no byte beyond its end is asked for (AC-4)", async () => {
  for (let length = 1; length < whole.length; length += 1) {
    expect(await opened(whole.slice(0, length)).result).toEqual({ failure: "cut-off" });
  }
});

test("damage never escapes (AC-5)", async () => {
  for (const changed of changedAtRandom(whole, 3000)) {
    const pack = await opened(changed).result;
    if ("failure" in pack) continue;
    for (const { name, size } of pack.files) expect(await pack.read(name)).toHaveLength(size);
  }
});

test("a file that is gone is no fault of the container", async () => {
  const gone = new Error("gone");
  await expect(openSng(100, () => Promise.reject(gone))).rejects.toBe(gone);
});

test("a file of any length is unmasked from any place, up to its last byte", async () => {
  const audio = Uint8Array.from({ length: 1027 }, (_, i) => (i * 31) % 251);
  const bytes = sng({}, [["song.ogg", audio]]);
  const pack = await openSng(bytes.length, async (start, end) => bytes.slice(start, end));
  if ("failure" in pack) throw new Error(pack.failure);
  for (const start of [0, 1, 2, 3, 15, 255, 256, 257, 1024, 1026]) {
    expect(await pack.read("song.ogg", start)).toEqual(audio.slice(start));
  }
});
