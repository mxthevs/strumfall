// Plays a part of a song again and again, for the song list (SPEC-008, F-27). Nobody plays along, so it needs no song clock
// and says nothing about problems: it is silent then.
import { createDecoderDelays } from "./decoder-delays";
import { closeOutput, type Output, openOutput } from "./output";
import { preparePieces } from "./pieces";
import { loadSound, type Sound } from "./sound";
import { scheduleStems } from "./whole-stems";

const VOLUME = 0.5; // Of the volume of the files, until there is a setting (F-28)
const FADE = 1.25; // Seconds
const STOP_FADE = 0.15; // Seconds. The player has moved on, but a sudden end would click
const LEAD = 0.1; // Seconds, so that the first pieces reach the player in time
const PAUSE = 1; // Seconds before it repeats, in which its first pieces are decoded again

export type Clip = {
  /** They play together. */
  files: readonly Blob[];
  /** In seconds. */
  from: number;
  /** In seconds. Null for the end of the files. */
  to: number | null;
};

/** Lets the clip play once. Gives when it is over, in seconds of the output, and a way to end it earlier. */
function playOnce(context: AudioContext, sound: Sound, seconds: number, lead: number) {
  const startFrame = Math.ceil((context.currentTime + lead) * context.sampleRate);
  const start = startFrame / context.sampleRate;
  const end = start + seconds;
  const fade = Math.min(FADE, seconds / 2);
  const mute = new GainNode(context);
  mute.connect(context.destination);
  const gain = new GainNode(context, { gain: 0 });
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(VOLUME, start + fade);
  gain.gain.setValueAtTime(VOLUME, end - fade);
  gain.gain.linearRampToValueAtTime(0, end);
  gain.connect(mute);
  scheduleStems(sound.whole, gain, startFrame, 0);
  const pieces = sound.pieces?.play(gain, { start: startFrame, from: 0 }, () => {});
  return {
    end,
    fadeOut: () => mute.gain.setTargetAtTime(0, context.currentTime, STOP_FADE / 4),
    stop() {
      pieces?.stop();
      mute.disconnect();
    },
  };
}

const wait = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000));

export function createPreviewSound() {
  const getDelays = createDecoderDelays();
  let output: Output | null = null;
  let isUnlocked = false;
  let current: symbol | null = null; // What should be heard now
  let onUnlocked = () => {}; // Lets the clip begin that was asked for before

  async function load({ files, from }: Clip, context: AudioContext) {
    const [delays] = await Promise.all([getDelays(), preparePieces(context)]);
    if (!delays) return null;
    const { sound } = await loadSound({ files, rate: context.sampleRate, delays, startAt: from, onFailed() {} });
    return sound;
  }

  /** Until something else should be heard. */
  async function repeat(context: AudioContext, sound: Sound, seconds: number, isCurrent: () => boolean) {
    for (let lead = LEAD; isCurrent(); lead = PAUSE) {
      const turn = playOnce(context, sound, seconds, lead);
      while (isCurrent() && context.currentTime < turn.end) await wait(0.05);
      if (!isCurrent()) {
        turn.fadeOut();
        await wait(STOP_FADE);
      }
      turn.stop();
    }
  }

  async function run(getClip: () => Promise<Clip | null>, context: AudioContext, isCurrent: () => boolean) {
    const clip = await getClip();
    const sound = clip && isCurrent() ? await load(clip, context) : null;
    if (!clip || !sound) return;
    const seconds = Math.min(sound.seconds, (clip.to ?? Infinity) - clip.from);
    try {
      if (!isCurrent() || seconds <= 0) return;
      await context.resume();
      await repeat(context, sound, seconds, isCurrent);
    } finally {
      sound.pieces?.close();
    }
  }

  /** An output that nobody hears costs the computer some work. */
  const rest = () => {
    if (!current && isUnlocked) void output?.context.suspend().catch(() => {});
  };

  return {
    /** Must run in clicks and key presses, because browsers start sound only there. Then it can play at any time. */
    unlock() {
      if (isUnlocked) return;
      try {
        output ??= openOutput();
      } catch {
        return; // There is no sound device. Another press tries again
      }
      const { context } = output;
      const unlocked = () => {
        if (isUnlocked) return; // Several presses waited for the same output
        isUnlocked = true;
        onUnlocked();
        rest();
      };
      context.resume().then(unlocked, () => {});
    },
    /** Replaces what plays now. */
    play(getClip: () => Promise<Clip | null>) {
      const mine = Symbol();
      current = mine;
      const isCurrent = () => current === mine;
      const over = () => {
        if (isCurrent()) current = null;
        rest();
      };
      const begin = () => {
        if (output && isCurrent()) run(getClip, output.context, isCurrent).then(over, over);
      };
      if (isUnlocked) begin();
      else onUnlocked = begin;
    },
    stop() {
      current = null;
    },
    /** Nothing of it stays behind. */
    close() {
      current = null;
      if (output) closeOutput(output.context);
      output = null;
      isUnlocked = false;
    },
  };
}
export type PreviewSound = ReturnType<typeof createPreviewSound>;
