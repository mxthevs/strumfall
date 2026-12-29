import type { ClockError } from "./clock-error";
import { closeOutput } from "./output";
import type { OutputDelay } from "./output-delay";
import type { Faults } from "./piece-messages";
import { createSongClock } from "./song-clock";
import type { Sound } from "./sound";
import { scheduleStems } from "./stems";

export type PauseCause =
  | "the player"
  | "the page was hidden"
  | "the audio clock jumped"
  | "the sound output stopped"
  | "the sound devices changed"
  | "the guitar was disconnected"
  | "the browser took the picture away";
export type Pause = {
  cause: PauseCause;
  /** Where the song continues, in seconds. */
  at: number;
  jumpMs: number | null;
};
/** Seconds of silence before the song starts, an assumption (F-16). */
export const countdown = 3;

type Options = {
  /** A running output. It belongs to this playback, which closes it. */
  context: AudioContext;
  /** The output must be prepared if any of it is in pieces. */
  sound: Sound;
  /** Where the song begins, in seconds. */
  from: number;
  /** Seconds of silence before that. */
  lead?: number;
  error: ClockError;
  delay: OutputDelay;
  /** Counts up what was wrong with the pieces (N-4). */
  faults: Faults;
  onPause: (pause: Pause) => void;
  /** Where the sound of the song goes: its volume, or a test that listens. */
  to: AudioNode;
};

/**
 * Plays from one place until the song pauses or ends. Continuing makes a new one with a new output, which also finds a
 * device that was changed.
 */
export function startPlayback({ context, sound, from, lead = countdown, error, delay, faults, onPause, to }: Options) {
  const rate = context.sampleRate;
  const startFrame = Math.ceil((context.currentTime + lead) * rate);
  const fromFrame = Math.round(from * rate);
  scheduleStems(sound.whole, to, startFrame, fromFrame);
  const before = { ...faults };
  const player = sound.pieces?.play(to, { start: startFrame, from: fromFrame }, ({ late, missing }) => {
    faults.late = before.late + late;
    faults.missing = before.missing + missing;
  });
  const clock = createSongClock();
  error.restart();
  delay.restart();
  let over = false;
  let delayMs = 0;
  let place = from; // As shown last

  const played = () => context.currentTime + (fromFrame - startFrame) / rate;
  function stop() {
    over = true;
    context.removeEventListener("statechange", onState);
    navigator.mediaDevices?.removeEventListener("devicechange", onDevices);
    player?.stop();
    closeOutput(context);
  }
  function pause(cause: PauseCause, jumpMs: number | null = null) {
    if (over) return;
    // The clock itself is wrong after a jump. Otherwise its reading can only be too old, so the song never goes back
    // behind what was shown. During the silence, it has not moved yet
    const at = Math.max(from, played() - delayMs / 1000, jumpMs === null ? place : from);
    stop();
    onPause({ cause, at, jumpMs });
  }
  const onState = () => {
    if (context.state !== "running") pause("the sound output stopped");
  };
  const onDevices = () => pause("the sound devices changed");
  context.addEventListener("statechange", onState);
  navigator.mediaDevices?.addEventListener("devicechange", onDevices);

  return {
    seconds: sound.seconds,
    /** The frame of the output at which the song's beginning is or would be heard, for the check page. */
    startFrame: startFrame - fromFrame,
    /**
     * Once in every frame. Gives the place in the song that is heard now, in seconds, or null if it paused. It is
     * before `from` during the silence.
     */
    update(now: number): number | null {
      if (over) return null;
      const audio = played() * 1000;
      const { time, jump } = clock.update(now, audio);
      if (jump !== null) {
        pause("the audio clock jumped", jump);
        return null;
      }
      error.add(now, audio, time);
      delayMs = delay.update(now, (context.outputLatency || 0) * 1000);
      place = (time - delayMs) / 1000;
      return place;
    },
    pause,
    stop,
  };
}
export type Playback = ReturnType<typeof startPlayback>;
