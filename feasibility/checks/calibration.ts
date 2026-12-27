// A made-up player with known delays plays the real calibration (SPEC-001, AC-15). It knows nothing from the game: it
// hears by the clock of the audio output, and sees what is painted on the canvas.
import { createCalibrator } from "../src/app/calibrator";
import { colors } from "../src/rendering/plain-view";
import { rememberSettings } from "../src/storage/settings-store";

const cases = [
  { sound: 70, display: 95, input: 12 },
  { sound: 40, display: 10, input: 12 }, // The picture must stay at zero
];
const beatSeconds = 0.4;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

let onSound = async (_: AudioContext, __: AudioBuffer, ___: number) => {};
const { start } = AudioBufferSourceNode.prototype;
AudioBufferSourceNode.prototype.start = function (when = 0, ...rest) {
  if (this.buffer && this.context instanceof AudioContext) void onSound(this.context, this.buffer, when);
  start.call(this, when, ...rest);
};
let onBar = (_: number) => {};
let lineAt = 0;
const { fillRect } = CanvasRenderingContext2D.prototype;
CanvasRenderingContext2D.prototype.fillRect = function (x, y, width, height) {
  if (this.fillStyle === colors.open) onBar(y + height / 2);
  if (this.fillStyle === colors.line && width === this.canvas.width) lineAt = y + height / 2;
  fillRect.call(this, x, y, width, height);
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

async function calibrate({ sound, display, input }: (typeof cases)[number]) {
  const press = async (time: number) => {
    await wait(time - performance.now());
    calibrator.strum(time);
  };
  onSound = async (context, buffer, when) => {
    const clicks = findClicks(buffer);
    if (!clicks.length) return;
    await wait(1500); // By then the output states its delay, and its clock was read often enough
    // The clock moves in steps, and its average counts as its true place, as in N-3
    const until = performance.now() + 1000;
    let sum = 0;
    let readings = 0;
    for (; performance.now() < until; readings++) {
      sum += context.currentTime * 1000 - performance.now();
      await wait(1);
    }
    const ahead = sum / readings;
    const heard = when * 1000 - ahead + (context.outputLatency || 0) * 1000 + sound;
    for (const click of clicks) void press(heard + click * 1000 + input);
  };
  let bars: number[] = [];
  let frame = 0;
  let last = -Infinity;
  let speed: number | null = null; // Pixels in a millisecond
  onBar = (y) => {
    bars.push(y);
    if (frame) return;
    // After everything of this frame is painted
    frame = requestAnimationFrame(() => {
      frame = 0;
      bars = [];
    });
    const now = performance.now();
    queueMicrotask(() => {
      const [low, high] = bars.toSorted((a, b) => b - a);
      // Two bars are one beat apart
      if (low !== undefined && high !== undefined) speed = (low - high) / (beatSeconds * 1000);
      const next = bars.filter((each) => each <= lineAt).toSorted((a, b) => b - a)[0];
      if (next === undefined || speed === null) return;
      const time = now + (lineAt - next) / speed;
      if (time - now > 40 || time - last < 100) return;
      last = time;
      void press(time + display + input);
    });
  };
  const calibrator = createCalibrator({
    store: rememberSettings(),
    onView: () => {},
    onStoreFailed: () => {},
    onStart: () => {},
    songRate: () => 44100,
    songs: 3,
    beats: 8,
    beatSeconds,
  });
  calibrator.canvas(document.querySelector("canvas"));
  calibrator.open();
  let songs = 0;
  for (; calibrator.view.step && songs < 8; songs++) {
    calibrator.begin();
    while (calibrator.view.step && !calibrator.view.step.isReady) await wait(20);
  }
  const { sound: s, picture: p } = calibrator.view.values;
  const wanted = { sound: sound + input, picture: Math.max(0, display - sound) };
  const passed = !calibrator.view.step && Math.abs(s - wanted.sound) <= 5 && Math.abs(p - wanted.picture) <= 5;
  const result = `sound ${s} (${wanted.sound}), picture ${p} (${wanted.picture}), ${songs} songs`;
  return `${passed ? "pass" : "FAIL"} ${result}\n${calibrator.lines().join("\n")}\n`;
}

const button = document.querySelector("button");
const status = document.querySelector("[role=status]");
const report = document.querySelector("pre");
if (!button || !status || !report) throw new Error("The page is incomplete");
const index = Number(new URLSearchParams(location.search).get("case") ?? 0);
report.textContent = `${navigator.userAgent}\n`;
button.addEventListener("click", async () => {
  button.disabled = true;
  status.textContent = "Running";
  const [first] = cases;
  report.append(await calibrate(cases[index] ?? first ?? { sound: 0, display: 0, input: 0 }));
  button.disabled = false;
  status.textContent = "Finished";
});
