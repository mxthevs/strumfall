// Decoding in pieces, in a real decoder (ADR-0010; SPEC-001, AC-8 and AC-22). The tests stand in for the audio worklet.
import { afterEach, expect, test, vi } from "vitest";
import { decodePieces } from "../../src/audio/decode-pieces";
import { measureDecoderDelays } from "../../src/audio/decoder-delays";
import { openMp3 } from "../../src/audio/mp3-stem";
import { openOgg } from "../../src/audio/ogg-stem";
import type {
  FromDecoder,
  FromPage,
  FromWorklet,
  Piece,
  ToDecoder,
  ToWorklet,
  WorkletOptions,
} from "../../src/audio/piece-messages";
import { openPieces, preparePieces } from "../../src/audio/pieces";
import { findPulses } from "../../src/audio/pulses";
import { loadSound } from "../../src/audio/sound";
import { readStemInfo } from "../../src/audio/stem-info";
import { audioFiles, pulseTimes } from "../fixtures/audio/files";
import { changePages, repeatMp3, repeatOpus, withSecondStream, withVbri } from "./long-files";

const addresses = import.meta.glob<string>("../fixtures/audio/*.{ogg,opus,mp3}", {
  query: "?url",
  import: "default",
  eager: true,
});
const load = async (name: string) => (await fetch(addresses[`../fixtures/audio/${name}`] ?? "")).blob();
const withInfo = async (file: Blob) => {
  const info = await readStemInfo(file);
  if (!info || info.kind === "wav") throw new Error("not recognized");
  return { file, info };
};
const delays = await measureDecoderDelays();
const mp3DecoderDelay = delays.mp3InPieces ?? 0;

const open: { stop(): void }[] = [];
afterEach(() => {
  for (const each of open.splice(0)) each.stop();
});

/** The real decoder. Its pieces stay here until `giveBack`, so that nothing depends on time. */
async function decoder(blobs: readonly Blob[], rate: number, startAt = 0) {
  const worker = new Worker(new URL("../../src/audio/pieces.worker.ts", import.meta.url), { type: "module" });
  open.push({ stop: () => worker.terminate() });
  const send = (message: ToDecoder, memory: Transferable[] = []) => worker.postMessage(message, memory);
  const failed: { stem: number; isGone: boolean }[] = [];
  const files = await Promise.all(blobs.map(withInfo));
  const seconds = await new Promise<(number | null)[]>((done) => {
    worker.onmessage = ({ data }: MessageEvent<FromDecoder>) => {
      if (data.kind === "opened") done(data.seconds);
      else failed.push({ stem: data.stem, isGone: data.isGone });
    };
    send({ kind: "open", files, rate, mp3DecoderDelay, startAt });
  });
  const play = (from: number) => {
    const { port1, port2 } = new MessageChannel();
    const got: ToWorklet[] = [];
    port1.onmessage = ({ data }: MessageEvent<ToWorklet>) => got.push(data);
    send({ kind: "play", from, port: port2 }, [port2]);
    const pieces = (stem = 0) => got.flatMap((each) => (each.stem === stem && "piece" in each ? each : []));
    return {
      pieces,
      starts: () => pieces().map((each) => each.from / rate),
      end: (stem = 0) => got.flatMap((each) => (each.stem === stem && "end" in each ? each.end : [])).at(-1),
      giveBack(piece: Piece) {
        port1.postMessage(
          piece,
          piece.piece.map((samples) => samples.buffer),
        );
      },
    };
  };
  return { seconds, play, stop: () => send({ kind: "stop" }), failed };
}
const same = (a: Float32Array[], b: Float32Array[]) => {
  return a.every((samples, i) => samples.every((x, at) => x === b[i]?.[at]));
};

test("every sound of every file is in its place, at both rates", async () => {
  for (const rate of [44100, 48000]) {
    const { seconds, play } = await decoder(await Promise.all(audioFiles.map(({ name }) => load(name))), rate);
    const player = play(0);
    for (const [slot, { name, channels }] of audioFiles.entries()) {
      expect(Math.abs((seconds[slot] ?? 0) - 3), name).toBeLessThan(0.06); // MP3 without a tag has some silence more
      await expect.poll(() => player.pieces(slot).length).toBe(3);
      for (let channel = 0; channel < channels; channel++) {
        const all = new Float32Array(4 * rate);
        for (const { from, piece } of player.pieces(slot)) all.set(piece[channel] ?? [], from);
        for (const late of findPulses(all, rate, pulseTimes(slot, channel), 8)) {
          expect(Math.abs(late ?? Infinity) / rate, name).toBeLessThan(0.0001);
        }
      }
    }
  }
});

