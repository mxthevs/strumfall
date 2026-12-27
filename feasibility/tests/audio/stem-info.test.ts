import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { findPulses, knownPulses, makePulses } from "../../src/audio/pulses";
import { readStemInfo, songRate } from "../../src/audio/stem-info";

const read = (name: string) => new Uint8Array(readFileSync(new URL(`../fixtures/audio/${name}`, import.meta.url)));

test.each([
  ["song.ogg", { kind: "vorbis", sampleRate: 44100, tagged: false }],
  ["crowd.ogg", { kind: "vorbis", sampleRate: 48000, tagged: false }],
  ["guitar.opus", { kind: "opus", sampleRate: 48000, tagged: false }],
  ["rhythm.mp3", { kind: "mp3", sampleRate: 44100, tagged: true }],
  ["bass.mp3", { kind: "mp3", sampleRate: 44100, tagged: false }],
  ["keys.mp3", { kind: "mp3", sampleRate: 22050, tagged: false }],
])("reads the start of %s", async (name, expected) => {
  expect(await readStemInfo(new Blob([read(name)]))).toEqual(expected);
});

test("a tag that does not name an encoder says nothing about silence", async () => {
  const bytes = read("rhythm.mp3");
  const name = new TextDecoder("latin1").decode(bytes).indexOf("Lavc");
  bytes.fill(0, name, name + 9);
  expect(await readStemInfo(new Blob([bytes]))).toMatchObject({ tagged: false });
});

test("a Vorbis file with an impossible sample rate is damaged (F-6)", async () => {
  for (const rate of [0, 1, 4_000_000_000]) {
    const bytes = read("song.ogg");
    new DataView(bytes.buffer).setUint32(40, rate, true); // After a page of 28 bytes and 12 of the packet
    expect(await readStemInfo(new Blob([bytes]))).toBeNull();
  }
});

test("finds the sound behind a large picture and other data", async () => {
  const picture = new Uint8Array(300_000).fill(0xff);
  picture.set([0x49, 0x44, 0x33, 4, 0, 0, ...[21, 14, 7, 0].map((shift) => ((picture.length - 10) >> shift) & 127)]);
  const file = new Blob([picture, new Uint8Array([0xff, 0xfb, 0x90, 0]), read("bass.mp3")]);
  expect(await readStemInfo(file)).toEqual({ kind: "mp3", sampleRate: 44100, tagged: false });
});

test("refuses everything else, also files that are cut off", async () => {
  const wav = new TextEncoder().encode("RIFF....WAVEfmt ");
  const files = [new Uint8Array(), wav, new Uint8Array(5000), new Uint8Array(5000).fill(0xff)];
  files.push(read("song.ogg").slice(0, 38), read("guitar.opus").slice(0, 30), read("bass.mp3").slice(0, 100));
  for (const bytes of files) expect(await readStemInfo(new Blob([bytes]))).toBeNull();
});

test("finds pulses where they are, also between two samples, and says when one is missing", () => {
  const samples = makePulses(44100, 1, [0.2, 0.5]);
  const late = findPulses(samples, 44100, knownPulses, 20);
  expect(late[0]).toBeCloseTo(0, 1);
  expect(late[1]).toBeCloseTo(0, 1);
  expect(late[2]).toBeNull();
  const moved = findPulses(new Float32Array([...new Float32Array(300), ...samples]), 44100, [0.2], 20);
  expect(moved[0]).toBeCloseTo(300, 1);
});

test.each([
  ["one file", [22050], 22050],
  ["the rate of most files, although it is lower", [44100, 48000, 44100], 44100],
  ["the rate of most files, although it is higher", [44100, 48000, 48000], 48000],
  ["most files without more than half of them", [96000, 44100, 48000, 44100], 44100],
  ["the higher rate in a tie", [44100, 48000], 48000],
  ["the higher rate in a tie of two rates above a third", [44100, 48000, 96000, 48000, 44100], 48000],
])("the rate of a song does not depend on the order of its files: %s (F-11)", (_, rates, expected) => {
  const infos = rates.map((sampleRate) => ({ kind: "vorbis" as const, sampleRate, tagged: false }));
  // Every file comes first once, in both directions
  const turned = infos.map((_info, at) => [...infos.slice(at), ...infos.slice(0, at)]);
  for (const order of [...turned, ...turned.map((each) => each.toReversed())]) expect(songRate(order)).toBe(expected);
});

test("without readable files there is no rate", () => {
  expect(songRate([])).toBeNull();
});
