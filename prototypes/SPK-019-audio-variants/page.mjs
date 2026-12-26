import { openStem, trimmed } from "./stems.mjs";
import { findPulses, seconds } from "./signal.mjs";
import { songs, variants } from "./variants.mjs";

const round = (value, digits = 3) => (value === null ? null : Number(value.toFixed(digits)));
const load = async (name) => { const response = await fetch(`audio/${name}`); return response.ok ? new Blob([await response.arrayBuffer()]) : null; };
const joined = (parts) => { const all = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0)); let at = 0; for (const part of parts) { all.set(part, at); at += part.length; } return all; };
function summary(errors) {
  const found = errors.filter((value) => value !== null);
  return { pulses: errors.length, missing: errors.length - found.length, worstMs: found.length ? round(found.reduce((worst, value) => (Math.abs(value) > Math.abs(worst) ? value : worst), 0)) : null };
}

// Rejects instead of waiting forever, so that a report always appears
const within = (seconds, what, promise) => { let timer; return Promise.race([promise, new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(`Gave up after ${seconds} s: ${what}`)), seconds * 1000); })]).finally(() => clearTimeout(timer)); };

// Safari starts sound only shortly after a click, and otherwise resume() stays pending without an error. So both outputs
// start during the click, before anything is awaited, and every song uses them again.
let outputs = null;
function openOutputs() {
  outputs ??= new Map([44100, 48000].map((rate) => { const audio = new AudioContext({ sampleRate: rate }); return [rate, { audio, running: audio.resume() }]; }));
}
async function output(rate) {
  const entry = outputs.get(rate);
  await within(5, "the sound output did not start", entry.running);
  entry.module ??= entry.audio.audioWorklet.addModule("player.worklet.mjs");
  await within(5, "the audio worklet did not load", entry.module);
  return entry.audio;
}
// Whether a new output starts long after the click, which is what the first version of this page relied on
async function soundLongAfterClick() {
  const audio = new AudioContext();
  try { await within(3, "resume() stayed pending", audio.resume()); return audio.state; } catch (error) { return `${error.message} (${audio.state})`; } finally { audio.close().catch(() => {}); }
}

// Part 1: each file decoded in pieces, against the browser's own decoding of the whole file
export async function compareFiles({ cut = true } = {}) {
  const results = [];
  for (const { file: name, slot, rate, channels, tagless } of variants) {
    const file = await load(name);
    if (!file) { results.push({ name, notMade: true }); continue; }
    const result = { name };
    results.push(result);
    try {
      const stem = await openStem(file);
      const parts = [];
      for await (const chunk of trimmed(stem, { cut })) parts.push(chunk);
      const mine = Array.from({ length: channels }, (_, channel) => joined(parts.map((part) => part[channel])));
      result.rateAndChannelsRight = stem.config.sampleRate === rate && stem.config.numberOfChannels === channels;
      result.lengthError = mine[0].length - seconds * rate;
      Object.assign(result, summary(mine.flatMap((samples, channel) => findPulses(samples, rate, slot, channel, { reachMs: 60 }))));
      const whole = await new OfflineAudioContext(channels, 1, rate).decodeAudioData(await file.arrayBuffer());
      result.wholeLengthError = whole.length - seconds * rate;
      result.wholeWorstMs = summary(mine.flatMap((_, channel) => findPulses(whole.getChannelData(channel), rate, slot, channel, { reachMs: 60 }))).worstMs;
      let worst = 0;
      const compared = Math.min(whole.length, mine[0].length);
      mine.forEach((samples, channel) => { const one = whole.getChannelData(channel); for (let i = 0; i < compared; i += 1) worst = Math.max(worst, Math.abs(one[i] - samples[i])); });
      result.largestDifference = Number(worst.toPrecision(3));
      if (!tagless) result.equal = worst <= 0.001 && whole.length === mine[0].length;
    } catch (error) { result.error = `${error.name}: ${error.message}`; }
  }
  return results;
}

