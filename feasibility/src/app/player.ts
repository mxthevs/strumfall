// Loads the sound of the chosen song and plays it with its notes (SPEC-001, F-6, F-9 to F-16, F-25, and F-31 to F-34).
import { createClockError } from "../audio/clock-error";
import { type DecoderDelays, measureDecoderDelays } from "../audio/decoder-delays";
import { catchUp, closeOutput, closing, type Output, openOutput } from "../audio/output";
import { createOutputDelay } from "../audio/output-delay";
import type { Faults } from "../audio/piece-messages";
import { preparePieces } from "../audio/pieces";
import { countdown, type Pause, type PauseCause, type Playback, startPlayback } from "../audio/playback";
import { loadSound, type Sound, type Source } from "../audio/sound";
import { readStemInfo } from "../audio/stem-info";
import { type Attempt, type Corrections, createAttempt } from "../gameplay/attempt";
import type { Action } from "../input/action";
import type { Playable } from "../library/read-song";
import { createFrameTimes } from "../rendering/frame-times";
import { type Change, createPicture, type Picture } from "../rendering/picture";
import { type Preferences, toGain } from "../settings/preferences";
import type { PlayView } from "../ui/play-panel";
import { createHitStats, resultLines } from "./hit-stats";
import type { ResolutionMemory } from "./resolution-memory";

const volumeSettles = 0.02; // Seconds. A sudden change of the volume would click
const pauseLimit = 100; // Pauses that the report lists one by one
const changeLimit = 100; // The same for changes of the resolution

type Loaded = {
  sound: Sound;
  /** Goes up if a file fails while the song plays. */
  readonly damaged: number;
};
type Ready = { loaded: Loaded; playable: Playable };
type Chosen = {
  title: string;
  sources: Source[];
  /** Files that are none of the known kinds. */
  unknown: number;
  /** Of the output that `sound` was made for. Null before the first one. */
  rate: number | null;
  sound: Promise<Loaded> | null;
  playable: Playable;
};

/** The message is for the player, and holds only our own words. */
class PlayError extends Error {}

const isGone = (error: unknown) => {
  return error instanceof DOMException && ["NotFoundError", "NotReadableError"].includes(error.name);
};
const goneText = "A file of this song could not be opened. Choose the folder again.";
const silentText = "None of this song's audio files can be played. They may be damaged.";

const noPictureText =
  "This browser cannot draw the notes, because it offers no WebGL 2. Check that hardware acceleration is turned on.";

export const noOutputText = "The browser did not start the sound. Check that a sound device is connected.";
const clockText = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds)); // A song can begin before its audio
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};
export const pauseTexts: Record<PauseCause, string> = {
  "the player": "Paused.",
  "the page was hidden": "Paused, because the page was hidden.",
  "the audio clock jumped": "Paused, because the sound was interrupted. Were headphones or speakers changed?",
  "the sound output stopped": "Paused, because the browser stopped the sound.",
  "the sound devices changed": "Paused, because a sound device was connected or removed.",
  "the guitar was disconnected": "Paused, because the guitar was disconnected.",
  "the browser took the picture away": "Paused, because the browser stopped drawing.",
};

async function load({ sources, unknown }: Chosen, rate: number, delays: Promise<DecoderDelays>): Promise<Loaded> {
  const measured = await delays.catch(() => {
    // Without them the sound could be 50 ms off, which would look like a mistake of the player
    throw new PlayError("The game could not measure how this browser decodes sound. Load the page again.");
  });
  let failedLater = 0;
  const onFailed = () => {
    failedLater++;
  };
  const { sound, failures } = await loadSound({ sources, rate, delays: measured, onFailed });
  const problem = failures.some(isGone) ? goneText : sound.pieces || sound.whole.length ? null : silentText;
  if (problem) {
    sound.pieces?.close();
    throw new PlayError(problem);
  }
  return {
    sound,
    get damaged() {
      return unknown + failures.length + failedLater; // Damaged files are silent (F-6)
    },
  };
}

type Options = {
  onView: (view: PlayView) => void;
  onProblem: () => void;
  /** The calibration. It is read when a song starts or continues. */
  corrections: () => Corrections;
  /** The frets that are down, from green to orange. */
  held: () => readonly boolean[];
  preferences: () => Preferences;
  memory: ResolutionMemory;
  /** Of the display. Null if it is unknown. */
  refreshHz: () => number | null;
};

// After a pause, as in YARG (RES-015)
const rewindSeconds = 1;
const glideSeconds = 0.5;
type Places = { begin: number; start: number | null };

