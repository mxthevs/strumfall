// One short song of the calibration (SPEC-010, F-19 to F-21): clicks without a picture, or notes without a sound.
import { startPlayback } from "../audio/playback";
import type { Note } from "../chart/chart";
import { SILENCE } from "../gameplay/resuming";
import { type HighwayMoment, toHighwaySong } from "../rendering/highway/highway-state";
import type { PauseCause } from "./song-session";

/** What the player follows. */
export type CalibrationTest = "sound" | "picture";
export type CalibrationTempo = {
  /** Those that count. */
  beats: number;
  /** Seconds from one to the next. */
  beatSeconds: number;
};
/** Beats before the first one that counts. */
export const LEAD_BEATS = 4;

const FIRST_BEAT = 0.5; // Seconds
const TAIL = 0.7; // For the last strum
const LEAD_PITCH = 660;
const PITCH = 990;
const CLICK_SECONDS = 0.05;
const CLICK_FADE = 0.008;

function makeClicks(rate: number, beats: readonly number[], seconds: number) {
  const buffer = new AudioBuffer({ sampleRate: rate, length: Math.ceil(seconds * rate) });
  const samples = buffer.getChannelData(0);
  for (const [i, beat] of beats.entries()) {
    const start = Math.round(beat * rate);
    const pitch = i < LEAD_BEATS ? LEAD_PITCH : PITCH;
    for (let j = 0; j < CLICK_SECONDS * rate; j++) {
      samples[start + j] = 0.5 * Math.exp(-j / (CLICK_FADE * rate)) * Math.sin((2 * Math.PI * pitch * j) / rate);
    }
  }
  return buffer;
}

/** A strum of yellow, in the middle, on every beat. The first ones are gray, because they do not count. */
function makePicture(times: readonly number[]) {
  const notes = times.map((time): Note => {
    const place = { tick: 0, seconds: time };
    return { ...place, type: "strum", frets: [{ fret: 3, end: place }] };
  });
  const beats = times.map((time, i) => ({ seconds: time, isBar: i % 4 === 0 }));
  const song = toHighwaySong({ notes, stars: notes.map(() => false), beats, isCalm: true });
  const still = {
    verdicts: Array<"missed">(LEAD_BEATS).fill("missed"),
    shownAt: Array<number>(LEAD_BEATS).fill(Number.NEGATIVE_INFINITY),
    drops: new Map(),
    held: [false, false, false, false, false],
    continued: null,
  };
  return (seconds: number): HighwayMoment => ({ song, seconds, ...still });
}

type Options = CalibrationTempo & {
  /** A running output. It is closed afterwards. */
  context: AudioContext;
  test: CalibrationTest;
  /** In every frame of the test with pictures. */
  draw: (moment: HighwayMoment, frame: number | null) => void;
  /** It has ended early. */
  onStopped: (cause: PauseCause) => void;
  /** All times are in milliseconds of the song. */
  onEnd: (strums: readonly number[], beats: readonly number[]) => void;
};

export function playCalibrationSong({ context, test, beats, beatSeconds, draw, onStopped, onEnd }: Options) {
  const times = Array.from({ length: LEAD_BEATS + beats }, (_, i) => FIRST_BEAT + i * beatSeconds);
  const seconds = FIRST_BEAT + (LEAD_BEATS + beats - 1) * beatSeconds + TAIL;
  const buffer = makeClicks(context.sampleRate, test === "sound" ? times : [], seconds);
  const momentAt = makePicture(times);
  const strums: number[] = [];
  let toSong: number | null = null; // Milliseconds from the clock of the page to what is heard
  const playback = startPlayback({
    context,
    sound: { whole: [{ buffer, late: 0 }], pieces: null, seconds: buffer.duration },
    from: 0,
    silence: SILENCE,
    onInterrupted: ({ code }) => onStopped(code),
    onGaps() {}, // Its sound is in memory as a whole
    to: context.destination,
  });
  const frame = (stamp: number | null) => {
    const now = performance.now();
    const time = playback.update(now);
    if (time === null) return; // It was stopped
    if (time >= seconds) {
      playback.stop();
      onEnd(
        strums,
        times.slice(LEAD_BEATS).map((beat) => beat * 1000),
      );
      return;
    }
    toSong = time * 1000 - now;
    if (test === "picture") draw(momentAt(time), stamp);
    requestAnimationFrame(frame);
  };
  frame(null);
  return {
    /** With the time of the press on the clock of the page. */
    strum(time: number) {
      if (toSong !== null) strums.push(time + toSong);
    },
    stop: playback.stop,
  };
}
export type CalibrationSong = ReturnType<typeof playCalibrationSong>;
