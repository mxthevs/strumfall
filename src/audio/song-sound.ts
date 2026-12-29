// The sound of songs, as the rest of the game sees it (SPEC-003).
import type { AudioCode, StartFailure } from "./audio-codes";
import { type DecoderDelays, measureDecoderDelays } from "./decoder-delays";
import { catchUp, closeOutput, openOutput } from "./output";
import type { Gaps } from "./piece-messages";
import { preparePieces } from "./pieces";
import { type Playback, type PlayOptions, startPlayback } from "./playback";
import { loadSound, type Sound } from "./sound";
import type { StemFailure } from "./stem-failure";

const VOLUME_SETTLES = 0.02; // Seconds. A sudden change of the volume would click

type SongOptions = {
  /** The audio files of the song. */
  files: readonly Blob[];
  /** 1 leaves the files as loud as they are. */
  volume: number;
  /** The file at this position of the list is silent, at least from here on. */
  onSilentFile: (index: number, code: Extract<AudioCode, "file-gone" | "file-silent">) => void;
  /** The song is over, and not all of it was heard. */
  onGaps: (gaps: Gaps) => void;
};

export type ReadySong = {
  /** The length of the longest file. */
  seconds: number;
  /** Of the sound device. */
  rate: number;
  /** How many files could not be decoded in pieces, and are in memory as a whole. */
  wholeFiles: number;
  /** Null if the song was stopped in the meantime. */
  play: (options: PlayOptions) => Promise<Playback | StartFailure | null>;
};

/** Measured once for the page, and again only if it failed. */
function createDelays() {
  let measuring: Promise<DecoderDelays | null> | null = null;
  return () => {
    measuring ??= measureDecoderDelays().catch(() => {
      measuring = null;
      return null;
    });
    return measuring;
  };
}

/** Measures the decoders at once, so that the first song does not wait for it. */
export function createSongSounds() {
  const getDelays = createDelays();
  void getDelays();
  return { open: (options: SongOptions) => openSong(options, getDelays) };
}

async function canPlayPieces(context: AudioContext) {
  try {
    await preparePieces(context);
    return true;
  } catch {
    return false;
  }
}

function openSong(options: SongOptions, getDelays: () => Promise<DecoderDelays | null>) {
  const { files, onSilentFile, onGaps } = options;
  const silent = new Set<number>();
  let gaps: Gaps = { late: 0, missing: 0 }; // Of the whole song, also over pauses
  let { volume } = options;
  let gain: GainNode | null = null;
  let prepared: { rate: number; sound: Promise<Sound | StartFailure> } | null = null;
  let output: AudioContext | null = null;
  let playback: Playback | null = null;
  let run = 0; // Counts up with every start and stop, so that what was still loading for an earlier one is dropped

  function onFailed({ file, isGone }: StemFailure) {
    if (!prepared || silent.has(file)) return; // Over, or known from before the sound was prepared again
    silent.add(file);
    onSilentFile(file, isGone ? "file-gone" : "file-silent");
  }

  async function load(rate: number): Promise<Sound | StartFailure> {
    const delays = await getDelays();
    if (!delays) return "could-not-measure-decoders";
    const { sound, failures } = await loadSound({ files, rate, delays, onFailed });
    const isSomeGone = failures.some(({ isGone }) => isGone);
    if (isSomeGone || (!sound.pieces && !sound.whole.length)) {
      sound.pieces?.close();
      return isSomeGone ? "file-gone" : "no-file-playable";
    }
    failures.forEach(onFailed);
    return sound;
  }
  /** Gives the memory of the sound back. The next start loads it again. */
  function release() {
    void prepared?.sound.then((sound) => typeof sound === "object" && sound.pieces?.close());
    prepared = null;
  }
  /** Another sound device can have another rate, also in the middle of a song (SPEC-003, F-9). */
  function prepare(rate: number) {
    if (prepared?.rate !== rate) {
      release();
      prepared = { rate, sound: load(rate) };
    }
    return prepared.sound;
  }

  function stop() {
    run++;
    playback?.stop();
    playback = null;
    gain = null;
    if (output) closeOutput(output);
    output = null;
  }

  async function play(mine: number, context: AudioContext, sound: Sound, how: PlayOptions) {
    await catchUp(context);
    if (mine !== run) return null;
    if (context.state !== "running") {
      stop();
      return "output-did-not-start";
    }
    gain = new GainNode(context, { gain: volume });
    gain.connect(context.destination);
    const before = gaps;
    playback = startPlayback({
      ...how,
      context,
      sound,
      to: gain,
      onGaps({ late, missing }) {
        gaps = { late: before.late + late, missing: before.missing + missing };
      },
    });
    return playback;
  }

  return {
    /** Must run first in the click or key press, or Safari stays silent. Null if the song was stopped in the meantime. */
    async start(): Promise<ReadySong | StartFailure | null> {
      stop();
      const mine = run;
      let started: Promise<boolean>;
      let context: AudioContext;
      try {
        ({ context, started } = openOutput());
      } catch {
        return "output-did-not-start";
      }
      output = context;
      const preparing = prepare(context.sampleRate);
      const isRunning = await started;
      let sound = isRunning ? await preparing : "output-did-not-start";
      if (typeof sound === "object" && sound.pieces && !(await canPlayPieces(context))) sound = "could-not-load-player";
      if (mine !== run) return null;
      if (typeof sound === "string") {
        stop();
        if (isRunning) release(); // Trying again loads again
        return sound;
      }
      const { seconds, whole } = sound;
      const ready = sound;
      return {
        seconds,
        rate: context.sampleRate,
        wholeFiles: whole.length,
        play: (how) => play(mine, context, ready, how),
      };
    },
    setVolume(next: number) {
      volume = next;
      gain?.gain.setTargetAtTime(volume, gain.context.currentTime, VOLUME_SETTLES);
    },
    get gaps() {
      return gaps;
    },
    /** Stops playing or loading. What is loaded stays ready. */
    stop,
    /** The song is over. Nothing of it stays behind. */
    close() {
      stop();
      release();
      if (gaps.late || gaps.missing) onGaps(gaps);
      gaps = { late: 0, missing: 0 };
    },
  };
}
export type SongSound = ReturnType<typeof openSong>;
