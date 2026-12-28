import { available, choose } from "./built/adapt.mjs";
import { createSongClock } from "./built/clock.mjs";
import { createGame } from "./built/game.mjs";
import { createJudge, denseChart, presses } from "./chart.mjs";
import { judgeClock, judgeFrames, judgeMemory, spread } from "./verdict.mjs";

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const seconds = Number(query.get("seconds")) || 300;
const fault = query.get("fault"); // late, busy, clock, or leak: proves that the test notices
const volume = Number(query.get("volume")) || 0.1; // Never zero: Chromium turns a silent output off, and the clock jumps (SPK-008)
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const nextFrame = () => new Promise(requestAnimationFrame);
const within = (limit, what, promise) => { let timer; return Promise.race([promise, new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(`Gave up after ${limit} s: ${what}`)), limit * 1000); })]).finally(() => clearTimeout(timer)); };
const agent = navigator.userAgent;
const browser = /Edg/.test(agent) ? "edge" : /Chrome/.test(agent) ? "chrome" : /Firefox/.test(agent) ? "firefox" : "safari";
const formats = { vorbis: { rate: 44100, extension: "ogg" }, opus: { rate: 48000, extension: "opus" } };
const report = { id: `game-${new Date().toISOString().replace(/[:.]/g, "-")}-${browser}`, test: "whole game", browser, userAgent: agent, isolated: globalThis.crossOriginIsolated, cores: navigator.hardwareConcurrency, screen: [screen.width, screen.height, devicePixelRatio], seconds, fault, songs: [] };

// The smallest step of the timer. It is coarser on a hosted page, which is not isolated
function timerStep() { let least = Infinity, last = performance.now(); const end = last + 100; while (last < end) { const now = performance.now(); if (now > last) least = Math.min(least, now - last); last = now; } return Number(least.toFixed(4)); }
// Without input, the screen would go dark. The host may refuse this, so the report says what happened
async function keepAwake() { try { await navigator.wakeLock.request("screen"); return true; } catch (error) { return error.name; } }
// Saves beside the page when it is hosted, and through the local server otherwise
let found = null;
const database = () => found ??= Promise.race([Promise.resolve(globalThis.claude?.use?.("db") ?? null), wait(10000).then(() => null)]).catch(() => null);
async function save() {
  $("report").textContent = JSON.stringify(report, null, 1);
  const db = await database();
  try {
    if (db) { await db.doc(`runs/${report.id}`).set(JSON.parse(JSON.stringify(report))); report.saved = true; }
    else report.saved = (await fetch(`/report/SPK-018-minimum-pc/${query.get("label") ?? ""}${seconds < 300 ? "short-" : ""}game-${browser}`, { method: "PUT", body: JSON.stringify(report) })).ok;
  } catch (error) { report.saved = false; report.saveError = error.name; }
}

// Sound outputs start during the click, because Safari allows it only then (SPK-019)
let outputs = null;
function openOutputs() {
  outputs ??= Object.fromEntries(Object.entries(formats).map(([name, { rate }]) => { const audio = new AudioContext({ sampleRate: rate, latencyHint: "interactive" }); return [name, { audio, running: audio.resume() }]; }));
}

