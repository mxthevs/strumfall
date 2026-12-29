// Plays a song with the code of the game, and keeps everything that the checks need to know about it.
import type { StartFailure } from "../../../src/audio/audio-codes";
import type { Interruption } from "../../../src/audio/playback";
import { createSongSounds, type SongSound } from "../../../src/audio/song-sound";
import { createClockError } from "../../audio/clock-error";
import { type Block, replaceOutputs, type TestOutput } from "../../audio/test-output";

export type Result = { passed: boolean; lines: string[] };

export const devices = replaceOutputs(0.05);
export const sounds = createSongSounds();

const addresses = import.meta.glob<string>("../../fixtures/audio/*.{ogg,opus,mp3}", {
  query: "?url",
  import: "default",
  eager: true,
});
export const load = async (name: string) => {
  return (await fetch(addresses[`../../fixtures/audio/${name}`] ?? "")).blob();
};
export const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function openSong(files: readonly Blob[]) {
  const silent: number[] = [];
  const song = sounds.open({ files, volume: 1, onSilentFile: (file) => silent.push(file), onGaps() {} });
  return { song, silent };
}

type PlayOptions = {
  from?: number;
  silence?: number;
  /** Each block, with its place in the song, in samples. */
  onBlock?: (place: number, channels: Block["channels"]) => void;
  /** Before it plays, for instance to disturb its output. */
  onOutput?: (output: TestOutput) => void;
  onFrame?: (time: number) => void;
};

/** Plays, and draws nothing. */
export async function play(song: SongSound, options: PlayOptions = {}) {
  const { from = 0, silence = 0.5, onBlock = () => {}, onOutput = () => {}, onFrame = () => {} } = options;
  const starting = song.start();
  const output = devices.current; // It was made at once, also if several songs start together
  const ready = await starting;
  const fail = (why: StartFailure | null) => new Error(`The song did not start: ${why}`);
  if (!ready || typeof ready === "string") throw fail(ready);
  if (!output) throw new Error("There is no output");
  await output.isListening;
  onOutput(output);
  const error = createClockError();
  let interruption: (Interruption & { now: number }) | null = null;
  const playback = await ready.play({
    from,
    silence,
    onReading: error.add,
    onInterrupted(happened) {
      interruption = { ...happened, now: performance.now() };
    },
  });
  if (!playback || typeof playback === "string") throw fail(playback);
  output.onBlock = ({ at, channels }) => onBlock(at - playback.beginFrame, channels);
  const frame = () => {
    const time = playback.update(performance.now());
    if (time === null) return;
    onFrame(time);
    requestAnimationFrame(frame);
  };
  frame();
  return {
    ready,
    playback,
    output,
    error,
    interruption: () => interruption as (Interruption & { now: number }) | null,
  };
}
export type Playing = Awaited<ReturnType<typeof play>>;

/** Lets a stopped output look like a device that says nothing. It must be called before the song plays. */
export function hideStops(context: AudioContext) {
  context.addEventListener("statechange", (event) => {
    if (context.state !== "closed") event.stopImmediatePropagation();
  });
}

/** Waits until this place is heard, or the song pauses by itself. */
export async function until({ playback, interruption }: Playing, seconds: number) {
  while (!interruption() && (playback.update(performance.now()) ?? Infinity) < seconds) await wait(5);
}

export const describeInterruption = ({ code, at, jumpMs }: Interruption) => {
  return `paused at ${at.toFixed(1)} s, because of ${code}${jumpMs === null ? "" : ` by ${jumpMs.toFixed(1)} ms`}`;
};
