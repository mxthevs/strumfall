// One short song of the calibration (SPEC-001, F-26): clicks without a picture, or notes without a sound.
import { createOutputDelay } from "../../../src/audio/output-delay";
import { startPlayback } from "../../../src/audio/playback";
import type { Note } from "../../../src/chart/chart";
import { countdown, type Pause, type PauseCause } from "./player";

export type Kind = "sound" | "picture";
/** Beats before the first one that counts. */
export const leadBeats = 4;
const firstBeat = 0.5; // Seconds
const tail = 0.7; // For the last strum

function makeClicks(rate: number, beats: readonly number[], seconds: number) {
  const buffer = new AudioBuffer({ sampleRate: rate, length: Math.ceil(seconds * rate) });
  const samples = buffer.getChannelData(0);
  for (const [i, beat] of beats.entries()) {
    const start = Math.round(beat * rate);
    const pitch = i < leadBeats ? 660 : 990;
    for (let j = 0; j < 0.05 * rate; j++) {
      samples[start + j] = 0.5 * Math.exp(-j / (0.008 * rate)) * Math.sin((2 * Math.PI * pitch * j) / rate);
    }
  }
  return buffer;
}

type Options = {
  context: AudioContext;
  kind: Kind;
  beats: number;
  beatSeconds: number;
  /** In every frame of a song with pictures. */
  onFrame: (seconds: number, notes: readonly Note[]) => void;
  onPause: (pause: Pause) => void;
  /** All times are in milliseconds of the song. */
  onEnd: (strums: readonly number[], beats: readonly number[]) => void;
};

export function playCalibrationSong({ context, kind, beats, beatSeconds, onFrame, onPause, onEnd }: Options) {
  const times = Array.from({ length: leadBeats + beats }, (_, i) => firstBeat + i * beatSeconds);
  const seconds = firstBeat + (leadBeats + beats - 1) * beatSeconds + tail;
  const buffer = makeClicks(context.sampleRate, kind === "sound" ? times : [], seconds);
  const notes = times.map((time): Note => {
    const place = { tick: 0, seconds: time };
    return { ...place, type: "strum", frets: [{ fret: 0, end: place }] };
  });
  const strums: number[] = [];
  const smoothDelay = createOutputDelay();
  let outputDelay: number | null = null;
  let toSong: number | null = null; // Milliseconds from the clock of the page to the song
  const playback = startPlayback({
    context,
    sound: { whole: [{ buffer, late: 0 }], pieces: null, seconds: buffer.duration },
    from: 0,
    silence: countdown,
    onInterrupted: ({ code, ...where }) => onPause({ cause: code, ...where }),
    onGaps() {}, // Its sound is in memory as a whole
    to: context.destination,
  });
  const frame = () => {
    const now = performance.now();
    const time = playback.update(now);
    if (time === null) return; // It paused or was stopped
    if (time >= seconds) {
      playback.stop();
      onEnd(
        strums,
        times.slice(leadBeats).map((beat) => beat * 1000),
      );
      return;
    }
    toSong = time * 1000 - now;
    outputDelay = smoothDelay(now, (context.outputLatency || 0) * 1000);
    if (kind === "picture") onFrame(time, notes);
    requestAnimationFrame(frame);
  };
  frame();
  return {
    /** With the time of the press on the clock of the page. */
    strum(time: number) {
      if (toSong !== null) strums.push(time + toSong);
    },
    pause(cause: PauseCause) {
      const at = playback.pause();
      if (at !== null) onPause({ cause, at, jumpMs: null });
    },
    /** Milliseconds, as the browser reported it. */
    get outputDelay() {
      return outputDelay;
    },
    stop: playback.stop,
  };
}
export type CalibrationSong = ReturnType<typeof playCalibrationSong>;