const notes = denseChart();
let judge = createJudge(notes);
let game = null;
function finish() { const gl = game.highway.renderer.getContext(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
// Draws every effect once at the resolution of the song (SPK-022)
function prepare(size) {
  game.highway.resize(...size);
  for (const moment of ["well", "star", "fail", "combo"]) { game.moment(moment); for (let i = 0; i < 40; i += 1) { game.step(1 / 30); if (i % 4 === 0) game.render(); } }
  finish();
}
async function fullSpeed(size, ms) {
  game.highway.resize(...size);
  const times = [], begin = performance.now();
  let batch = 4;
  finish();
  while (performance.now() - begin < ms) {
    const before = performance.now();
    for (let i = 0; i < batch; i += 1) { game.step(1 / 120); game.render(); }
    finish();
    const took = performance.now() - before;
    times.push(took / batch);
    batch = Math.max(2, Math.min(30, Math.round((60 * batch) / took)));
    await wait(0);
  }
  return spread(times.length > 2 ? times.slice(1) : times).median;
}
async function setUp(height) {
  $("stage").innerHTML = `<canvas></canvas><div data-hud="panel"></div><div class="hud"><i data-hud="progress"></i><div data-hud="score"></div><div data-hud="streak"></div>${[0, 1, 2, 3, 4].map((i) => `<span data-hud="star${i}"></span>`).join("")}<canvas data-hud="pick"></canvas></div><div data-hud="message"></div>`;
  game = createGame($("stage"), { early: true, notes, wasHit: (note, round) => judge.wasHit(note, round) });
  await nextFrame();
  const gl = game.highway.renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info");
  report.graphics = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  const width = Number(query.get("width")) || Math.round($("stage").clientWidth * devicePixelRatio);
  const choices = available(Math.max(1280, width)).filter(([, high]) => high >= 720);
  prepare(choices[0]);
  const { size, ...choice } = height ? { size: [Math.round((height * 16) / 9), height], byHand: true } : await choose({ choices, measure: fullSpeed });
  prepare(size);
  report.drawn = { width: size[0], height: size[1], stageWidth: width, ...choice };
}

const loaded = new Map();
async function playSong(format) {
  const { rate, extension } = formats[format];
  const { audio, running } = outputs[format];
  const begin = performance.now();
  await within(5, "the sound output did not start", running);
  await within(10, "the audio worklet did not load", audio.audioWorklet.addModule("built/player.worklet.mjs"));
  $("over").textContent = "Loading the sound...";
  const files = loaded.get(format) ?? await Promise.all(Array.from({ length: 8 }, async (_, stem) => { const answer = await fetch(`audio/${format}-${stem}.${extension}`); if (!answer.ok) throw new Error(`HTTP ${answer.status} for a stem`); return answer.blob(); }));
  $("over").textContent = "";
  if (query.has("cache")) loaded.set(format, files); // Shows how much of the memory is files of earlier songs
  const loadedMs = performance.now() - begin;
  const player = new AudioWorkletNode(audio, "player", { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { stems: 8, record: false } });
  player.connect(new GainNode(audio, { gain: volume })).connect(audio.destination);
  let status = null;
  const failures = [];
  player.port.onmessage = ({ data }) => { if (data.missing !== undefined) status = data; };
  const worker = new Worker("built/decoder.worker.mjs", { type: "module" });
  const { port1, port2 } = new MessageChannel();
  player.port.postMessage({ port: port1 }, [port1]);
  await within(30, "the worker did not decode the first seconds", new Promise((done, fail) => {
    worker.onerror = (event) => fail(new Error(`The worker failed: ${event.message}`));
    worker.onmessage = ({ data }) => { if (data.ready) done(); else failures.push(data); };
    worker.postMessage({ files, rate, port: port2 }, [port2]);
  }));
  const readyMs = performance.now() - begin;

  judge = createJudge(notes);
  Object.assign(game.state, { time: 0, streak: 0, score: 0, rock: 0.7, star: 0, active: false, struggling: false, missed: 0 });
  game.settle();
  for (const note of notes) { note.done = -1; note.hit = false; }

  // The clock. All times in milliseconds
  const clock = createSongClock();
  const start = Math.ceil((audio.currentTime + 0.5) * rate);
  player.port.postMessage({ start: fault === "late" ? start - 4 * rate : start });
  const startMs = (start / rate) * 1000;
  let known = [performance.now(), -500]; // The last position of the song, and when it was read
  const songTime = (now) => (known[1] + now - known[0]) / 1000;

  // Key presses are real events of the page, made by a timer. The page finds out about them only through its listener
  const held = new Set(), handling = [];
  const keys = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG"];
  const listen = (event) => {
    const lane = keys.indexOf(event.code);
    if (lane >= 0) { if (event.type === "keydown") held.add(lane); else held.delete(lane); }
    else if (event.code === "Enter" && event.type === "keydown") { judge.strum(songTime(event.timeStamp), held); handling.push(performance.now() - event.timeStamp); }
  };
  addEventListener("keydown", listen); addEventListener("keyup", listen);
  const send = (type, code) => dispatchEvent(new KeyboardEvent(type, { code }));
  const list = presses(notes, seconds);
  let sent = 0, timer = null;
  const tick = () => {
    const now = songTime(performance.now());
    for (; sent < list.length && list[sent].at <= now; sent += 1) {
      const wanted = list[sent].lanes;
      for (const lane of [...held]) if (!wanted.includes(lane)) send("keyup", keys[lane]);
      for (const lane of wanted) if (!held.has(lane)) send("keydown", keys[lane]);
      send("keydown", "Enter"); send("keyup", "Enter");
    }
    if (sent < list.length) timer = setTimeout(tick, Math.max(0, Math.min(200, (list[sent].at - now) * 1000)));
  };
  tick();

  const room = Math.ceil((seconds + 2) * 400); // Fixed arrays, so that the test's own records do not look like rising memory
  const columns = Array.from({ length: 5 }, () => new Float64Array(room));
  const playing = performance.now(), startedAt = new Date().toISOString(); // The time of day links a song with a memory log
  let count = 0, hidden = document.hidden, last = null, frames = 0;
  const memory = [];
  globalThis.playing = { format, song: report.songs.length, second: 0 };
  for (;;) {
    const frameTime = await nextFrame();
    const now = performance.now();
    const heard = audio.currentTime * 1000;
    const position = clock.update(now, heard) + (fault === "clock" && frames % 40 < 2 ? 6 : 0);
    known = [now, position - startMs];
    const second = known[1] / 1000;
    if (second >= seconds) break;
    navigator.getGamepads(); // The real game also reads controllers in every frame
    if (fault === "busy" && frames % 30 === 0) while (performance.now() - now < 35);
    if (second > game.state.time) game.step(second - game.state.time);
    game.render();
    hidden ||= document.hidden;
    if (second > 2 && count < room) { if (last !== null) { [frameTime - last, now, heard, position, performance.now() - now].forEach((value, i) => { columns[i][count] = value; }); count += 1; } last = frameTime; }
    if (Math.floor(second) > globalThis.playing.second) { globalThis.playing.second = Math.floor(second); if (fault === "leak") (globalThis.kept ??= []).push(new Uint8Array(2e6).fill(7)); if (globalThis.playing.second % 10 === 0 && performance.memory) memory.push([globalThis.playing.second, performance.memory.usedJSHeapSize / 1e6]); }
    frames += 1;
    if (performance.now() - playing > (seconds + 60) * 1000) throw new Error(`The sound stopped (${audio.state})`);
  }
  clearTimeout(timer);
  removeEventListener("keydown", listen); removeEventListener("keyup", listen);
  status = null;
  player.port.postMessage({ status: true });
  for (let i = 0; i < 300 && !status; i += 1) await wait(10);
  player.port.postMessage({ stop: true });
  player.disconnect(); worker.terminate();
  // An open port with a listener keeps the player and everything the listener can reach, such as the files of the song. --keep leaves it open, as before
  if (!query.has("keep")) { player.port.onmessage = null; player.port.close(); }
  if (!status) throw new Error("The audio worklet did not answer");
  const [gaps, times, audioTimes, positions, script] = columns.map((column) => Array.from(column.subarray(0, count)));
  const sound = { ok: status.late === 0 && status.missing === 0 && !failures.length, latePieces: status.late, missingSamples: status.missing, failures };
  return {
    format, startedAt, hidden, loadedMs: Math.round(loadedMs), readyMs: Math.round(readyMs), frames: judgeFrames(gaps), sound,
    clock: { ...judgeClock(times.map((now, i) => [now, audioTimes[i], positions[i]])), jumpsFollowed: clock.jumps },
    scriptMemory: judgeMemory(memory, seconds), scriptMs: spread(script),
    keys: { strums: judge.strums, hits: judge.hits, handledAfterMs: spread(handling) },
  };
}

export async function run({ height = Number(query.get("height")) || Number($("size").value) || null, only = query.get("format") } = {}) {
  openOutputs();
  $("over").textContent = "Measuring...";
  await setUp(height);
  $("over").textContent = "";
  for (const format of only ? only.split(",") : Object.keys(formats)) {
    try { report.songs.push(await playSong(format)); } catch (error) { report.songs.push({ format, error: `${error.name}: ${error.message}` }); }
    await save();
    await wait(500);
  }
  report.finished = true;
  await save();
  return report;
}
globalThis.run = run;
// First of all, because the browser allows it only right after the click. Without it, the drawing would be small and the test worthless
async function fillScreen(button) {
  try { await ($("frame").requestFullscreen?.() ?? $("frame").webkitRequestFullscreen?.()); report.fullscreen = true; return true; }
  catch (error) { report.fullscreen = false; report.fullscreenError = `${error.name}: ${error.message}`; button.disabled = false; $("report").textContent = JSON.stringify(report, null, 1); $("status").textContent = "Full screen did not start, so the test did not run. Press Start again."; return false; }
}
$("start").onclick = async ({ target }) => {
  target.disabled = true;
  openOutputs();
  if (!(await fillScreen(target))) return;
  report.timerStepMs = timerStep();
  report.awake = await keepAwake();
  await wait(1500);
  try { await run(); $("status").textContent = "Finished. Thank you."; } catch (error) { report.error = `${error.name}: ${error.message}`; await save(); $("status").textContent = `Stopped: ${error.message}`; }
  document.exitFullscreen?.().catch(() => {});
  $("status").textContent += report.saved ? " The report is saved." : " The report was not saved. Copy the text below.";
  if (!report.saved) document.querySelector("details").open = true;
};
// Memory of all browser processes, read outside the page. Keeps only lines of time and megabytes
$("saveMemory").onclick = async () => {
  const lines = $("memory").value.split("\n").map((line) => line.trim()).filter((line) => /^\d{4}-\d\d-\d\dT[\d:]{8}Z \d+ \d+$/.test(line));
  const db = await database();
  try {
    if (!lines.length) throw new Error("no line has the expected form");
    if (!db) throw new Error("this copy of the page cannot save it");
    await db.doc(`memory/${report.id}`).set({ lines });
    $("memoryStatus").textContent = `${lines.length} lines are saved.`;
  } catch (error) { $("memoryStatus").textContent = `Not saved: ${error.message}`; }
};
