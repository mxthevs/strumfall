import { available, choose } from "./adapt.mjs";
import { createGame } from "./built/game.mjs";

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const short = query.has("short"); // For testing the page itself
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const nextFrame = () => new Promise(requestAnimationFrame);
const digits = (value, count = 2) => Number(value.toFixed(count));
const at = (values, share) => { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))]; };
const browser = /Edg/.test(navigator.userAgent) ? "edge" : /Chrome/.test(navigator.userAgent) ? "chrome" : /Firefox/.test(navigator.userAgent) ? "firefox" : "safari";
// The smallest step of the timer. It is coarser on a hosted page, which is not isolated
function timerStep() { let least = Infinity, last = performance.now(); const end = last + 100; while (last < end) { const now = performance.now(); if (now > last) least = Math.min(least, now - last); last = now; } return Number(least.toFixed(4)); }
// Without input, the screen would go dark. The host may refuse this, so the report says what happened
async function keepAwake() { try { await navigator.wakeLock.request("screen"); return true; } catch (error) { return error.name; } }
export const report = { id: `highway-${new Date().toISOString().replace(/[:.]/g, "-")}-${browser}`, browser, userAgent: navigator.userAgent, isolated: globalThis.crossOriginIsolated, date: new Date().toISOString(), short, screen: [screen.width, screen.height, devicePixelRatio] };
// Saves beside the page when it is hosted, and through the local server otherwise
let found = null;
const database = () => found ??= Promise.race([Promise.resolve(globalThis.claude?.use?.("db") ?? null), wait(10000).then(() => null)]).catch(() => null);
export const save = async () => {
  $("report").textContent = JSON.stringify(report, null, 1);
  const db = await database();
  if (db) report.saved = await db.doc(`runs/${report.id}`).set(JSON.parse(JSON.stringify(report))).then(() => true, (error) => { report.saveError = String(error.code ?? error.name); return false; });
  else report.saved = await fetch(`/report/SPK-022-adaptive-resolution/${short ? "short-" : ""}${browser}${query.has("seamless") ? "-seamless" : ""}`, { method: "PUT", body: JSON.stringify(report) }).then(({ ok }) => ok, () => false);
};

