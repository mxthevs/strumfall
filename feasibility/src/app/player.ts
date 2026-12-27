// Loads the sound of the chosen song and plays it (SPEC-001, F-6 and F-9 to F-16).
import { createClockError } from "../audio/clock-error";
import { type DecoderDelays, measureDecoderDelays } from "../audio/decoder-delays";
import { closeOutput, type Output, openOutput } from "../audio/output";
import { createOutputDelay } from "../audio/output-delay";
import { countdown, type Pause, type PauseCause, type Playback, startPlayback } from "../audio/playback";
import { readStemInfo, type StemInfo } from "../audio/stem-info";
import { decodeStem, type Stem } from "../audio/stems";
import type { PlayView } from "../ui/play-panel";

const pauseLimit = 100; // Pauses that the report lists one by one

type Source = { file: File; info: StemInfo };
type Sound = { stems: Stem[]; damaged: number };
type Chosen = {
  title: string;
  sources: Source[];
  /** Files that are none of the known kinds. */
  unknown: number;
  rate: number;
  sound: Promise<Sound> | null;
};

/** The message is for the player, and holds only our own words. */
class PlayError extends Error {}

const isGone = (error: unknown) => {
  return error instanceof DOMException && ["NotFoundError", "NotReadableError"].includes(error.name);
};
const goneText = "A file of this song could not be opened. Choose the folder again.";
const silentText = "None of this song's audio files can be played. They may be damaged.";

export const noOutputText = "The browser did not start the sound. Check that a sound device is connected.";
const clockText = (seconds: number) => {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};
export const pauseTexts: Record<PauseCause, string> = {
  "the player": "Paused.",
  "the page was hidden": "Paused, because the page was hidden.",
  "the audio clock jumped": "Paused, because the sound was interrupted. Were headphones or speakers changed?",
  "the sound output stopped": "Paused, because the browser stopped the sound.",
  "the sound devices changed": "Paused, because a sound device was connected or removed.",
};

async function decodeAll({ sources, unknown, rate }: Chosen, delays: Promise<DecoderDelays>): Promise<Sound> {
  const measured = await delays.catch(() => {
    // Without them the sound could be 50 ms off, which would look like a mistake of the player
    throw new PlayError("The game could not measure how this browser decodes sound. Load the page again.");
  });
  const results = await Promise.allSettled(sources.map(({ file, info }) => decodeStem(file, info, rate, measured)));
  const stems = results.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
  if (results.some((result) => result.status === "rejected" && isGone(result.reason))) throw new PlayError(goneText);
  if (!stems.length) throw new PlayError(silentText);
  return { stems, damaged: unknown + results.length - stems.length }; // Damaged files are silent (F-6)
}