test("a later place can be the beginning, and every sound after it is in its place (SPEC-008, F-27)", async () => {
  const rate = 48000;
  const startAt = 1.5;
  const { seconds, play } = await decoder(await Promise.all(audioFiles.map(({ name }) => load(name))), rate, startAt);
  const player = play(0);
  for (const [slot, { name, channels }] of audioFiles.entries()) {
    expect(Math.abs((seconds[slot] ?? 0) - 1.5), name).toBeLessThan(0.06);
    await expect.poll(() => player.pieces(slot).length).toBe(2);
    for (let channel = 0; channel < channels; channel++) {
      const all = new Float32Array(3 * rate);
      for (const { from, piece } of player.pieces(slot)) all.set(piece[channel] ?? [], from);
      const times = pulseTimes(slot, channel).map((time) => time - startAt);
      const later = times.filter((time) => time > 0);
      expect(later.length).toBeGreaterThan(1);
      for (const late of findPulses(all, rate, later, 8)) {
        expect(Math.abs(late ?? Infinity) / rate, name).toBeLessThan(0.0001);
      }
    }
  }
});

test("what comes before a later beginning is not decoded", async () => {
  const count = async ({ packets }: Awaited<ReturnType<typeof openOgg>>) => {
    let packetCount = 0;
    for await (const _ of packets()) packetCount++;
    return packetCount;
  };
  const opus = (await repeatOpus(await load("guitar.opus"), 60)).file;
  const mp3 = (await repeatMp3(await load("bass.mp3"), 60)).file;
  expect((await count(await openOgg(opus, 45))) / (await count(await openOgg(opus)))).toBeLessThan(0.3);
  expect((await count(await openMp3(mp3, 0, 45))) / (await count(await openMp3(mp3, 0)))).toBeLessThan(0.3);
});

test("decodes three seconds ahead, and goes on when a piece was played", async () => {
  const { file } = await repeatOpus(await load("guitar.opus"), 20);
  const { play } = await decoder([file], 48000);
  const player = play(0);
  await expect.poll(player.starts).toEqual([0, 1, 2]);
  const [first] = player.pieces();
  if (first) player.giveBack(first);
  await expect.poll(player.starts).toEqual([0, 1, 2, 3]);
  await new Promise((done) => setTimeout(done, 200)); // Nothing tells that no more comes
  expect(player.starts()).toEqual([0, 1, 2, 3]);
});

test("a paused song continues with the same samples, and an earlier place is decoded again", async () => {
  const { file } = await repeatMp3(await load("bass.mp3"), 20);
  const { play, stop } = await decoder([file], 48000);
  const player = play(0);
  const heard: Float32Array[][] = [];
  for (let i = 0; i < 8; i++) {
    await expect.poll(() => player.pieces().length).toBeGreaterThan(i);
    const next = player.pieces()[i];
    if (!next) throw new Error("no piece");
    heard.push(next.piece.map((samples) => samples.slice()));
    player.giveBack(next);
  }
  stop();
  const compare = async (from: number, first: number) => {
    const again = play(from * 48000);
    await expect.poll(() => again.starts().slice(0, 3)).toEqual([first, first + 1, first + 2]);
    for (const [i, { piece }] of again.pieces().slice(0, 2).entries()) {
      expect(same(piece, heard[first + i] ?? [])).toBe(true);
    }
    stop();
  };
  await compare(6.4, 6); // Still kept
  await compare(1.5, 1); // Long forgotten
});

test("a file with two streams is decoded as a whole beside the others (AC-22)", async () => {
  const files = [withSecondStream(await load("song.ogg")), await load("guitar.opus")];
  const { sound, failures } = await loadSound({ files, rate: 44100, delays, onFailed: () => {} });
  open.push({ stop: () => sound.pieces?.close() });
  expect(failures).toEqual([]);
  expect(sound.whole).toHaveLength(1);
  expect(sound.pieces?.seconds).toEqual([null, expect.closeTo(3, 1)]);
  const [stem] = sound.whole;
  const samples = stem?.buffer.getChannelData(0).slice(Math.max(0, stem.late)) ?? new Float32Array();
  for (const late of findPulses(samples, 44100, pulseTimes(0, 0), 8)) expect(Math.abs(late ?? 99)).toBeLessThan(5);
});

test("damaged files are refused, and the others play", async () => {
  const good = await load("song.ogg");
  const cut = good.slice(0, 200); // Its headers are not complete
  const hole = new Blob([good.slice(0, 9000), good.slice(9300)]); // The pages after it are not where they should be
  const { seconds, play } = await decoder([cut, hole, good], 44100);
  expect(seconds).toEqual([null, null, expect.closeTo(3, 1)]);
  const player = play(0);
  await expect.poll(() => player.end(0)).toBe(0);
  await expect.poll(() => player.pieces(2).length).toBe(3);
  const none = await openPieces({ files: [await withInfo(cut)], rate: 44100, mp3DecoderDelay, onFailed: () => {} });
  expect(none).toBeNull();
});

