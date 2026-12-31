// A made-up player with known delays plays the real calibration (SPEC-010, AC-12). It hears by the clock of the audio
// output, and sees which place of the song each frame shows. Where a note is drawn at that place is judged elsewhere
// (tests/rendering/).
import { LEAD_BEATS } from "../../../src/app/calibration-song";
import { createCalibrator } from "../../../src/app/calibrator";
import { createHighwayPicture } from "../../../src/app/highway-picture";
import type { HighwayMoment } from "../../../src/rendering/highway/highway-state";
import { type PlaySettings, STANDARD_PLAY_SETTINGS } from "../../../src/settings/play-settings";
import { offerChecks, type Result } from "../check-page";

type Delays = { sound: number; display: number; input: number };
const TEMPO = { beats: 8, beatSeconds: 0.4 };
const LIMIT = 5; // Milliseconds (N-2)
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

let onSound = async (_: AudioContext, __: AudioBuffer, ___: number) => {};
const { start } = AudioBufferSourceNode.prototype;
AudioBufferSourceNode.prototype.start = function (when = 0, ...rest) {
  if (this.buffer && this.context instanceof AudioContext) void onSound(this.context, this.buffer, when);
  start.call(this, when, ...rest);
};

/** Where the clicks are in the sound, in seconds. */
function findClicks(buffer: AudioBuffer) {
  const samples = buffer.getChannelData(0);
  const clicks: number[] = [];
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i] ?? 0) < 0.02) continue;
    clicks.push(i / buffer.sampleRate);
    i += buffer.sampleRate * 0.1;
  }
  return clicks;
}
/** By how much the clock of the output is ahead of the page. It moves in steps, and its average is its true place. */
async function measureAhead(context: AudioContext) {
  const until = performance.now() + 1000;
  let sum = 0;
  let readings = 0;
  for (; performance.now() < until; readings++) {
    sum += context.currentTime * 1000 - performance.now();
    await wait(1);
  }
  return sum / readings;
}

async function calibrate({ sound, display, input }: Delays): Promise<Result[]> {
  let settings: PlaySettings = STANDARD_PLAY_SETTINGS;
  const press = async (time: number) => {
    await wait(time - performance.now());
    calibrator.take({ kind: "strum", time }, "guitar");
  };
  onSound = async (context, buffer, when) => {
    const clicks = findClicks(buffer);
    if (!clicks.length) return;
    await wait(1500); // By then the output states its delay, and its clock was read often enough
    const ahead = await measureAhead(context);
    const heard = when * 1000 - ahead + (context.outputLatency || 0) * 1000 + sound;
    for (const click of clicks) void press(heard + click * 1000 + input);
  };
  let last: HighwayMoment["song"] | null = null;
  let next = 0; // The note that the player waits for
  const watch = ({ song, seconds }: HighwayMoment) => {
    if (last !== song) next = 0;
    last = song;
    const note = song.notes[next];
    if (!note || note.seconds - seconds > 0.04) return;
    next++;
    void press(performance.now() + (note.seconds - seconds) * 1000 + display + input);
  };
  const place = document.getElementById("picture");
  const calibrator = createCalibrator({
    settings: () => settings,
    changeSettings: (change) => {
      settings = { ...settings, ...change };
    },
    openPicture() {
      const memory = { known: null, keep() {}, lower() {} };
      const picture = createHighwayPicture({ memory, onProblem() {} });
      place?.replaceChildren(picture.canvas);
      const draw: typeof picture.draw = (moment, frame) => {
        watch(moment);
        picture.draw(moment, frame);
      };
      return { canvas: picture.canvas, prepare: picture.prepare, close: picture.close, draw };
    },
    onChange() {},
    tempo: TEMPO,
  });
  const { actions } = calibrator;
  const results: Result[] = [];
  const judge = async (name: string, wanted: number) => {
    let songs = 0;
    while (calibrator.state?.stage.kind === "ready" && songs < 8) {
      songs++;
      actions.begin();
      while (["preparing", "playing"].includes(calibrator.state?.stage.kind ?? "")) await wait(20);
    }
    const { stage } = calibrator.state ?? {};
    const value = stage?.kind === "result" ? stage.value : Number.NaN;
    results.push({
      passed: Math.abs(value - wanted) <= LIMIT,
      lines: [`${name}: ${value} ms, wanted ${wanted}, after ${songs} songs`, `Stage: ${stage?.kind}`],
    });
    actions.accept();
  };
  actions.open();
  await judge("Sound", sound + input);
  actions.goOnWithPicture();
  await judge("Picture", Math.max(0, display - sound));
  actions.leave();
  return results;
}

offerChecks([
  [`Slow display, ${LEAD_BEATS + TEMPO.beats} beats`, () => calibrate({ sound: 70, display: 95, input: 12 })],
  ["Quick display", () => calibrate({ sound: 40, display: 10, input: 12 })], // The picture must stay at zero
]);
