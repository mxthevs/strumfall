// What is heard in the menus: a part of a song again and again (SPEC-008, F-27), or a whole song once (F-38). Nobody plays
// along, so it needs no song clock, and says nothing about problems: it is silent then.
import { createDecoderDelays } from "./decoder-delays";
import { closeOutput, type Output, openOutput } from "./output";
import { preparePieces } from "./pieces";
import { loadSound, type Sound } from "./sound";
import { scheduleStems } from "./whole-stems";

// Of the volume of the files, until there is a setting (F-28)
const PREVIEW_VOLUME = 0.5;
const MUSIC_VOLUME = 0.25;
const FADE = 1.25; // Seconds
const STOP_FADE = 0.15; // Seconds. The player has moved on, but a sudden end would click
const LEAD = 0.1; // Seconds, so that the first pieces reach the player in time
const PAUSE = 1; // Seconds before it repeats, in which its first pieces are decoded again

type Clip = {
  /** They play together. */
  files: readonly Blob[];
  /** In seconds. */
  from: number;
  /** In seconds. Null for the end of the files. */
  to: number | null;
};

export type GetClip = () => Promise<Clip | null>;

/** Two ways to be heard. */
type Manner = {
  volume: number;
  isRepeated: boolean;
  /** The browser allows sound, and the files are being opened. */
  onBegin: () => void;
  /** Nothing else has replaced it, and it was not stopped. Whether it was heard, or could not be played. */
  onOver: (wasHeard: boolean) => void;
};
const nothing = () => {};
const PREVIEW: Manner = { volume: PREVIEW_VOLUME, isRepeated: true, onBegin: nothing, onOver: nothing };

type Turn = { sound: Sound; seconds: number; volume: number };

/** Lets the clip play. Gives when it is over, in seconds of the output, and a way to end it earlier. */
function startTurn(context: AudioContext, { sound, seconds, volume }: Turn, lead: number) {
  const startFrame = Math.ceil((context.currentTime + lead) * context.sampleRate);
  const start = startFrame / context.sampleRate;
  const end = start + seconds;
  const fade = Math.min(FADE, seconds / 2);
  const mute = new GainNode(context);
  mute.connect(context.destination);
  const gain = new GainNode(context, { gain: 0 });
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + fade);
  gain.gain.setValueAtTime(volume, end - fade);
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

export function createMenuSound() {
  const getDelays = createDecoderDelays();
  let output: Output | null = null;
  let isUnlocked = false;
  let isPaused = false;
  let current: symbol | null = null; // What should be heard now
  let onUnlocked = () => {}; // Lets the clip begin that was asked for before

  async function load({ files, from }: Clip, context: AudioContext) {
    const [delays] = await Promise.all([getDelays(), preparePieces(context)]);
    if (!delays) return null;
    const { sound } = await loadSound({ files, rate: context.sampleRate, delays, startAt: from, onFailed() {} });
    return sound;
  }

  /** Until it is over, or something else should be heard. */
  async function playTurns(context: AudioContext, what: Turn, isRepeated: boolean, isCurrent: () => boolean) {
    for (let lead = LEAD; isCurrent(); lead = PAUSE) {
      const turn = startTurn(context, what, lead);
      while (isCurrent() && context.currentTime < turn.end) await wait(0.05);
      if (!isCurrent()) {
        turn.fadeOut();
        await wait(STOP_FADE);
      }
      turn.stop();
      if (!isRepeated) return;
    }
  }

  /** Resolves to whether there was something to hear. */
  async function run(getClip: GetClip, manner: Manner, context: AudioContext, isCurrent: () => boolean) {
    const clip = await getClip();
    const sound = clip && isCurrent() ? await load(clip, context) : null;
    if (!clip || !sound) return false;
    const seconds = Math.min(sound.seconds, (clip.to ?? Infinity) - clip.from);
    try {
      if (!isCurrent() || seconds <= 0) return false;
      if (!isPaused) await context.resume();
      await playTurns(context, { sound, seconds, volume: manner.volume }, manner.isRepeated, isCurrent);
      return true;
    } finally {
      sound.pieces?.close();
    }
  }

  /** An output that nobody hears costs the computer some work. */
  const rest = () => {
    if (!current && isUnlocked) void output?.context.suspend().catch(() => {});
  };

  /** What plays now makes way. Gives a way to end it, which does nothing once something else has replaced it. */
  function replace(getClip: GetClip, manner: Manner) {
    const mine = Symbol();
    current = mine;
    isPaused = false;
    const isCurrent = () => current === mine;
    const finish = (wasHeard: boolean) => {
      if (isCurrent()) {
        current = null;
        manner.onOver(wasHeard);
      }
      rest();
    };
    const begin = () => {
      if (!output || !isCurrent()) return;
      manner.onBegin();
      run(getClip, manner, output.context, isCurrent).then(finish, () => finish(false));
    };
    if (isUnlocked) begin();
    else onUnlocked = begin;
    return () => {
      if (isCurrent()) current = null;
    };
  }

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
    /** Plays a part of a song until something else should be heard. */
    preview: (getClip: GetClip) => replace(getClip, PREVIEW),
    /** Plays a whole song quietly, and says when it is over. */
    playOnce(getClip: GetClip, callbacks: Pick<Manner, "onBegin" | "onOver">) {
      return replace(getClip, { volume: MUSIC_VOLUME, isRepeated: false, ...callbacks });
    },
    /** For what plays now, or will when its files are open. The next clip begins without a pause. */
    setPaused(next: boolean) {
      if (!current) return;
      isPaused = next;
      if (output && isUnlocked) void (next ? output.context.suspend() : output.context.resume()).catch(() => {});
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
export type MenuSound = ReturnType<typeof createMenuSound>;