// Every song gets a new canvas and graphics context, so that no shader is left from the one before
let current = null;
export function newGame({ early }) {
  current?.stop();
  current?.highway.renderer.dispose();
  current?.highway.renderer.forceContextLoss();
  $("stage").innerHTML = `<canvas></canvas><div data-hud="panel"></div><div class="hud"><i data-hud="progress"></i><div data-hud="score"></div><div data-hud="streak"></div>${[0, 1, 2, 3, 4].map((i) => `<span data-hud="star${i}"></span>`).join("")}<canvas data-hud="pick"></canvas></div><div data-hud="message"></div>`;
  current = createGame($("stage"), { early });
  return current;
}
export const longest = () => Number(query.get("width")) || Math.round($("stage").clientWidth * devicePixelRatio);
// Draws every effect once, at the resolution of the song, and waits until the graphics chip is done
export function prepare(game, size) {
  game.highway.resize(...size);
  for (const moment of ["well", "star", "fail", "open", "combo"]) { game.moment(moment); for (let i = 0; i < 40; i += 1) { game.step(1 / 30); if (i % 4 === 0) game.render(); } }
  finish(game);
}
function finish(game) { const gl = game.highway.renderer.getContext(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
// Milliseconds per frame without waiting for the display
export async function fullSpeed(game, ms) {
  const times = [];
  const begin = performance.now();
  let batch = 4;
  finish(game);
  while (performance.now() - begin < ms) {
    const before = performance.now();
    for (let i = 0; i < batch; i += 1) { game.step(1 / 120); game.render(); }
    finish(game);
    const took = performance.now() - before;
    times.push(took / batch);
    batch = Math.max(2, Math.min(30, Math.round((60 * batch) / took))); // About 60 ms, because waiting for the chip costs time itself
    await wait(0);
  }
  return at(times.length > 2 ? times.slice(1) : times, 0.5);
}
// Runs the song on the display's own rhythm. onFrame(seconds) may change something
async function watch(game, seconds, onFrame = () => {}) {
  const gaps = [];
  let hidden = document.hidden;
  const begin = performance.now();
  let last = null;
  game.start();
  for (let now = await nextFrame(); now - begin < seconds * 1000; now = await nextFrame()) {
    if (last !== null) gaps.push([now - begin, now - last]);
    last = now;
    hidden ||= document.hidden;
    onFrame((now - begin) / 1000);
  }
  game.stop();
  return { gaps, hidden };
}
const summary = ({ gaps, hidden }) => {
  const only = gaps.map(([, gap]) => gap);
  const total = only.reduce((sum, gap) => sum + gap, 0);
  return { fps: digits((1000 * only.length) / total), latePercent: digits((100 * only.filter((gap) => gap > 25).length) / only.length, 3), longestMs: digits(Math.max(...only), 1), over50: gaps.filter(([, gap]) => gap > 50).map(([time, gap]) => ({ atSecond: digits(time / 1000, 1), ms: digits(gap, 1) })), hidden };
};

export async function chooseSize(game) {
  const choices = available(longest());
  const result = await choose({ choices, measure: async (size, ms) => { game.highway.resize(...size); return fullSpeed(game, ms); } });
  game.highway.resize(...result.size);
  return result;
}

// Part 1: 20 changes during play
async function changes(game, chosen) {
  const choices = available(longest());
  const top = choices.indexOf(chosen);
  const allowed = choices.slice(0, top + 1); // Larger sizes would be slow by themselves
  const list = [];
  let index = top;
  let next = 2;
  game.moment("star");
  const { gaps, hidden } = await watch(game, 2 + 20 * 0.7 + 1, (second) => {
    if (second < next || list.length >= 20 || allowed.length < 2) return;
    next += 0.7;
    index = index === 0 ? allowed.length - 1 : index - 1; // Down step by step, then up in one go
    const before = performance.now();
    game.highway.resize(...allowed[index]);
    list.push({ second, height: allowed[index][1], callMs: digits(performance.now() - before) });
  });
  for (const change of list) change.longestGapMs = digits(Math.max(...gaps.filter(([time]) => time >= change.second * 1000 && time < change.second * 1000 + 500).map(([, gap]) => gap)), 1);
  game.highway.resize(...chosen);
  return { count: list.length, longestGapMs: Math.max(...list.map(({ longestGapMs }) => longestGapMs)), ok: list.length === 20 && list.every(({ longestGapMs }) => longestGapMs <= 34), usualGapMs: digits(at(gaps.map(([, gap]) => gap), 0.5)), hidden, list };
}

// Whether a person sees a change. They press the space bar when they notice one
async function visible(game, chosen) {
  const choices = available(longest());
  const top = choices.indexOf(chosen);
  const list = [];
  const presses = [];
  const press = (event) => { if (event.code === "Space") { event.preventDefault(); presses.push(performance.now()); } };
  addEventListener("keydown", press);
  const plan = [top - 1, top, top - 2, top].filter((index) => index >= 0 && index < choices.length).map((index, i) => ({ index, at: 5 + i * 8 + Math.random() * 4 }));
  game.moment("well");
  const begin = performance.now();
  await watch(game, short ? 8 : 40, (second) => { const due = plan[list.length]; if (due && second >= due.at) { game.highway.resize(...choices[due.index]); list.push({ height: choices[due.index][1], second: digits(second) }); } });
  removeEventListener("keydown", press);
  game.highway.resize(...chosen);
  return { startedAt: chosen[1], changes: list, pressedAt: presses.map((time) => digits((time - begin) / 1000)) };
}

// What each part of the look costs, at the chosen resolution, in turns so that slow changes of the computer do not favor one
async function costs(game, size) {
  const { composer, bloom, smooth, wall, neck, dots } = game.highway;
  const fxaa = composer.passes.at(-1);
  const samples = (count) => () => { smooth.samples = count; smooth.dispose(); };
  const parts = {
    everything: [() => {}, () => {}],
    "without bloom": [() => { bloom.enabled = false; }, () => { bloom.enabled = true; }],
    "without FXAA": [() => { fxaa.enabled = false; }, () => { fxaa.enabled = true; }],
    "without multisampling": [samples(0), samples(4)],
    "without stage lights": [() => { wall.visible = false; }, () => { wall.visible = true; }],
    "plain neck": [() => { game.highway.setPattern("none"); }, () => { game.highway.setPattern("thorns"); }],
    "without neck": [() => { neck.visible = false; }, () => { neck.visible = true; }],
    "without sparks": [() => { dots.visible = false; }, () => { dots.visible = true; }],
    "without bloom, FXAA, and multisampling": [() => { bloom.enabled = false; fxaa.enabled = false; samples(0)(); }, () => { bloom.enabled = true; fxaa.enabled = true; samples(4)(); }],
  };
  game.highway.setPattern("thorns");
  game.highway.resize(...size);
  const times = Object.fromEntries(Object.keys(parts).map((name) => [name, []]));
  // Each round starts with another part, and everything runs once before the first, because the chip is slow after a pause
  const list = Object.entries(parts);
  game.moment("star");
  await fullSpeed(game, 600);
  for (let round = 0; round < (short ? 3 : 9); round += 1) for (let i = 0; i < list.length; i += 1) {
    const [name, [off, on]] = list[(i + round * (short ? 3 : 1)) % list.length];
     game.moment("star"); off(); await fullSpeed(game, 60); times[name].push(await fullSpeed(game, short ? 150 : 250)); on();
  }
  return Object.fromEntries(Object.entries(times).map(([name, values]) => [name, { ms: digits(at(values, 0.5)), smallest: digits(Math.min(...values)), largest: digits(Math.max(...values)) }]));
}

export async function run() {
  const songSeconds = short ? 5 : 180;
  const tell = (text) => { $("over").textContent = text; };
  let game = newGame({ early: true });
  await nextFrame();
  prepare(game, available(longest())[0]);
  report.canvasWidth = longest();
  const info = game.highway.renderer.getContext().getExtension("WEBGL_debug_renderer_info");
  report.graphics = game.highway.renderer.getContext().getParameter(info ? info.UNMASKED_RENDERER_WEBGL : 0x1f01);
  tell("Measuring...");
  report.choice = await chooseSize(game);
  const { size } = report.choice;
  prepare(game, size);
  tell("Press the space bar whenever the picture becomes sharper or softer.");
  report.visible = await visible(game, size);
  tell("Thank you. The rest runs alone.");
  await save();
  report.changes = await changes(game, size);
  report.costs = { height: size[1], ...(await costs(game, size)) };
  await save();
  report.songs = [];
  // Cold songs first and between the prepared ones, so that neither kind has the warmer computer
  for (const [i, prepared] of (short ? [false, true] : [false, true, true, false, true, true, false, true]).entries()) {
    tell(`Song ${i + 1} of ${short ? 2 : 8}`);
    game = newGame({ early: prepared });
    let choice = null;
    if (prepared) { prepare(game, available(longest())[0]); choice = await chooseSize(game); prepare(game, choice.size); } else game.highway.resize(...size);
    game.moment("well");
    await wait(300);
    const result = summary(await watch(game, prepared ? songSeconds : Math.min(60, songSeconds)));
    report.songs.push({ prepared, height: (choice?.size ?? size)[1], choiceTookMs: choice?.tookMs, tried: choice?.tried, ...result });
    await save();
  }
  report.finished = true;
  await save();
  tell("");
  return report;
}
globalThis.run = run;
if (query.has("seamless")) import("./seamless.mjs"); // Not awaited, because it imports this file
// First of all, because the browser allows it only right after the click. Without it, the drawing would be small and the test worthless
async function fillScreen(button) {
  try { await ($("frame").requestFullscreen?.() ?? $("frame").webkitRequestFullscreen?.()); report.fullscreen = true; return true; }
  catch (error) { report.fullscreen = false; report.fullscreenError = `${error.name}: ${error.message}`; button.disabled = false; $("report").textContent = JSON.stringify(report, null, 1); $("status").textContent = "Full screen did not start, so the test did not run. Press Start again."; return false; }
}
$("start").onclick = async ({ target }) => {
  target.disabled = true;
  if (!(await fillScreen(target))) return;
  report.timerStepMs = timerStep();
  report.awake = await keepAwake();
  await wait(1500);
  try { await (query.has("seamless") ? globalThis.seamless : run)(); $("task").textContent = "Finished. Thank you."; } catch (error) { report.error = `${error.name}: ${error.message}`; await save(); $("task").textContent = `Stopped: ${error.message}`; }
  document.exitFullscreen?.().catch(() => {});
  $("status").textContent = report.saved ? "The report is saved." : "The report was not saved. Copy the text below.";
  if (!report.saved) document.querySelector("details").open = true;
};
