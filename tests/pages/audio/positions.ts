import { measureDecoderDelays } from "../../../src/audio/decoder-delays";
import type { FromDecoder, ToDecoder } from "../../../src/audio/piece-messages";
import { findPulses } from "../../../src/audio/pulses";
import { withSecondStream } from "../../audio/long-files";
import { makePulses } from "../../audio/make-pulses";
import { makeWav } from "../../audio/wav";
import { audioFiles, pulseTimes, seconds } from "../../fixtures/audio/files";
import type { Result } from "../check-page";
import { devices, load, openSong, play, until } from "./song";

const PAUSED_AT = 1.3; // Seconds. Between two sounds of every file, and in the second piece
const MOST_PARTS = 10;
const LIMIT_MS = 1;
const WAV = { name: "a WAV file", channels: 2 };
const FILES = [...audioFiles, WAV];

/** "mixed": all but two files in pieces. One of them can only be decoded as a whole, and so can every WAV file. */
type How = "in pieces" | "mixed" | "as whole files";
type Case = { how: How; rate: number; wholeFiles: number };

/** Lets the decoder refuse every file, so that the browser decodes them as a whole. */
function refusePieces() {
  const Original = Worker;
  globalThis.Worker = class extends EventTarget {
    onmessage: ((event: MessageEvent<FromDecoder>) => void) | null = null;
    postMessage(message: ToDecoder) {
      if (message.kind !== "open") return;
      this.onmessage?.(
        new MessageEvent("message", { data: { kind: "opened", seconds: message.files.map(() => null) } }),
      );
    }
    terminate() {}
  } as unknown as typeof Worker;
  return () => {
    globalThis.Worker = Original;
  };
}

function makeWavFile() {
  const rate = 44100;
  const slot = audioFiles.length;
  return makeWav(
    rate,
    [0, 1].map((channel) => makePulses(rate, seconds, pulseTimes(slot, channel))),
  );
}

async function loadFiles(how: How) {
  const files = await Promise.all(audioFiles.map(({ name }) => load(name)));
  return FILES.map((file, slot) => {
    const plain = files[slot] ?? makeWavFile();
    return how === "mixed" && file.name === "crowd.ogg" ? withSecondStream(plain) : plain;
  });
}

/** Everything that was heard of the song, put together from its parts. */
function createTape(rate: number) {
  const heard = [0, 1].map(() => new Float32Array(seconds * rate));
  const isKept = new Uint8Array(seconds * rate);
  return {
    heard,
    /** The first and the last place that no block reached, and how many samples that are in all. */
    describeHoles() {
      const holes = isKept.reduce((sum, kept) => sum + (kept ? 0 : 1), 0);
      const at = (sample: number) => (sample / rate).toFixed(3);
      return `Not recorded: ${holes} samples from ${at(isKept.indexOf(0))} to ${at(isKept.lastIndexOf(0))} s`;
    },
    keep(from: number, place: number, channels: Float32Array[]) {
      if (place < from * rate || place + 128 > seconds * rate) return;
      isKept.fill(1, place, place + 128);
      for (const [channel, samples] of heard.entries()) samples.set(channels[channel] ?? channels[0] ?? [], place);
    },
  };
}

/** Every sound of every file is where it belongs, also when the song pauses and continues (AC-1). */
async function checkCase({ how, rate, wholeFiles }: Case): Promise<Result> {
  const files = await loadFiles(how);
  const allow = how === "as whole files" ? refusePieces() : () => {};
  const { song, silent } = openSong(files);
  const { heard, keep, describeHoles } = createTape(rate);
  let jumps = 0;
  let whole = 0;
  /** Plays up to this place, and gives the place where the song goes on. */
  const playPart = async (paused: number, end: number) => {
    // As the game does: a second is played again, and its pieces must be there within half a second
    const from = Math.max(0, paused - 1);
    const playing = await play(song, { from, onBlock: (place, channels) => keep(from, place, channels) });
    whole = playing.ready.wholeFiles;
    await until(playing, end);
    const interruption = playing.interruption();
    if (interruption) jumps++;
    const at = playing.playback.pause() ?? interruption?.at ?? 0;
    return Math.max(paused, at);
  };
  try {
    const at = await playPart(0, PAUSED_AT);
    // On a busy computer, the clock of the output can really jump, and the song pauses by itself. Its sounds must still
    // be in their places when it goes on. The other checks judge the pauses
    let place = at;
    for (let part = 0; place < seconds && part < MOST_PARTS; part++) place = await playPart(place, seconds + 0.3);
    const { late, missing } = song.gaps;
    const results = FILES.map(({ name, channels }, slot) => {
      const errors = heard.flatMap((samples, channel) => {
        const times = pulseTimes(slot, channels === 1 ? 0 : channel);
        return findPulses(samples, rate, times, 8).map((off) => Math.abs((off ?? Infinity) / rate) * 1000);
      });
      const lost = pulseTimes(slot, 0).filter((_, i) => errors[i] === Infinity);
      return { name, worst: Math.max(...errors), count: errors.length, lost };
    });
    const isRight = !late && !missing && !silent.length && whole === wholeFiles;
    return {
      passed: isRight && results.every(({ worst }) => worst <= LIMIT_MS),
      lines: [
        `Positions at ${rate} Hz, ${how}: ${whole} decoded as a whole, ${silent.length} silent`,
        `  Paused at ${at.toFixed(3)} s and continued. Pauses because of the output: ${jumps}`,
        `  Late pieces: ${late}, missing samples: ${missing}. ${describeHoles()}`,
        ...results.map(({ name, worst, count, lost }) => {
          const where = lost.length ? `, not found at ${lost.map((time) => time.toFixed(2)).join(", ")} s` : "";
          return `  ${name}: worst ${worst.toFixed(3)} ms of ${count} sounds${where}`;
        }),
      ],
    };
  } finally {
    song.close();
    allow();
  }
}

/** One after the other, because each is on a device of its own. */
export async function checkPositions() {
  const cases: Case[] = [
    { how: "mixed", rate: 44100, wholeFiles: 2 },
    { how: "in pieces", rate: 48000, wholeFiles: 1 },
    { how: "as whole files", rate: 44100, wholeFiles: FILES.length },
  ];
  for (const { rate } of cases) {
    devices.device.rate = rate;
    devices.prepare(2);
  }
  const delays = await measureDecoderDelays();
  const measured = `Delays of the decoders: MP3 ${delays.untaggedMp3} and ${delays.mp3InPieces} in pieces, Vorbis ${delays.vorbis} samples`;
  const results: Result[] = [{ passed: true, lines: [measured] }];
  for (const each of cases) {
    devices.device.rate = each.rate; // For another output, if the song pauses by itself
    results.push(await checkCase(each));
  }
  devices.device.rate = null;
  return results;
}