// Parts 2 and 3: plays a song through the worker and the worklet, or through the fallback, and looks for the pulses in the output
export async function playSong(title, { fallback = false, cutFallback = true, cut = true, volume = 0.0005, listen = 6 } = {}) {
  const stems = [];
  for (const name of songs[title]) stems.push({ ...variants.find(({ file }) => file === name), blob: await load(name) });
  const present = stems.filter(({ blob }) => blob);
  const rate = present[0].rate;
  const audio = await output(rate);
  const player = new AudioWorkletNode(audio, "player", { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { stems: present.length, record: true } });
  const gain = new GainNode(audio, { gain: volume });
  player.connect(gain).connect(audio.destination);
  const mix = [new Float32Array(listen * rate), new Float32Array(listen * rate)];
  const failures = [];
  let status = null;
  player.port.onmessage = ({ data }) => {
    if (data.block && data.at >= 0 && data.at + 128 <= mix[0].length) data.block.forEach((samples, channel) => mix[channel].set(samples, data.at));
    if (data.missing !== undefined) status = data;
  };
  const startLoading = performance.now();
  let worker = null;
  if (fallback) {
    await Promise.all(present.map(async ({ blob }, stem) => {
      const whole = await new OfflineAudioContext(2, 1, rate).decodeAudioData(await blob.arrayBuffer());
      // Browsers cut the delay of an MP3 file only if its tag states it
      const source = await openStem(blob).catch(() => null);
      const late = cutFallback && source?.kind === "mp3" && !source.tagged ? Math.round((source.skip * rate) / source.config.sampleRate) : 0;
      player.port.postMessage({ stem, from: 0, piece: Array.from({ length: whole.numberOfChannels }, (_, channel) => whole.getChannelData(channel).slice(late)) });
      player.port.postMessage({ stem, ends: whole.length });
    }));
  } else {
    worker = new Worker("decoder.worker.mjs", { type: "module" });
    const { port1, port2 } = new MessageChannel();
    player.port.postMessage({ port: port1 }, [port1]);
    await within(20, "the worker did not decode the first seconds", new Promise((done, fail) => {
      worker.onerror = (event) => fail(new Error(`The worker failed: ${event.message} ${event.filename ?? ""}:${event.lineno ?? ""}`));
      worker.onmessage = ({ data }) => { if (data.ready) done(); else failures.push(data); };
      worker.postMessage({ files: present.map(({ blob }) => blob), rate, port: port2, cut }, [port2]);
    }));
  }
  const readyMs = performance.now() - startLoading;
  // Not on a block border, so that starting inside a block is tested too
  const start = Math.ceil((audio.currentTime + 0.3) * rate) + 37;
  player.port.postMessage({ start });
  const until = async (ready, step) => { while (!ready()) await new Promise((done) => setTimeout(done, step)); };
  const deadline = performance.now() + (listen + 10) * 1000;
  await until(() => audio.currentTime >= start / rate + listen + 0.2 || performance.now() > deadline, 50);
  const played = audio.currentTime - start / rate;
  player.port.postMessage({ status: true });
  const answered = performance.now() + 3000;
  await until(() => status || performance.now() > answered, 10);
  player.port.postMessage({ stop: true });
  player.disconnect();
  worker?.terminate();
  if (!status || played < listen) throw new Error(`The output stopped after ${played.toFixed(1)} s (${audio.state})`);
  return {
    title, fallback, contextRate: rate, readyMs: Math.round(readyMs), missingSamples: status.missing, latePieces: status.late, failures,
    stems: present.map(({ file, slot, channels }) => ({ file, ...summary([0, 1].flatMap((channel) => findPulses(mix[channel], rate, slot, channels === 1 ? 0 : channel, { until: listen }))) })),
  };
}

const passed = (song) => song.missingSamples === 0 && song.failures.length === 0 && song.stems.every(({ missing, worstMs, pulses }) => pulses > 0 && missing === 0 && Math.abs(worstMs) <= 1);
export async function runAll(options = {}, tell = () => {}, save = () => {}) {
  openOutputs();
  const report = { userAgent: navigator.userAgent, isolated: crossOriginIsolated, date: new Date().toISOString() };
  tell("Decoding the files...");
  report.files = await compareFiles(options);
  await save(report);
  report.songs = [];
  const play = async (title, fallback) => {
    tell(`Playing "${title}"${fallback ? " without decoding in pieces" : ""}...`);
    try { const song = await playSong(title, { ...options, fallback }); report.songs.push({ passed: passed(song), ...song }); } catch (error) { report.songs.push({ passed: false, title, fallback, error: `${error.name}: ${error.message}` }); }
    await save(report);
  };
  const runs = [false, true].flatMap((fallback) => Object.keys(songs).map((title) => [title, fallback]));
  if (options.together) await Promise.all(runs.map((run) => play(...run)));
  else for (const run of runs) await play(...run);
  report.songs.sort((a, b) => a.fallback - b.fallback || a.title.localeCompare(b.title));
  report.laterSound = await soundLongAfterClick();
  return report;
}
window.runAll = runAll;

const status = document.getElementById("status");
document.getElementById("start").onclick = async ({ target }) => {
  target.disabled = true;
  const agent = navigator.userAgent;
  const name = /Edg/.test(agent) ? "edge" : /Chrome/.test(agent) ? "chrome" : /Firefox/.test(agent) ? "firefox" : "safari";
  let saved = false;
  const save = async (report) => {
    document.getElementById("report").textContent = JSON.stringify(report, null, 1);
    saved = await fetch(`/report/SPK-019-audio-variants/${name}`, { method: "PUT", body: JSON.stringify(report) }).then(({ ok }) => ok, () => false);
  };
  const report = await runAll({ volume: 0.3 }, (message) => { status.textContent = message; }, save);
  await save(report);
  status.textContent = saved ? "Finished. The report is saved." : "Finished, but the report was not saved. Copy the text below.";
};
