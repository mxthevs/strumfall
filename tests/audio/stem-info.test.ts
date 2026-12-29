import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { KNOWN_PULSES } from "../../src/audio/known-sounds";
import { findPulses } from "../../src/audio/pulses";
import { readStemInfo } from "../../src/audio/stem-info";
import { makePulses } from "./make-pulses";
import { makeWav } from "./wav";

const read = (name: string) => new Uint8Array(readFileSync(new URL(`../fixtures/audio/${name}`, import.meta.url)));

test.each([
  ["song.ogg", { kind: "vorbis", sampleRate: 44100 }],
  ["crowd.ogg", { kind: "vorbis", sampleRate: 48000 }],
  ["guitar.opus", { kind: "opus" }],
  ["rhythm.mp3", { kind: "mp3", sampleRate: 44100, tagged: true }],
  ["bass.mp3", { kind: "mp3", sampleRate: 44100, tagged: false }],
  ["keys.mp3", { kind: "mp3", sampleRate: 22050, tagged: false }],
])("reads the start of %s", async (name, expected) => {
  expect(await readStemInfo(new Blob([read(name)]))).toEqual(expected);
});

test("recognizes a WAV file", async () => {
  expect(await readStemInfo(makeWav(44100, [new Float32Array(10)]))).toEqual({ kind: "wav" });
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
  const video = new TextEncoder().encode("RIFF....AVI LIST");
  const files = [new Uint8Array(), video, new Uint8Array(5000), new Uint8Array(5000).fill(0xff)];
  files.push(read("song.ogg").slice(0, 38), read("guitar.opus").slice(0, 30), read("bass.mp3").slice(0, 100));
  for (const bytes of files) expect(await readStemInfo(new Blob([bytes]))).toBeNull();
});

test("finds pulses where they are, also between two samples, and says when one is missing", () => {
  const samples = makePulses(44100, 1, [0.2, 0.5]);
  const late = findPulses(samples, 44100, KNOWN_PULSES, 20);
  expect(late[0]).toBeCloseTo(0, 1);
  expect(late[1]).toBeCloseTo(0, 1);
  expect(late[2]).toBeNull();
  const moved = findPulses(new Float32Array([...new Float32Array(300), ...samples]), 44100, [0.2], 20);
  expect(moved[0]).toBeCloseTo(300, 1);
});
