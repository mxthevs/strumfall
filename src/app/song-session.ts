// One song from Play to its result: sound, picture, and judging together (SPEC-009, F-2 to F-19).
import type { InterruptionCode, StartFailure } from "../audio/audio-codes";
import type { Playback } from "../audio/playback";
import type { ReadySong, SongSound } from "../audio/song-sound";
import type { Playable } from "../chart/playable";
import { createAttempt } from "../gameplay/attempt";
import { createResuming, placeInPicture, type Start } from "../gameplay/resuming";
import type { Action } from "../input/action";
import { toHighwaySong } from "../rendering/highway/highway-state";
import type { DeviceKind } from "../settings/controls";
import type { PlaySettings } from "../settings/play-settings";
import type { HighwayPicture } from "./highway-picture";

export type PauseCause = InterruptionCode | "player" | "hidden" | "guitar-disconnected" | "picture-lost";
export type Result = {
  notes: number;
  hits: number;
  longestCombo: number;
  wrongStrums: number;
  /** How late the presses were on average, negative if early. Null without a hit. */
  averageMs: number | null;
  /** The setting that they were corrected with. */
  timing: number;
};
export type Stage =
  | { kind: "preparing" | "playing" }
  | { kind: "paused"; cause: PauseCause }
  | { kind: "failed"; failure: StartFailure | "could-not-draw" }
  | { kind: "over"; result: Result };

type Options = {
  playable: Playable;
  sound: Pick<SongSound, "start" | "stop" | "close">;
  picture: Pick<HighwayPicture, "prepare" | "stopPreparing" | "draw" | "close">;
  /** Read whenever the song starts or continues. */
  settings: () => PlaySettings;
  /** The frets that are down, from green to orange. */
  held: () => readonly boolean[];
  /** The operating system asks for less motion. */
  isCalm: () => boolean;
  /** The stage or the combo has changed. */
  onChange: () => void;
  /** To judge the song clock in tests. */
  onReading?: (now: number, audio: number, clock: number) => void;
};

export function createSongSession(options: Options) {
  const { playable, sound, picture, settings, held, isCalm, onChange, onReading } = options;
  const newAttempt = () => createAttempt(playable.notes, playable.offsetMs);
  const toDraw = (isMirrored: boolean) => toHighwaySong({ ...playable, isCalm: isCalm(), isMirrored });
  let attempt = newAttempt();
  let resuming = createResuming(attempt.begin);
  let stage: Stage = { kind: "preparing" };
  let playback: Playback | null = null;
  let toHeard: number | null = null; // Milliseconds from the clock of the page to what is heard
  let used = settings(); // Those of the last start
  let highwaySong = toDraw(used.isLefty);
  let missedPause: PauseCause | null = null; // It came before the song could be paused
  let run = 0; // Counts up with every start and stop, so that what was still loading for an earlier one is dropped

  function change(next: Stage) {
    stage = next;
    onChange();
  }
  /** Sound, picture, and frames stand still. */
  function halt() {
    run++;
    picture.stopPreparing();
    sound.stop();
    playback = null;
    toHeard = null;
  }
  function fail(failure: StartFailure | "could-not-draw") {
    halt();
    change({ kind: "failed", failure });
  }
  function onPaused(cause: PauseCause, at: number) {
    halt();
    resuming.pause(at);
    change({ kind: "paused", cause });
  }
  function finish() {
    halt();
    sound.close();
    attempt.finish();
    const { hits, wrongStrums } = attempt.state;
    const presses = attempt.timing();
    const result = {
      ...{ notes: playable.notes.length, hits, wrongStrums, longestCombo: attempt.longestCombo },
      averageMs: presses && presses.averageSeconds * 1000,
      timing: used.timing,
    };
    change({ kind: "over", result });
  }

  /** Once in every frame, until the song pauses or ends. */
  function follow(current: Playback, start: Start, seconds: number) {
    const now = attempt;
    const length = Math.max(seconds, now.end);
    let { combo } = now.state;
    const frame = (stamp: number | null) => {
      if (playback !== current) return;
      const clock = performance.now();
      const time = current.update(clock);
      if (time === null) return;
      toHeard = time * 1000 - clock;
      now.update(time);
      if (time >= length) {
        finish();
        return;
      }
      const { verdicts, shownAt, drops, continued } = now;
      const place = now.drawn(placeInPicture(time, start));
      picture.draw({ song: highwaySong, seconds: place, verdicts, shownAt, drops, held: held(), continued }, stamp);
      if (now.state.combo !== combo) {
        ({ combo } = now.state);
        onChange();
      }
      requestAnimationFrame(frame);
    };
    frame(null);
  }

  function pause(cause: PauseCause) {
    if (stage.kind === "preparing") missedPause = cause;
    const at = playback?.pause() ?? null;
    if (at !== null) onPaused(cause, at);
  }

  async function play(ready: ReadySong, mine: number) {
    const start = resuming.next;
    const { from, silence } = start;
    const playing = await ready.play({
      ...{ from, silence, onInterrupted: ({ code, at }) => onPaused(code, at) },
      ...(onReading && { onReading }),
    });
    if (mine !== run || playing === null) return;
    if (typeof playing === "string") {
      fail(playing);
      return;
    }
    const { isLefty } = used;
    used = settings();
    if (used.isLefty !== isLefty) highwaySong = toDraw(used.isLefty);
    playback = playing;
    attempt.start(start.place, { sound: used.timing, picture: used.picture }, held());
    change({ kind: "playing" });
    const cause = document.hidden ? "hidden" : missedPause;
    if (cause) pause(cause);
    else follow(playing, start, ready.seconds);
  }

  /** Must run directly in the click or key press, or Safari stays silent (F-2). */
  async function begin() {
    halt();
    const mine = run;
    const starting = sound.start();
    missedPause = null;
    change({ kind: "preparing" });
    const ready = await starting;
    if (mine !== run || ready === null) return;
    if (typeof ready === "string") {
      fail(ready);
      return;
    }
    const isDrawable = await picture.prepare(resuming.next.isResumed);
    if (mine !== run) return;
    if (isDrawable) await play(ready, mine);
    else fail("could-not-draw");
  }

  const onVisibility = () => {
    if (document.hidden) pause("hidden");
  };
  document.addEventListener("visibilitychange", onVisibility);

  return {
    get stage() {
      return stage;
    },
    get combo() {
      return attempt.state.combo;
    },
    /** Starts, continues, or tries again. */
    begin: () => void begin(),
    /** From the beginning, with nothing judged. */
    beginAgain() {
      attempt = newAttempt();
      resuming = createResuming(attempt.begin);
      void begin();
    },
    pause,
    /** A press counts at the time when it happened, also if it arrives late (F-10). */
    take(action: Action, device: DeviceKind) {
      if (action.kind === "pause") {
        if (stage.kind === "playing") pause("player");
        else if (stage.kind === "paused") void begin();
        return;
      }
      if (toHeard === null) return;
      const seconds = (action.time + toHeard) / 1000;
      if (action.kind === "strum") attempt.press(action, seconds);
      else attempt.press({ ...action, needsNoStrum: device !== "guitar" && used.hasOptionalStrumming }, seconds);
    },
    /** The player has left. Nothing of the song stays behind. */
    close() {
      halt();
      document.removeEventListener("visibilitychange", onVisibility);
      sound.close();
      picture.close();
    },
  };
}
export type SongSession = ReturnType<typeof createSongSession>;
