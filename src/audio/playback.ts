import type { InterruptionCode } from "./audio-codes";
import { closeOutput } from "./output";
import { createOutputDelay } from "./output-delay";
import type { Gaps } from "./piece-messages";
import { createSongClock } from "./song-clock";
import type { Sound } from "./sound";
import { scheduleStems } from "./whole-stems";

export type Interruption = {
  code: InterruptionCode;
  /** Where the song continues, in seconds. */
  at: number;
  /** Null if the clock did not jump. */
  jumpMs: number | null;
};

export type PlayOptions = {
  /** Where the song begins, in seconds. */
  from: number;
  /** Seconds before that. */
  silence: number;
  /** The song has paused by itself. */
  onInterrupted: (interruption: Interruption) => void;
  /** To judge the song clock: both clocks at the same moment, in milliseconds of the song. */
  onReading?: (now: number, audio: number, clock: number) => void;
};
type PlaybackOptions = PlayOptions & {
  /** A running output. It belongs to this playback, which closes it. */
  context: AudioContext;
  /** The output must be prepared if any of it is in pieces. */
  sound: Sound;
  /** Where the sound goes: the volume of the song, or a test that listens. */
  to: AudioNode;
  /** The totals of this playback. */
  onGaps: (gaps: Gaps) => void;
};

/**
 * Plays from one place until the song pauses or ends. Continuing makes a new one with a new output, which also finds a
 * device that was changed.
 */
export function startPlayback(options: PlaybackOptions) {
  const { context, sound, from, silence, to, onInterrupted, onGaps, onReading } = options;
  const rate = context.sampleRate;
  const startFrame = Math.ceil((context.currentTime + silence) * rate);
  const fromFrame = Math.round(from * rate);
  scheduleStems(sound.whole, to, startFrame, fromFrame);
  const pieces = sound.pieces?.play(to, { start: startFrame, from: fromFrame }, onGaps);
  const clock = createSongClock();
  const smoothDelay = createOutputDelay();
  let isOver = false;
  let delayMs = 0;
  let shown = from; // The place that was given last

  const played = () => context.currentTime + (fromFrame - startFrame) / rate;
  const heard = () => played() - delayMs / 1000;
  function stop() {
    if (isOver) return;
    isOver = true;
    context.removeEventListener("statechange", onState);
    navigator.mediaDevices?.removeEventListener("devicechange", onDevices);
    pieces?.stop();
    closeOutput(context);
  }
  function interrupt(code: InterruptionCode, jumpMs: number | null = null) {
    if (isOver) return;
    // The clock itself is wrong after a jump. Otherwise its reading can only be too old, so the song never goes back
    // behind what was shown. During the silence, it has not moved yet
    const at = Math.max(from, heard(), jumpMs === null ? shown : from);
    stop();
    onInterrupted({ code, at, jumpMs });
  }
  const onState = () => {
    if (context.state !== "running") interrupt("output-stopped");
  };
  const onDevices = () => interrupt("devices-changed");
  context.addEventListener("statechange", onState);
  navigator.mediaDevices?.addEventListener("devicechange", onDevices);

  return {
    /** The frame of the output at which the song's beginning is or would be heard. */
    beginFrame: startFrame - fromFrame,
    /**
     * Once in every frame. Gives the place in the song that is heard now, in seconds, or null if it is over. It is
     * before `from` during the silence.
     */
    update(now: number): number | null {
      if (isOver) return null;
      const audio = played() * 1000;
      const { time, jump } = clock.update(now, audio);
      if (jump !== null) {
        interrupt("clock-jumped", jump);
        return null;
      }
      onReading?.(now, audio, time);
      delayMs = smoothDelay(now, (context.outputLatency || 0) * 1000);
      shown = (time - delayMs) / 1000;
      return shown;
    },
    /** Stops, and gives the place where the song continues. Null if it was over already. */
    pause(): number | null {
      if (isOver) return null;
      const at = Math.max(from, heard(), shown);
      stop();
      return at;
    },
    stop,
  };
}
export type Playback = ReturnType<typeof startPlayback>;