export function createPlayer(onView: (view: PlayView) => void, onProblem: () => void) {
  const nothing: PlayView = { title: null, text: "", begin: null, canPause: false, canEnd: false };
  let view = nothing;
  let chosen: Chosen | null = null;
  let playback: Playback | null = null;
  let from = 0; // Where the next start begins
  let isLoading = false; // Between Play and the first frame
  let run = 0; // Counts up with every start and stop, so that what was still loading for an earlier one is dropped

  const error = createClockError();
  const delay = createOutputDelay();
  const pauses: Pause[] = [];
  let pausesLeft = 0;
  let measured: DecoderDelays | null = null;
  const starts = { last: 0, longest: 0, failed: 0 };
  let damagedFiles = 0;

  const delays = measureDecoderDelays();
  delays.then(
    (found) => {
      measured = found;
    },
    () => onProblem(),
  );

  function show(next: Partial<PlayView>) {
    const changed = { begin: null, canPause: false, canEnd: false, ...next };
    view = { ...view, ...changed };
    onView(view);
  }
  function onPause(pause: Pause) {
    playback = null;
    from = pause.at;
    if (pauses.length < pauseLimit) pauses.push(pause);
    else pausesLeft++;
    show({ text: `${pauseTexts[pause.cause]} At ${clockText(from)}.`, begin: "Continue", canEnd: true });
  }
  function stop() {
    run++;
    isLoading = false;
    playback?.stop();
    playback = null;
  }

  function follow(current: Playback, damaged: number) {
    const note = damaged ? ` ${damaged} damaged audio ${damaged === 1 ? "file is" : "files are"} silent.` : "";
    const frame = () => {
      if (playback !== current) return;
      const time = current.update(performance.now());
      if (time === null) return;
      if (time >= current.seconds) {
        stop();
        from = 0;
        show({ text: "The song is over.", begin: "Play" });
        return;
      }
      const place = time < from ? `Starts in ${Math.min(countdown, Math.ceil(from - time))}...` : clockText(time);
      const text = `${place} of ${clockText(current.seconds)}.${note}`;
      if (text !== view.text) show({ text, canPause: true, canEnd: true });
      requestAnimationFrame(frame);
    };
    frame();
  }

  function noOutput() {
    starts.failed++;
    show({ text: noOutputText, begin: "Try again", canEnd: true });
  }

  async function begin() {
    if (!chosen || !view.begin) return;
    let output: Output;
    try {
      output = openOutput(chosen.rate); // Before anything else, or Safari stays silent (F-9)
    } catch {
      noOutput();
      return;
    }
    stop();
    const mine = run;
    isLoading = true;
    const { context } = output;
    show({ text: "Loading the sound...", canEnd: true });
    chosen.sound ??= decodeAll(chosen, delays);
    const sound = chosen.sound.then(
      (value) => value,
      (reason: unknown) => reason,
    );
    const startedMs = await output.started;
    if (startedMs !== null) {
      starts.last = startedMs;
      starts.longest = Math.max(starts.longest, startedMs);
    }
    const loaded = startedMs === null ? null : await sound;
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
    if (!isSound(loaded)) {
      closeOutput(context);
      chosen.sound = null;
      if (!(loaded instanceof PlayError)) throw loaded;
      show({ text: loaded.message, begin: "Try again", canEnd: true });
      return;
    }
    damagedFiles = loaded.damaged;
    playback = startPlayback({ context, stems: loaded.stems, from, error, delay, onPause });
    if (document.hidden) playback.pause("the page was hidden");
    else follow(playback, loaded.damaged);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) playback?.pause("the page was hidden");
  });

  return {
    get view() {
      return view;
    },
    /** Makes the song ready, but loads only what the output needs to know (F-11). */
    async choose(song: { title: string; files: readonly File[] } | null) {
      stop();
      from = 0;
      chosen = null;
      view = nothing;
      if (!song) {
        onView(view);
        return;
      }
      const mine = run;
      view = { ...nothing, title: song.title };
      show({ text: "Reading the audio files..." });
      try {
        const infos = await Promise.all(song.files.map(async (file) => ({ file, info: await readStemInfo(file) })));
        if (mine !== run) return;
        const sources = infos.flatMap(({ file, info }) => (info ? { file, info } : []));
        const [first] = sources;
        if (!first) {
          show({ text: silentText });
          return;
        }
        const unknown = infos.length - sources.length;
        chosen = { title: song.title, sources, unknown, rate: first.info.sampleRate, sound: null };
        show({ text: "Ready.", begin: "Play" });
      } catch (reason) {
        if (!isGone(reason)) throw reason;
        if (mine === run) show({ text: goneText });
      }
    },
    begin: () => void begin(),
    pause() {
      playback?.pause("the player");
      if (!isLoading) return;
      stop();
      if (from > 0) show({ text: `Paused. At ${clockText(from)}.`, begin: "Continue", canEnd: true });
      else show({ text: "Ready.", begin: "Play" });
    },
    end() {
      stop();
      from = 0;
      show({ text: "Ready.", begin: "Play" });
    },
    /** The lines of the report (F-35), by topic. */
    lines() {
      const ms = (value: number, digits = 0) => `${value.toFixed(digits)} ms`;
      const clock = error.result();
      const { facts } = delay;
      return {
        Audio: [
          `Decoder delays: ${measured ? `${measured.untaggedMp3} samples for MP3 without a tag, ${measured.vorbis} for Vorbis` : "not measured"}`,
          `Sample rate: ${chosen ? `${chosen.rate} Hz` : "no song chosen"}`,
          `Damaged files of the last song: ${damagedFiles}`,
          `Time until the sound started: ${starts.longest ? `${ms(starts.last)}, longest ${ms(starts.longest)}` : "never started"}`,
          `Starts that failed: ${starts.failed}`,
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
          ...pauses.map(({ cause, at, jumpMs }) => {
            return `  At ${at.toFixed(1)} s: ${cause}${jumpMs === null ? "" : ` by ${ms(jumpMs, 1)}`}`;
          }),
          ...(pausesLeft ? [`  ${pausesLeft} more were left out`] : []),
        ],
      };
    },
  };
}
const isSound = (value: unknown): value is Sound => typeof value === "object" && value !== null && "stems" in value;
