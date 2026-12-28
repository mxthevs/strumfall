// Records the raw audio clock at both sample rates in Chromium on Linux, and judges the song clock with two limits for a jump.
// Usage: node run-clock.mjs [seconds] [chromium|firefox] [buffer: interactive, or seconds]
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createSongClock } from "../SPK-008-whole-game/clock.mjs";
import { judgeClock } from "./game/verdict.mjs";

const [seconds = "60", kind = "chromium", latency = "interactive"] = process.argv.slice(2);
const playwright = createRequire(new URL("../SPK-025-tool-skeleton/package.json", import.meta.url))("playwright");
async function record({ rate, seconds, latency }) {
  const audio = new AudioContext({ sampleRate: rate, latencyHint: latency === "interactive" ? latency : Number(latency) });
  const tone = new OscillatorNode(audio, { frequency: 220 });
  tone.connect(new GainNode(audio, { gain: 0.001 })).connect(audio.destination);
  tone.start();
  await audio.resume();
  await new Promise((done) => setTimeout(done, 1500));
  const readings = [], begin = performance.now();
  while (performance.now() - begin < seconds * 1000) { await new Promise(requestAnimationFrame); readings.push([performance.now(), audio.currentTime * 1000]); }
  return { rate: audio.sampleRate, baseLatency: audio.baseLatency, outputLatency: audio.outputLatency, readings };
}
export function replay(readings, jumpMs) {
  const clock = createSongClock({ jumpMs });
  const judged = readings.map(([now, audio]) => [now, audio, clock.update(now, audio)]).filter(([now]) => now - readings[0][0] > 2000);
  return { limitMs: jumpMs, jumps: clock.jumps, ...judgeClock(judged) };
}
const runs = await Promise.all([44100, 48000].map(async (rate) => {
  const browser = await playwright[kind].launch({ args: kind === "chromium" ? ["--autoplay-policy=no-user-gesture-required"] : [], firefoxUserPrefs: { "media.autoplay.default": 0 } });
  try { const page = await browser.newPage(); return await page.evaluate(record, { rate, seconds: Number(seconds), latency }); } finally { await browser.close(); }
}));
for (const { readings, ...run } of runs) {
  const steps = readings.slice(1).map(([, audio], i) => audio - readings[i][1]).filter((step) => step > 0);
  const offsets = readings.map(([now, audio]) => audio - now);
  const gaps = readings.slice(1).map(([now], i) => now - readings[i][0]);
  console.log(JSON.stringify({ kind, ...run, fps: Math.round(1000 * gaps.length / gaps.reduce((a, b) => a + b)), stepsMs: [...new Set(steps.map((step) => step.toFixed(1)))].sort((a, b) => a - b).slice(0, 12), spreadMs: (Math.max(...offsets) - Math.min(...offsets)).toFixed(1) }));
  for (const limit of [4, 12]) console.log("  ", JSON.stringify(replay(readings, limit)));
}
mkdirSync(new URL("results/", import.meta.url), { recursive: true });
writeFileSync(new URL(`results/clock-${kind}-${latency}.json`, import.meta.url), JSON.stringify(runs));