test("a file that fails in the middle of the song is silent from there, and the page is told", async () => {
  const { file } = await repeatOpus(await load("guitar.opus"), 20);
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Packets of a kind that no decoder accepts, but with the pages still in order
  const from = Math.floor(bytes.length / 2);
  const page = bytes.findIndex((_, i) => i > from && String.fromCharCode(...bytes.subarray(i, i + 4)) === "OggS");
  const segments = bytes[page + 26] ?? 0;
  bytes.fill(0xff, page + 27 + segments, page + 27 + segments + 5000);
  const { play, failed } = await decoder([await load("song.ogg"), new Blob([bytes])], 48000);
  const player = play(0);
  for (let i = 0; !failed.length && i < 20; i++) {
    await expect.poll(() => failed.length > 0 || player.pieces(1).length > i).toBe(true);
    const next = player.pieces(1)[i];
    if (next) player.giveBack(next);
  }
  expect(failed).toEqual([{ stem: 1, isGone: false }]);
  await expect.poll(() => player.end(1)).toBeGreaterThan(3 * 48000);
  expect(player.end(1)).toBeLessThan(15 * 48000);
});

test("a stopped player closes its message port, which would keep its pieces in memory (SPK-018)", async () => {
  const files = [await withInfo(await load("song.ogg"))];
  const pieces = await openPieces({ files, rate: 44100, mp3DecoderDelay, onFailed: () => {} });
  const context = new AudioContext({ sampleRate: 44100 });
  open.push({
    stop() {
      pieces?.close();
      void context.close();
    },
  });
  await preparePieces(context);
  const nodes: AudioWorkletNode[] = [];
  const Original = AudioWorkletNode;
  vi.stubGlobal(
    "AudioWorkletNode",
    class extends Original {
      constructor(to: BaseAudioContext, name: string, options?: AudioWorkletNodeOptions) {
        super(to, name, options);
        nodes.push(this);
      }
    },
  );
  const player = pieces?.play(context.destination, { start: 0, from: 0 }, () => {});
  vi.unstubAllGlobals();
  const [node] = nodes;
  if (!node) throw new Error("no player");
  const close = vi.spyOn(node.port, "close");
  player?.stop();
  expect(close).toHaveBeenCalledOnce();
});

test("sound with more than two channels is left to the browser, which mixes it down", async () => {
  const bytes = new Uint8Array(await (await load("song.ogg")).arrayBuffer());
  bytes[28 + 11] = 6; // The number of channels, in the first packet
  await expect(openOgg(new Blob([bytes]))).rejects.toThrow("more than two channels");
});

test("a file that says stereo at its start and holds mono sound is heard on both sides", async () => {
  const packed = await openMp3(await load("keys.mp3"), mp3DecoderDelay);
  const stereo = { ...packed, config: { ...packed.config, numberOfChannels: 2 } };
  for await (const [left, right] of decodePieces(stereo, 22050)) {
    expect(left?.some((sample) => sample !== 0)).toBe(true);
    expect(right).toEqual(left);
  }
});

test.each(["song.ogg", "guitar.opus"])("%s, cut from a longer file, is left to the browser", async (name) => {
  const cut = await changePages(await load(name), (page) => {
    const position = page.getBigInt64(6, true);
    if (position > 0n) page.setBigInt64(6, position + 480_000n, true);
  });
  await expect(openOgg(cut)).rejects.toThrow("do not begin at zero");
  const { sound } = await loadSound({ files: [cut], rate: 48000, delays, onFailed: () => {} });
  expect(sound.whole).toHaveLength(1);
  expect(sound.seconds).toBeCloseTo(3, 1);
});

test("an Opus file with a volume correction is left to the browser", async () => {
  const quieter = await changePages(await load("guitar.opus"), (page, index) => {
    if (index === 0) page.setInt16(28 + 16, -12 * 256, true);
  });
  await expect(openOgg(quieter)).rejects.toThrow("volume correction");
});

test("the header of other MP3 encoders is not taken for sound", async () => {
  const plain = await repeatMp3(await load("bass.mp3"), 1);
  const [before, after] = await Promise.all([plain.file, await withVbri(plain.file)].map((file) => openMp3(file, 0)));
  expect(after?.samples).toBe(before?.samples);
});

test("a stopped player gives all pieces back at once, so that no memory waits for the browser (N-6)", async () => {
  const context = new OfflineAudioContext(2, 44100, 44100); // Needs no sound output, and its worklet answers while it waits
  await preparePieces(context);
  const waiting = context.suspend(0.5);
  const rendered = context.startRendering();
  await waiting;
  const processorOptions: WorkletOptions = { stems: 2, start: 1e9, from: 0 }; // Never begins, so nothing is played
  const node = new AudioWorkletNode(context, "pieces", { numberOfInputs: 0, processorOptions });
  const { port1, port2 } = new MessageChannel();
  const got: FromWorklet[] = [];
  port1.onmessage = ({ data }: MessageEvent<FromWorklet>) => got.push(data);
  node.port.postMessage({ decoder: port2 } satisfies FromPage, [port2]);
  for (const [second, stem] of [0, 0, 1].entries()) {
    port1.postMessage({ stem, from: second * 44100, piece: [new Float32Array(44100)] } satisfies ToWorklet);
  }
  await new Promise((done) => setTimeout(done, 200)); // Nothing tells when the pieces have arrived
  node.port.postMessage("stop" satisfies FromPage);
  await expect.poll(() => got).toHaveLength(2);
  expect(got.map((each) => ("unused" in each ? each.unused.length : null))).toEqual([2, 1]);
  void context.resume();
  await rendered;
});