/** The place in the picture. Before the sound begins at `start`, it glides back from the place of the pause. */
function goBack(time: number, paused: number, start: number) {
  if (time >= start) return time;
  const done = Math.max(0, 1 - (start - time) / glideSeconds);
  return paused + (start - paused) * done * (2 - done);
}

/** The picture fills the window as far as 16:9 allows. In pixels of the display. */
const pictureWidth = () => Math.round(Math.min(innerWidth, (innerHeight * 16) / 9) * devicePixelRatio);

export function createPlayer(options: Options) {
  const { onView, onProblem, corrections, held, preferences, memory, refreshHz } = options;
  const parts = { score: null, results: [], hasPicture: false, begin: null, canPause: false, canEnd: false };
  const nothing: PlayView = { title: null, text: "", canvasNumber: 0, ...parts };
  let view = nothing;
  let chosen: Chosen | null = null;
  let playback: Playback | null = null;
  let volume: GainNode | null = null;
  let attempt: Attempt | null = null; // Goes on after a pause
  let from: number | null = null; // Where it was paused. Null if the song begins
  let backTo = 0; // Where it plays again from there
  let toHeard: number | null = null; // Milliseconds from the clock of the page to what is heard
  let place: HTMLCanvasElement | null = null;
  let picture: Picture | null = null; // Kept from song to song, because its shaders are slow to build
  let canvasNumber = 0;
  let preparedWidth = 0;
  let preparing = Promise.resolve(true);
  const changes: Change[] = [];
  let changesLeft = 0;
  let isLoading = false; // Between Play and the first frame
  let run = 0; // Counts up with every start and stop, so that what was still loading for an earlier one is dropped

  const error = createClockError();
  const delay = createOutputDelay();
  const frames = createFrameTimes();
  const hits = createHitStats();
  const pauses: (Pause & { unfocusedMs: number | null })[] = [];
  let unfocusedAt: number | null = null; // A browser may say late that the page is hidden, but tell this sooner
  let pausesLeft = 0;
  let measured: DecoderDelays | null = null;
  const starts = { last: 0, longest: 0, failed: 0 };
  let damagedFiles = 0;
  let kinds: { pieces: number; whole: number } | null = null; // How the files of the last song were decoded
  const loading = { last: 0, longest: 0 };
  const faults: Faults = { late: 0, missing: 0 };

  const delays = measureDecoderDelays();
  delays.then(
    (found) => {
      measured = found;
    },
    () => onProblem(),
  );

  function show(next: Partial<PlayView>) {
    view = { ...view, ...parts, ...next, canvasNumber };
    onView(view);
  }
  const score = () => {
    if (!attempt) return null;
    const { combo, hits: hit, misses } = attempt.state;
    return { combo, hits: hit, misses };
  };
  function showPaused(why: string) {
    const text = `${why} At ${clockText(from ?? 0)}.`;
    show({ text, score: score(), hasPicture: true, begin: "Continue", canEnd: true });
  }
  /** Before the sound starts. A paused song stays in sight meanwhile. */
  function showBusy(text: string) {
    show({ text, canEnd: true, ...(from === null ? {} : { score: score(), hasPicture: true }) });
  }
  /** Ends the attempt, and gives its results. */
  function close(end: "To the end" | "Ended early") {
    const ended = attempt;
    attempt = null;
    from = null;
    if (!ended) return [];
    hits.add(ended, end);
    return resultLines(ended);
  }
  function onPause(pause: Pause) {
    playback = null;
    toHeard = null;
    if (from === null || pause.at > from) {
      // Pausing again before that place is reached, or right after it, does not go back any further (F-16)
      backTo = Math.max(pause.at - rewindSeconds, from === null ? (attempt?.begin ?? 0) : backTo);
      from = pause.at;
    }
    const isHidden = pause.cause === "the page was hidden";
    const unfocusedMs = isHidden && unfocusedAt !== null ? performance.now() - unfocusedAt : null;
    if (pauses.length < pauseLimit) pauses.push({ ...pause, at: from, unfocusedMs });
    else pausesLeft++;
    showPaused(pauseTexts[pause.cause]);
  }
  /** Gives the memory of the sound back. The next start loads it again. */
  function release() {
    void chosen?.sound?.then(
      ({ sound }) => sound.pieces?.close(),
      () => {}, // The player already saw why
    );
    if (chosen) chosen.sound = null;
  }
  function stop() {
    run++;
    isLoading = false;
    playback?.stop();
    playback = null;
    toHeard = null;
  }

  function onPictureLost() {
    canvasNumber++; // The page then gives a new canvas, and the next start builds a new highway in it
    pause("the browser took the picture away");
    show(view);
  }
  /** Chooses the resolution and prepares every effect (F-32, F-33). False if this browser cannot draw the highway. */
  async function preparePicture(mine: number) {
    if (!place || mine !== run) return true; // Without a place there is nothing to draw on, as in some tests
    try {
      picture ??= createPicture(place, onPictureLost);
    } catch {
      return false; // Three.js says why only on the console
    }
    preparedWidth = pictureWidth();
    const { resolution } = preferences();
    const isPaused = from !== null;
    const wish = { resolution, width: preparedWidth, known: memory.known, refreshHz: refreshHz(), isPaused };
    const before = picture.height;
    const measured = await picture.prepare(wish);
    if (picture.height !== before) frames.settle();
    // A hidden page or a removed canvas ends the start, and what was measured there is wrong
    if (measured && mine === run) memory.keep(measured);
    return true;
  }

  function pause(cause: PauseCause) {
    playback?.pause(cause);
    if (!isLoading) return;
    stop();
    if (from !== null) showPaused(pauseTexts[cause]);
    else show({ text: "Ready.", begin: "Play" });
  }

  /** `begin` is where the song begins, or where it was paused. It then plays from `start`, a little earlier. */
  function follow(current: Playback, now: Attempt, { begin, start }: Places, { loaded, playable }: Ready) {
    now.start(begin, corrections(), held());
    if (start === null) frames.beginSong();
    frames.restart();
    picture?.restart();
    const { stars, beats } = playable;
    const length = Math.max(current.seconds, now.end);
    const frame = (stamp: number | null) => {
      if (playback !== current) return;
      const started = performance.now();
      const time = current.update(started);
      if (time === null) return;
      toHeard = time * 1000 - started;
      now.update(time);
      if (time >= length) {
        stop();
        release();
        now.finish();
        show({ text: "The song is over.", results: close("To the end"), begin: "Play" });
        return;
      }
      const { notes, verdicts, shownAt } = now;
      const scene = {
        seconds: now.drawn(start === null ? time : goBack(time, begin, start)),
        notes,
        verdicts,
        shownAt,
        held: held(),
        stars,
        beats,
        continued: now.continued,
      };
      const change = picture?.draw(scene, stamp);
      if (change) {
        memory.keep({ width: preparedWidth, height: change.to });
        if (changes.length < changeLimit) changes.push(change);
        else changesLeft++;
      }
      const { damaged } = loaded;
      damagedFiles = damaged;
      const note = damaged ? ` ${damaged} damaged audio ${damaged === 1 ? "file is" : "files are"} silent.` : "";
      const left = Math.min(countdown, Math.ceil(begin - time));
      const place = left > 0 ? `${start === null ? "Starts" : "Goes on"} in ${left}...` : clockText(time);
      const text = `${place} of ${clockText(length)}.${note}`;
      const next = score();
      const isSame = next?.combo === view.score?.combo && next?.hits === view.score?.hits;
      if (text !== view.text || !isSame || next?.misses !== view.score?.misses) {
        show({ text, score: next, hasPicture: true, canPause: true, canEnd: true });
      }
      if (stamp !== null) frames.add(stamp, performance.now() - started);
      if (change) frames.settle(); // After the last frame that was drawn at the old size
      requestAnimationFrame(frame);
    };
    frame(null);
  }

  function noOutput() {
    starts.failed++;
    show({ text: noOutputText, begin: "Try again", canEnd: true });
  }

  async function begin() {
    if (!chosen || !view.begin) return;
    let output: Output;
    try {
      output = openOutput(); // Before anything else, or Safari stays silent (F-9)
    } catch {
      noOutput();
      return;
    }
    stop();
    const mine = run;
    isLoading = true;
    const { context } = output;
    showBusy("Loading the sound...");
    if (chosen.rate !== context.sampleRate) {
      release(); // Another sound device can have another rate, also in the middle of a song (F-11)
      chosen.rate = context.sampleRate;
    }
    if (!chosen.sound) {
      const asked = performance.now();
      chosen.sound = load(chosen, context.sampleRate, delays);
      chosen.sound.then(
        () => {
          loading.last = performance.now() - asked;
          loading.longest = Math.max(loading.longest, loading.last);
        },
        () => {}, // Handled below
      );
    }
    const sound = chosen.sound.then(
      (value) => value,
      (reason: unknown) => reason,
    );
    const startedMs = await output.started;
    if (startedMs !== null) {
      starts.last = startedMs;
      starts.longest = Math.max(starts.longest, startedMs);
    }
    let loaded = startedMs === null ? null : await sound;
    if (isLoaded(loaded) && loaded.sound.pieces) {
      await preparePieces(context).catch(() => {
        loaded = new PlayError("The game could not load the part that plays the sound. Load the page again.");
      });
    }
    if (mine === run && isLoaded(loaded)) {
      showBusy("Preparing the picture...");
      preparing = preparing.then(() => preparePicture(mine)); // One after the other, or they would measure each other
      if (!(await preparing)) loaded = new PlayError(noPictureText);
      await catchUp(context);
    }
    if (mine !== run) {
      closeOutput(context);
      return;
    }
    isLoading = false;
    if (loaded === null || context.state !== "running") {
      closeOutput(context);
      noOutput();
      return;
    }
    if (!isLoaded(loaded)) {
      closeOutput(context);
      release();
      if (!(loaded instanceof PlayError)) throw loaded;
      show({ text: loaded.message, begin: "Try again", canEnd: true });
      return;
    }
    const { sound: ready } = loaded;
    damagedFiles = loaded.damaged;
    kinds = {
      pieces: ready.pieces?.seconds.filter((each) => each !== null).length ?? 0,
      whole: ready.whole.length,
    };
    attempt ??= createAttempt(chosen.playable.notes, chosen.playable.offsetMs);
    const begin = from ?? attempt.begin;
    volume = new GainNode(context, { gain: toGain(preferences().volume) });
    volume.connect(context.destination);
    const start = begin > attempt.begin ? backTo : null;
    const played = start === null ? { from: begin } : { from: start, lead: glideSeconds };
    playback = startPlayback({ context, sound: ready, ...played, error, delay, faults, onPause, to: volume });
    if (document.hidden) playback.pause("the page was hidden");
    else follow(playback, attempt, { begin, start }, { loaded, playable: chosen.playable });
  }

  addEventListener("blur", () => {
    unfocusedAt = performance.now();
  });
  addEventListener("focus", () => {
    unfocusedAt = null;
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) playback?.pause("the page was hidden");
  });

  return {
    get view() {
      return view;
    },
    /** Takes over the volume at once, also in the middle of a song. */
    changeVolume() {
      volume?.gain.setTargetAtTime(toGain(preferences().volume), volume.context.currentTime, volumeSettles);
    },
    /** Makes the song ready, but loads only what the output needs to know (F-11). */
    async choose(song: { title: string; files: readonly File[]; notes: Promise<Playable | string> } | null) {
      stop();
      release();
      close("Ended early");
      chosen = null;
      view = nothing;
      if (!song) {
        onView(view);
        return;
      }
      const mine = run;
      view = { ...nothing, title: song.title };
      show({ text: "Reading the song..." });
      try {
        const infos = await Promise.all(song.files.map(async (file) => ({ file, info: await readStemInfo(file) })));
        const playable = await song.notes;
        if (mine !== run) return;
        if (typeof playable === "string") {
          show({ text: playable });
          return;
        }
        const sources = infos.flatMap(({ file, info }) => (info ? { file, info } : []));
        if (!sources.length) {
          show({ text: silentText });
          return;
        }
        const unknown = infos.length - sources.length;
        chosen = { title: song.title, sources, unknown, rate: null, sound: null, playable };
        show({ text: "Ready.", begin: "Play" });
      } catch (reason) {
        if (!isGone(reason)) throw reason;
        if (mine === run) show({ text: goneText });
      }
    },
    begin: () => void begin(),
    pause,
    end() {
      stop();
      release();
      const isPlayed = attempt !== null && attempt.verdicts.length > 0;
      const results = close("Ended early");
      show({ text: "Ready.", results: isPlayed ? results : [], begin: "Play" });
    },
    /** A press counts at the time when it happened, also if it arrives late (F-22). */
    press(action: Action, isKeyboard: boolean) {
      if (action.kind === "pause" || !attempt || toHeard === null) return;
      const needsNoStrum = isKeyboard && preferences().optionalStrumming;
      attempt.press(action.kind === "strum" ? action : { ...action, needsNoStrum }, (action.time + toHeard) / 1000);
    },
    canvas(canvas: HTMLCanvasElement | null) {
      if (canvas === place) return;
      picture?.dispose();
      picture = null;
      place = canvas;
    },
    /** The lines of the report (F-35), by topic. */
    lines(refreshHz: number | null) {
      const ms = (value: number, digits = 0) => `${value.toFixed(digits)} ms`;
      const clock = error.result();
      const { facts } = delay;
      const drawn = frames.result(refreshHz);
      const judged = frames.judged();
      const times = (each: { median: number; p99: number; longest: number }) => {
        return `median ${ms(each.median, 2)}, 99% below ${ms(each.p99, 2)}, longest ${ms(each.longest, 2)}`;
      };
      return {
        Audio: [
          `Decoder delays: ${measured ? `${measured.untaggedMp3} samples for MP3 without a tag, ${measured.vorbis} for Vorbis, ${measured.mp3InPieces ?? "unknown"} for MP3 in pieces` : "not measured"}`,
          `Sample rate: ${chosen?.rate ? `${chosen.rate} Hz` : "no song played"}`,
          `Files of the last song: ${kinds ? `${kinds.pieces} decoded in pieces, ${kinds.whole} as a whole` : "none played"}`,
          `Damaged files of the last song: ${damagedFiles}`,
          `Late pieces: ${faults.late}, missing samples: ${faults.missing}`,
          `Time until the files were ready: ${loading.longest ? `${ms(loading.last)}, longest ${ms(loading.longest)}` : "never loaded"}`,
          `Time until the sound started: ${starts.longest ? `${ms(starts.last)}, longest ${ms(starts.longest)}` : "never started"}`,
          `Starts that failed: ${starts.failed}`,
          `Time until the sound was closed: ${closing.longest ? `${ms(closing.last)}, longest ${ms(closing.longest)}` : "never closed"}`,
          ...(facts
            ? [
                `Reported output delay: ${ms(facts.lowest, 1)} to ${ms(facts.highest, 1)}, now ${ms(facts.kept, 1)}`,
                `Lasting changes of it: ${facts.changes.length + facts.left}`,
                ...facts.changes.map((change) => `  ${ms(change.from, 1)} to ${ms(change.to, 1)}`),
                ...(facts.left ? [`  ${facts.left} more were left out`] : []),
              ]
            : []),
        ],
        "Song clock": [
          clock
            ? `Error: median ${ms(clock.medianMs, 2)}, 99% below ${ms(clock.p99Ms, 2)}, longest ${ms(clock.longestMs, 2)}, ${clock.readings} readings`
            : "Not used yet",
        ],
        Pauses: [
          `Pauses: ${pauses.length + pausesLeft}`,
          ...pauses.map(({ cause, at, jumpMs, unfocusedMs }) => {
            const jump = jumpMs === null ? "" : ` by ${ms(jumpMs, 1)}`;
            const focus = unfocusedMs === null ? "" : `, ${ms(unfocusedMs)} after it lost the focus`;
            return `  At ${at.toFixed(1)} s: ${cause}${jump}${focus}`;
          }),
          ...(pausesLeft ? [`  ${pausesLeft} more were left out`] : []),
        ],
        Picture: drawn
          ? [
              `Drawing: ${place && picture ? `${place.width} x ${place.height}` : "not shown now"}, resolution: ${preferences().resolution}`,
              `Frames: ${drawn.gap.count}, ${drawn.perSecond.toFixed(1)} per second`,
              `Time between frames: ${times(drawn.gap)}`,
              `Missed frames: ${drawn.missed}`,
              ...(judged
                ? [
                    `Last song, since its last change of resolution: ${judged.seconds.toFixed(1)} s, ${judged.perSecond.toFixed(1)} frames per second, 99% below ${ms(judged.p99, 2)}`,
                    `  Longer than 25 ms: ${judged.late}, ${judged.latePerMinute.toFixed(1)} in a minute`,
                    `  Longest in the first two seconds after a start: ${ms(judged.longestAtStart, 1)}`,
                  ]
                : []),
              `Work of the game in a frame: ${times(drawn.work)}`,
              `Measured to choose it: ${picture?.times.map(({ height, ms: each }) => `${height} lines ${ms(each, 2)}`).join(", ") || "nothing in this session"}`,
              `Changes of resolution: ${changes.length + changesLeft}`,
              ...changes.map(({ seconds, from, to }) => `  At ${seconds.toFixed(1)} s: ${from} to ${to}`),
              ...(changesLeft ? [`  ${changesLeft} more were left out`] : []),
            ]
          : ["Nothing drawn in a song yet"],
        Hits: hits.lines(attempt),
      };
    },
  };
}
const isLoaded = (value: unknown): value is Loaded => {
  return typeof value === "object" && value !== null && "sound" in value;
};
