import type { ClockError } from "./clock-error";
import { closeOutput } from "./output";
import type { OutputDelay } from "./output-delay";
import { createSongClock } from "./song-clock";
import { lengthOf, type Stem, scheduleStems } from "./stems";

export type PauseCause =
  | "the player"
  | "the page was hidden"
  | "the audio clock jumped"
  | "the sound output stopped"
  | "the sound devices changed"
  | "the guitar was disconnected";
export type Pause = {
  cause: PauseCause;
  /** Where the song continues, in seconds. */
  at: number;
  jumpMs: number | null;
};
/** Seconds of silence before the song starts or continues, an assumption (F-16). */
export const countdown = 3;

type Options = {
  /** A running output. It belongs to this playback, which closes it. */
  context: AudioContext;
  stems: readonly Stem[];
  /** Where the song begins, in seconds. */
  from: number;
  error: ClockError;
  delay: OutputDelay;
  onPause: (pause: Pause) => void;
  /** Where the sound of the song passes through. A test can listen here. */
  through?: AudioNode;
};

/**
 * Plays from one place until the song pauses or ends. Continuing makes a new one with a new output, which also finds a
 * device that was changed.
 */
export function startPlayback({ context, stems, from, error, delay, onPause, through }: Options) {
  const rate = context.sampleRate;
  const startFrame = Math.ceil((context.currentTime + countdown) * rate);
  const fromFrame = Math.round(from * rate);
  scheduleStems(stems, through ?? context.destination, startFrame, fromFrame);
  const seconds = lengthOf(stems);
  const clock = createSongClock();
  error.restart();
  delay.restart();
  let over = false;
  let delayMs = 0;

  const played = () => context.currentTime + (fromFrame - startFrame) / rate;
  function stop() {
    over = true;
    context.removeEventListener("statechange", onState);
    navigator.mediaDevices?.removeEventListener("devicechange", onDevices);
    closeOutput(context);
  }
  function pause(cause: PauseCause, jumpMs: number | null = null) {
    if (over) return;
    // The clock itself is wrong after a jump. During the countdown, the song has not moved yet
    const at = Math.max(from, played() - delayMs / 1000);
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
    seconds,
    /** The frame of the output at which the song's beginning is or would be heard, for the check page. */
    startFrame: startFrame - fromFrame,
    /**
     * Once in every frame. Gives the place in the song that is heard now, in seconds, or null if it paused. It is
     * before `from` during the countdown.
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
      return (time - delayMs) / 1000;
    },
    pause,
    stop,
  };
}
export type Playback = ReturnType<typeof startPlayback>;
