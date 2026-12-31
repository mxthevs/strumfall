// Leads through the calibration (SPEC-010, F-18 to F-26). It changes a value only when the player accepts it.
import type { StartFailure } from "../audio/audio-codes";
import { catchUp, closeOutput, type Output, openOutput } from "../audio/output";
import { judgeSong, pictureFrom, songsInTest, spread, timingFrom } from "../gameplay/calibration";
import type { Action } from "../input/action";
import type { DeviceKind } from "../settings/controls";
import type { PlaySettings } from "../settings/play-settings";
import type { CalibrationActions, CalibrationStage, CalibrationView } from "../ui/calibration-screen";
import type { Explanation } from "../ui/song-menu";
import {
  type CalibrationSong,
  type CalibrationTempo,
  type CalibrationTest,
  LEAD_BEATS,
  playCalibrationSong,
} from "./calibration-song";
import type { HighwayPicture } from "./highway-picture";
import { whyFailed, whyPaused } from "./song-explanations";
import type { PauseCause } from "./song-session";

const TEMPO: CalibrationTempo = { beats: 24, beatSeconds: 0.6 };

type Picture = Pick<HighwayPicture, "canvas" | "prepare" | "draw" | "close">;
type Options = {
  settings: () => PlaySettings;
  changeSettings: (change: Partial<PlaySettings>) => void;
  /** The browser took the picture away. */
  openPicture: (onLost: () => void) => Picture;
  onChange: () => void;
  /** Tests use shorter songs. */
  tempo?: CalibrationTempo;
};

export function createCalibrator({ settings, changeSettings, openPicture, onChange, tempo = TEMPO }: Options) {
  let test: CalibrationTest = "sound";
  let stage: CalibrationStage | null = null; // Null outside of a calibration
  let picture: Picture | null = null;
  let song: CalibrationSong | null = null;
  let run = 0; // Counts up with every start and end, so that an output that opens too late is dropped
  let medians: Record<CalibrationTest, number[]> = { sound: [], picture: [] };

  function change(next: CalibrationStage | null) {
    stage = next;
    onChange();
  }
  function halt() {
    run++;
    song?.stop();
    song = null;
  }
  const offer = (note: Explanation | null = null) => {
    const done = medians[test];
    change({ kind: "ready", number: done.length + 1, songs: songsInTest(done), note });
  };
  const fail = (failure: StartFailure | "could-not-draw") => change({ kind: "failed", problem: whyFailed(failure) });

  function onStopped(cause: PauseCause) {
    halt();
    offer(whyPaused(cause) ?? { what: "You stopped the song.", action: "It begins again." });
  }
  function onEnd(strums: readonly number[], beats: readonly number[]) {
    halt();
    const { matched, median } = judgeSong(strums, beats);
    if (median === null) {
      const what = `Only ${matched} of ${beats.length} beats had a strum.`;
      offer({ what, action: "This song is repeated. Strum once on every beat." });
      return;
    }
    const done = medians[test];
    done.push(median);
    if (done.length < songsInTest(done)) {
      offer(); // The result stays hidden, because it could change how the player strums
      return;
    }
    const value = test === "sound" ? timingFrom(done) : pictureFrom(medians.sound, done);
    const before = settings()[test === "sound" ? "timing" : "picture"];
    change({ kind: "result", value, before, spread: Math.round(spread(done)), isAccepted: false });
  }

  /** Null if everything is ready for the song. */
  async function prepare(context: AudioContext, started: Promise<boolean>) {
    if (test === "picture") {
      picture ??= openPicture(() => pause("picture-lost"));
      if (!(await picture.prepare(false))) return "could-not-draw";
    }
    const isRunning = await started;
    await catchUp(context);
    return isRunning && context.state === "running" ? null : "output-did-not-start";
  }
  /** Must run directly in the click or key press, or Safari stays silent. */
  async function begin() {
    if (stage?.kind !== "ready" && stage?.kind !== "failed") return;
    halt();
    const mine = run;
    let output: Output;
    try {
      output = openOutput();
    } catch {
      fail("output-did-not-start");
      return;
    }
    const { context, started } = output;
    const preparing = prepare(context, started);
    change({ kind: "preparing" });
    const failure = await preparing;
    if (mine !== run || failure) {
      closeOutput(context);
      if (failure && mine === run) fail(failure);
      return;
    }
    song = playCalibrationSong({
      ...{ ...tempo, context, test, onStopped, onEnd },
      draw: (moment, frame) => picture?.draw(moment, frame),
    });
    change({ kind: "playing" });
    if (document.hidden) pause("hidden");
  }
  /** The song ends, and is offered again (F-24). */
  function pause(cause: PauseCause) {
    if (song) onStopped(cause);
  }
  function open(next: CalibrationTest) {
    halt();
    test = next;
    medians[test] = [];
    offer();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause("hidden");
  });

  const actions: CalibrationActions = {
    open() {
      medians = { sound: [], picture: [] };
      open("sound");
    },
    goOnWithPicture: () => open("picture"),
    begin: () => void begin(),
    stopSong: () => pause("player"),
    accept() {
      if (stage?.kind !== "result") return;
      changeSettings(test === "sound" ? { timing: stage.value } : { picture: stage.value });
      change({ ...stage, isAccepted: true });
    },
    leave() {
      halt();
      picture?.close();
      picture = null;
      if (stage) change(null);
    },
  };
  return {
    actions,
    pause,
    /** On the keyboard and a controller, a fret counts too (F-19). */
    take(action: Action, device: DeviceKind) {
      if (action.kind === "pause") pause("player");
      else if (action.kind === "strum" || (action.kind === "fret down" && device !== "guitar")) {
        song?.strum(action.time);
      }
    },
    get isPlaying() {
      return song !== null;
    },
    get state(): CalibrationView | null {
      if (!stage) return null;
      return { test, stage, leadBeats: LEAD_BEATS, canvas: test === "picture" ? (picture?.canvas ?? null) : null };
    },
  };
}
export type Calibrator = ReturnType<typeof createCalibrator>;
