// Leads through the calibration and keeps its values (SPEC-001, F-26 to F-29).
import { closeOutput, openOutput } from "../audio/output";
import type { PauseCause } from "../audio/playback";
import { drawPlainView } from "../rendering/plain-view";
import {
  type Calibration,
  judgeSong,
  median,
  noCalibration,
  type SongResult,
  spread,
  toCalibration,
  toValues,
} from "../settings/calibration";
import type { SettingsStore } from "../storage/settings-store";
import type { CalibrationView } from "../ui/calibration-panel";
import { type CalibrationSong, type Kind, leadBeats, playCalibrationSong } from "./calibration-song";
import { noOutputText, pauseTexts } from "./player";

const key = "calibration";
const fewest = 3; // Songs of each kind (F-26)
const songLimit = 100; // In the report (F-37)

const what = {
  sound: "Sound only: strum on every click. Listen, and do not look for a picture.",
  picture: "Pictures only: strum when a bar reaches the white line. There is no sound.",
};
const names = { sound: "sound only", picture: "pictures only" };
const ms = (value: number) => `${Number(value.toFixed(1))} ms`;
const lead = `The first ${leadBeats} do not count.`;

type Options = {
  store: SettingsStore;
  onView: (view: CalibrationView) => void;
  /** The values could not be read or saved. */
  onStoreFailed: () => void;
  /** Before a song begins, so that nothing else plays. */
  onStart: () => void;
  /**
   * The sample rate of the songs. Safari once reported 2 ms of output delay at 44.1 kHz and 21 ms at 48 kHz, so a
   * calibration may count only for its own rate (SPEC-001, F-26).
   */
  songRate: () => number;
  /** Of each kind. Five of 24 beats are an assumption (F-26). */
  songs?: number;
  beats?: number;
  beatSeconds?: number;
};

export function createCalibrator(options: Options) {
  const { store, onView, onStoreFailed, onStart, songRate, songs = 5, beats = 24, beatSeconds = 0.6 } = options;
  let values = noCalibration;
  let message = "";
  let changes = 0;
  let step: CalibrationView["step"] = null;
  let results: string[] = [];
  let pen: CanvasRenderingContext2D | null = null;
  let song: CalibrationSong | null = null;
  let run = 0; // Counts up with every start and end, so that an output that opens too late is dropped
  let rate = songRate(); // The same for all songs of one calibration
  let outputDelay: number | null = null;
  let done: Record<Kind, number[]> = { sound: [], picture: [] };
  const played: string[] = [];
  let playedLeft = 0;
  const finished: { sound: number; picture: number }[] = [];
  const lines: string[] = [];

  const current = (): CalibrationView => ({ values, message, step, results });
  const view = () => onView(current());

  async function keep(next: Calibration, work: Promise<void>, text: string) {
    const mine = ++changes;
    values = next;
    message = "";
    view();
    let outcome = text;
    try {
      await work;
    } catch {
      onStoreFailed();
      outcome = "This browser did not save the change. The values are used until the page is closed.";
    }
    if (mine !== changes) return; // The message is about the last change, which holds both values
    message = outcome;
    view();
  }
  const save = (next: Calibration) => keep(next, store.write(key, next), "Saved in this browser.");

  async function load() {
    try {
      const saved = toCalibration(await store.read(key));
      if (changes > 0) return; // What was saved before comes too late
      values = saved;
      view();
    } catch {
      onStoreFailed(); // Zeros are used
    }
  }

  const nextKind = (): Kind => (done.sound.length <= done.picture.length ? "sound" : "picture");
  const isComplete = () => done.sound.length >= songs && done.picture.length >= songs;
  function offer(note = "") {
    const kind = nextKind();
    const number = done.sound.length + done.picture.length + 1;
    step = {
      title: `Song ${number} of ${2 * songs}`,
      text: `${note}${note && " "}${what[kind]} ${lead}`,
      isReady: true,
      canFinish: done.sound.length >= fewest && done.picture.length >= fewest,
      hasPicture: false,
    };
    view();
  }

  function add(text: string) {
    if (played.length < songLimit) played.push(text);
    else playedLeft++;
  }
  function remember(kind: Kind, { matched, isEnough, median: middle, scatter }: SongResult) {
    const timing = middle === null || scatter === null ? "no strums" : `median ${ms(middle)}, scatter ${ms(scatter)}`;
    add(`${names[kind]}: ${timing}, ${matched} of ${beats} beats${isEnough ? "" : ", repeated"}`);
  }

  function finish() {
    const { sound, picture } = done;
    const next = toValues(sound, picture);
    const summary = (kind: Kind) => {
      const list = done[kind];
      return `${names[kind]}: ${ms(median(list))}, and the ${list.length} songs differ by ${ms(spread(list))}`;
    };
    results = [summary("sound"), summary("picture")];
    const before = finished.at(-1);
    const result = { sound: median(sound), picture: median(picture) };
    finished.push(result);
    lines.push(
      `Calibration ${finished.length}: ${results.join("; ")}`,
      `  At ${rate} Hz, reported output delay ${outputDelay === null ? "unknown" : ms(outputDelay)}`,
      ...(before
        ? [
            `  Changed since the one before: ${names.sound} ${ms(result.sound - before.sound)}, ${names.picture} ${ms(result.picture - before.picture)}`,
          ]
        : []),
    );
    step = null;
    void save(next);
  }

  function onEnd(kind: Kind, strums: readonly number[], times: readonly number[]) {
    outputDelay = song?.outputDelay ?? null;
    song = null;
    const result = judgeSong(strums, times);
    remember(kind, result);
    if (!result.isEnough || result.median === null) {
      offer(`Only ${result.matched} of ${beats} beats had a strum, so this song is repeated.`);
      return;
    }
    done[kind].push(result.median);
    if (isComplete()) finish();
    else offer("Done."); // The result stays hidden, because it could change how the player strums
  }

  function cancel() {
    run++;
    song?.stop();
    song = null;
    if (!step) return;
    step = null;
    view();
  }

  async function begin() {
    if (!step?.isReady) return;
    const kind = nextKind();
    const mine = ++run;
    onStart();
    let context: AudioContext | null = null;
    let startedMs: number | null = null;
    step = { ...step, text: `${what[kind]} ${lead}`, isReady: false, canFinish: false, hasPicture: kind === "picture" };
    try {
      const output = openOutput(rate); // Still directly in the click, or Safari stays silent (F-9)
      context = output.context;
      view();
      startedMs = await output.started;
    } catch {
      // The same as an output that never starts
    }
    if (mine !== run || startedMs === null || context?.state !== "running") {
      if (context) closeOutput(context);
      if (mine === run) offer(noOutputText);
      return;
    }
    song = playCalibrationSong({
      context,
      kind,
      beats,
      beatSeconds,
      onFrame(seconds, notes) {
        // The first ones are gray, because they do not count
        const verdicts = Array<"missed">(leadBeats).fill("missed");
        if (pen) drawPlainView(pen, { seconds, notes, verdicts, shownAt: [], held: [] });
      },
      onPause({ cause, at, jumpMs }) {
        song = null;
        // Counted like the pauses of other songs (F-14)
        add(`${names[kind]}: paused at ${at.toFixed(1)} s, ${cause}${jumpMs === null ? "" : ` by ${ms(jumpMs)}`}`);
        offer(`${pauseTexts[cause]} This song begins again.`);
      },
      onEnd: (strums, times) => onEnd(kind, strums, times),
    });
    if (document.hidden) song.pause("the page was hidden");
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) song?.pause("the page was hidden");
  });

  return {
    get view() {
      return current();
    },
    load,
    /** Begins a new calibration. The values stay until it is finished. */
    open() {
      cancel();
      rate = songRate();
      done = { sound: [], picture: [] };
      results = [];
      message = "";
      offer();
    },
    begin: () => void begin(),
    finish() {
      if (step?.canFinish) finish();
    },
    cancel,
    pause: (cause: PauseCause) => song?.pause(cause),
    strum: (time: number) => song?.strum(time),
    /** Sets values by hand. */
    set: (next: Partial<Calibration>) => void save({ ...values, ...next }),
    remove() {
      results = [];
      void keep(noCalibration, store.remove(key), "Deleted. Both values are zero.");
    },
    canvas(canvas: HTMLCanvasElement | null) {
      pen = canvas?.getContext("2d") ?? null;
    },
    /** The lines of the report (F-35). */
    lines(): string[] {
      return [
        `In use: sound ${ms(values.sound)}, picture ${ms(values.picture)}`,
        ...lines,
        ...(played.length
          ? ["Songs, in the order in which they were played:", ...played.map((text) => `  ${text}`)]
          : []),
        ...(playedLeft ? [`  ${playedLeft} more were left out`] : []),
      ];
    },
  };
}
