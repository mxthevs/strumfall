import { drawnTime, judge, median, none, pressTime, spread } from "./calibration.mjs";
import { createSongClock } from "./clock.mjs";
import { readGamepad, readHid, readUsb } from "./readers.mjs";

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const simulated = globalThis.simulated ?? null;
const guitar = { vendorId: 0x1209, productId: 0x2882 };
const browser = /Edg/.test(navigator.userAgent) ? "edge" : /Chrome/.test(navigator.userAgent) ? "chrome" : /Firefox/.test(navigator.userAgent) ? "firefox" : "safari";
const beatMs = simulated?.beatMs ?? 600;
const count = simulated?.beats ?? 24;
const lead = 4; // Beats before the first one that counts
const rate = 48000;
const report = { browser, userAgent: navigator.userAgent, isolated: crossOriginIsolated, date: new Date().toISOString(), beatMs, count };

const say = (text) => { $("now").textContent = text; };
const ask = (...labels) => (simulated ? wait(20).then(() => labels[0]) : new Promise((done) => $("buttons").replaceChildren(...labels.map((label) => { const button = document.createElement("button"); button.textContent = label; button.onclick = () => { button.blur(); $("buttons").replaceChildren(); done(label); }; return button; }))));
async function save(name) {
  $("report").textContent = JSON.stringify(report, null, 1);
  const saved = await fetch(`/report/SPK-020-playable-timing/${simulated ? "simulated-" : ""}${name}`, { method: "PUT", body: JSON.stringify(report) }).then(({ ok }) => ok, () => false);
  $("status").textContent = saved ? "Report saved." : "The report was not saved. Copy the text below.";
}
// Any promise that may never settle, such as resume() in Safari, gets a limit
const within = (ms, what, promise) => Promise.race([promise, wait(ms).then(() => { throw new Error(`Gave up: ${what}`); })]);

// ---- Input: every device gives strums with a time on this page's performance.now() clock
let onStrum = null;
export const strum = (time) => onStrum?.(time);
const strumKeys = new Set(["Space", "Enter", "ArrowDown", "ArrowUp"]);
addEventListener("keydown", (event) => { if (!onStrum || !strumKeys.has(event.code)) return; event.preventDefault(); if (!event.repeat && report.way === "keyboard") strum(event.timeStamp); });
let onAction = null;
const fromAction = ({ control, down, time }) => { onAction?.({ control, down, time }); if (down && control.startsWith("strum")) strum(time); };
async function connect() {
  if (simulated) return "simulated";
  if (await ask("Play with the guitar", "Play with the keyboard") === "Play with the keyboard") return "keyboard";
  say("Press a few frets on the guitar.");
  for (const until = performance.now() + 6000; performance.now() < until; await wait(20)) {
    const pad = [...navigator.getGamepads()].find((one) => one?.buttons.some(({ pressed }) => pressed));
    if (pad) { readGamepad(pad.index, fromAction); return "gamepad"; }
  }
  const way = /Mac/.test(navigator.userAgent) ? "usb" : "hid";
  if (!navigator[way]) { say("This browser cannot read the guitar. The keyboard is used instead."); await ask("Continue"); return "keyboard"; }
  const isGuitar = ({ vendorId, productId }) => vendorId === guitar.vendorId && productId === guitar.productId;
  let device = (await navigator[way].getDevices()).find(isGuitar);
  while (!device) {
    say("Choose the guitar from the browser's list. It can take five seconds to appear.");
    if (await ask("Choose the guitar", "Use the keyboard instead") !== "Choose the guitar") return "keyboard";
    try { const chosen = await navigator[way].requestDevice({ filters: [guitar] }); device = Array.isArray(chosen) ? chosen[0] : chosen; } catch (error) { report.refused = `${error.name}: ${error.message}`; }
  }
  const worker = new Worker("reader.worker.mjs", { type: "module" });
  const failed = await new Promise((done) => {
    worker.onerror = (event) => done(event.message || "The worker did not start");
    worker.onmessage = ({ data }) => { if (data.action) fromAction({ ...data.action, time: data.action.time - performance.timeOrigin }); else done(data.error ?? null); };
    worker.postMessage({ way });
  });
  if (!failed) return `${way} in a worker`;
  report.workerError = failed;
  worker.terminate();
  await (way === "hid" ? readHid : readUsb)(device, fromAction);
  return `${way} on the page`;
}

// ---- Sound: a soft click on every beat over a quiet tone, so that the output is never silent
let audio = null;
async function openAudio() { // Must be called directly in a click
  audio = new AudioContext({ sampleRate: rate, latencyHint: "interactive" });
  await within(5000, "the sound did not start", audio.resume());
  await within(5000, "the audio worklet did not load", audio.audioWorklet.addModule("player.worklet.mjs"));
}
function makeSong(beats, { audible }) {
  const samples = new Float32Array(Math.ceil(((beats.at(-1) + 1500) / 1000) * rate));
  for (let i = 0; i < samples.length; i += 1) samples[i] = (audible ? 0.01 : 0.0002) * Math.sin((2 * Math.PI * 110 * i) / rate);
  if (audible) beats.forEach((beat, n) => { const first = Math.round((beat / 1000) * rate); for (let i = 0; i < 0.05 * rate; i += 1) samples[first + i] += 0.5 * Math.exp(-i / (0.008 * rate)) * Math.sin((2 * Math.PI * (n < lead ? 660 : 990) * i) / rate); });
  return samples;
}
const outputDelay = () => audio.outputLatency || audio.baseLatency || 0;

// ---- Pictures: notes that move down to a line
const canvas = $("lane");
const pen = canvas.getContext("2d");
const travel = 1500; // Milliseconds from the top to the line
const line = 0.85;
function draw(time, beats, visible) {
  const { width, height } = canvas;
  pen.fillStyle = "#101018"; pen.fillRect(0, 0, width, height);
  if (!visible) return;
  pen.fillStyle = "#ffffff"; pen.fillRect(0, line * height - 2, width, 4);
  beats.forEach((beat, n) => { const y = (1 - (beat - time) / travel) * line * height; if (y > -20 && y < height + 20) { pen.fillStyle = n < lead ? "#777788" : "#ffb020"; pen.fillRect(width * 0.2, y - 6, width * 0.6, 12); } });
}

// Plays one song and returns the strums in song time, not yet corrected
async function play({ sound, picture, calibration = none, onTick = () => {}, beats: amount = count }) {
  const beats = Array.from({ length: lead + amount }, (_, i) => 1000 + i * beatMs);
  const samples = makeSong(beats, { audible: sound });
  const start = Math.ceil((audio.currentTime + 0.3) * rate);
  const node = new AudioWorkletNode(audio, "song", { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { samples, start } });
  node.connect(audio.destination);
  const clock = createSongClock();
  const strums = [];
  let offset = null; // Song time minus performance.now()
  const latencies = [];
  const read = () => { const now = performance.now(); const delay = outputDelay(); latencies.push(delay * 1000); offset = clock.update(now, (audio.currentTime - start / rate - delay) * 1000) - now; return now + offset; };
  read();
  onStrum = (time) => strums.push(time + offset);
  simulated?.begin({ beats, sound, picture, songTimeAt: (time) => time + offset });
  let on = true;
  const frame = () => { if (!on) return; const shown = drawnTime(read(), calibration); draw(shown, beats, picture); simulated?.frame(performance.now(), shown); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
  const song = { node, start, position: () => new Promise((done) => { node.port.onmessage = ({ data }) => done((data.frame / rate) * 1000); node.port.postMessage("where"); }) };
  for (const until = beats.at(-1) + 700; read() < until && on; await wait(5)) if (await onTick(song) === "stop") break;
  on = false;
  onStrum = null;
  simulated?.end();
  node.port.postMessage("stop");
  node.disconnect();
  draw(0, [], false);
  return { strums, beats: beats.slice(lead), latency: { smallest: Number(Math.min(...latencies).toFixed(1)), largest: Number(Math.max(...latencies).toFixed(1)) }, jumps: clock.jumps };
}
const modes = {
  sound: { sound: true, picture: false, say: "Sound only: strum on every click. The first four are lower and do not count." },
  picture: { sound: false, picture: true, say: "Pictures only: strum when a note reaches the line. The first four are gray and do not count." },
  both: { sound: true, picture: true, say: "Sound and pictures: strum on every beat. The first four do not count." },
};
async function test(kind, mode, { calibration = none, reach }) {
  for (let attempt = 1; ; attempt += 1) {
    say(modes[mode].say);
    await ask("Start this one");
    await wait(simulated ? 0 : 600);
    const { strums, beats, latency, jumps } = await play({ ...modes[mode], calibration });
    const result = { kind, mode, attempt, ...judge(strums.map((time) => pressTime(time, calibration)), beats, reach), latency, jumps };
    report.tests.push(result);
    await save(report.name);
    if (result.valid || attempt === 3) return result;
    say("Too few strums could be used. Once more, please.");
    await ask("Again");
  }
}

export async function checkTiming() {
  report.way = await connect();
  report.name = `${browser}-${report.way.replaceAll(" ", "-")}`;
  report.tests = [];
  const [sounds, pictures] = [[], []];
  for (let round = 1; round <= 3; round += 1) {
    $("step").textContent = `Calibration ${round} of 3`;
    sounds.push((await test("calibration", "sound", { reach: 250 })).median);
    pictures.push((await test("calibration", "picture", { reach: 250 })).median);
  }
  const measured = { sound: median(sounds), picture: median(pictures) };
  const calibration = simulated?.adjust?.(measured) ?? measured;
  Object.assign(report, { calibration: measured, soundSpread: spread(sounds), pictureSpread: spread(pictures) });
  report.checks = {};
  for (const [i, mode] of ["both", "sound", "picture"].entries()) {
    $("step").textContent = `Check song ${i + 1} of 3`;
    // Part 1 and 2 are refuted only by two attempts in a row
    let result = await test("check", mode, { calibration, reach: 150 });
    const means = [result.mean];
    if (!(Math.abs(result.mean) <= 10)) { result = await test("check", mode, { calibration, reach: 150 }); means.push(result.mean); }
    report.checks[mode] = { ok: Boolean(result.valid) && Math.abs(result.mean) <= 10, means };
  }
  report.steady = report.soundSpread < 10 && report.pictureSpread < 10;
  await save(report.name);
  return report;
}

// Part 4: a song plays while the headphones are unplugged
export async function checkUnplugging() {
  $("step").textContent = "Headphones";
  say("Plug in the wired headphones and put them on. The song plays for up to a minute. Unplug them after about ten seconds, wait until you know whether you still hear it, and press the button.");
  await ask("Start the song");
  const events = [];
  const begin = performance.now();
  const note = (what) => events.push({ at: Math.round(performance.now() - begin), what });
  const changed = () => note("devicechange");
  navigator.mediaDevices?.addEventListener("devicechange", changed);
  audio.onstatechange = () => note(`state ${audio.state}`);
  audio.addEventListener("error", () => note("error"));
  let finished = false;
  if (!simulated) ask("I have unplugged them").then(() => { finished = true; });
  const offsets = []; // Audio clock minus real time
  let lastLatency = null;
  const seen = {};
  let nextLook = 0;
  await play({ ...modes.both, beats: simulated ? 12 : 100, onTick: async (song) => {
    const now = performance.now();
    if (now >= nextLook) {
      nextLook = now + 25;
      offsets.push([Math.round(now - begin), audio.currentTime * 1000 - now]);
      const latency = Math.round(outputDelay() * 1000);
      if (lastLatency !== null && Math.abs(latency - lastLatency) >= 3) note(`reported delay ${lastLatency} to ${latency} ms`);
      lastLatency = latency;
    }
    if (simulated && now - begin > 3000) finished = true;
    if (!finished) return null;
    // Pause and resume from the same position
    if (audio.state === "running") {
      const suspended = audio.suspend();
      try {
        await within(3000, "pausing", suspended);
        const before = audio.currentTime * 1000;
        await wait(1000);
        seen.movedWhilePausedMs = Number((audio.currentTime * 1000 - before).toFixed(2));
        await within(5000, "resuming", audio.resume());
        await wait(500);
        // The answer takes a moment, so the position must lie between the clock before and after asking. One block of 128 samples is allowed
        const clockNow = () => (audio.currentTime - song.start / rate) * 1000;
        const earliest = clockNow() - (128000 / rate);
        const position = await within(3000, "asking the player", song.position());
        const latest = clockNow() + (128000 / rate);
        seen.positionErrorMs = Number((position < earliest ? position - earliest : position > latest ? position - latest : 0).toFixed(2));
        seen.resumed = audio.state === "running";
      } catch (error) { seen.error = error.message; }
    } else {
      seen.stateAfterUnplugging = audio.state;
      try { await within(5000, "resuming", audio.resume()); seen.resumed = audio.state === "running"; } catch (error) { seen.error = error.message; }
    }
    return "stop";
  } });
  navigator.mediaDevices?.removeEventListener("devicechange", changed);
  audio.onstatechange = null;
  const usual = median(offsets.slice(0, 80).map(([, value]) => value));
  const windows = []; // Readings are coarse, so half a second is averaged
  for (let i = 0; i + 20 <= offsets.length; i += 10) windows.push([offsets[i][0], median(offsets.slice(i, i + 20).map(([, value]) => value)) - usual]);
  const worst = windows.reduce((most, one) => (Math.abs(one[1]) > Math.abs(most[1]) ? one : most), [0, 0]);
  report.unplugging = { ...seen, worstClockErrorMs: Number(worst[1].toFixed(1)), worstAtMs: worst[0], events, sinkAfter: audio.state };
  say("What happened when you unplugged the headphones?");
  report.unplugging.heard = await ask("It went on through the speakers", "It went silent", "Something else");
  await save(report.name);
}

// ---- Follow-up of 2026-12-26: questions that the first sitting left open
// Do strums follow the notes when these are drawn earlier or later? Six songs with pictures only, in a random order that is not shown
async function checkFollowing() {
  const shifts = [-40, 0, 40, -40, 0, 40].map((shift) => [Math.random(), shift]).sort(([a], [b]) => a - b).map(([, shift]) => shift);
  report.tests = [];
  for (const [i, shift] of shifts.entries()) {
    $("step").textContent = `Pictures ${i + 1} of ${shifts.length}`;
    const result = await test("following", "picture", { calibration: { sound: 0, picture: shift }, reach: 250 });
    result.drawnEarlierMs = shift;
  }
  const at = (shift) => median(report.tests.filter(({ drawnEarlierMs, valid }) => valid && drawnEarlierMs === shift).map((one) => one.median));
  report.following = { later40: at(-40), unchanged: at(0), earlier40: at(40), movedMs: Number((at(-40) - at(40)).toFixed(1)), expectedMs: 80 };
  await save(report.name);
}
// Does a fret held in a chord report itself twice? The times tell a contact fault (a few milliseconds) from a finger
async function checkChords() {
  $("step").textContent = "Chords";
  const doubles = [];
  const held = new Set();
  let chords = 0;
  let presses = 0;
  const since = {};
  onAction = ({ control, down, time }) => {
    if (!["green", "red", "yellow", "blue", "orange"].includes(control)) return;
    if (down) { presses += 1; if (since[control] !== undefined && time - since[control] < 150) doubles.push({ control, releasedForMs: Number((time - since[control]).toFixed(1)) }); held.add(control); if (held.size === 2) chords += 1; } else { since[control] = time; held.delete(control); }
  };
  say("Press green and red together, hold them for a moment, and let go. Do this 20 times at your own pace. Then the same 20 times with all five frets. Press the button when you are done.");
  await ask("I am done");
  onAction = null;
  report.chords = { chords, presses, doubles };
  await save(report.name);
}
// What the page notices while the only headphones are unplugged and plugged in again
async function checkHeadphones() {
  $("step").textContent = "Headphones";
  say("A song plays for about a minute. Keep the headphones plugged in until the page asks for something.");
  await ask("Start the song");
  const begin = performance.now();
  const at = () => Math.round(performance.now() - begin);
  const events = [];
  const note = (what) => events.push({ at: at(), what });
  const count = async () => (await navigator.mediaDevices?.enumerateDevices().catch(() => []) ?? []).filter(({ kind }) => kind === "audiooutput").length;
  const changed = () => { note("devicechange"); count().then((outputs) => note(`outputs listed: ${outputs}`)); };
  navigator.mediaDevices?.addEventListener("devicechange", changed);
  audio.onstatechange = () => note(`state ${audio.state}`);
  note(`outputs listed: ${await count()}`);
  const readings = [];
  let done = false;
  let latency = null;
  (async () => {
    const pause = (ms) => wait(simulated ? ms / 10 : ms);
    await pause(8000);
    say("Unplug the headphones now, then press the button at once.");
    await ask("Unplugged"); note("button: unplugged");
    say("Wait ten seconds, please.");
    await pause(10000);
    say("Plug them in again, then press the button at once.");
    await ask("Plugged in"); note("button: plugged in");
    say("Listen for ten seconds.");
    await pause(10000);
    note("end"); done = true;
  })();
  await play({ ...modes.both, beats: 100, onTick: () => {
    readings.push([at(), audio.currentTime * 1000 - performance.now()]);
    const now = Math.round(outputDelay() * 1000);
    if (latency !== null && Math.abs(now - latency) >= 3) note(`reported delay ${latency} to ${now} ms`);
    latency = now;
    return done ? "stop" : null;
  } });
  navigator.mediaDevices?.removeEventListener("devicechange", changed);
  audio.onstatechange = null;
  const base = median(readings.filter(([time]) => time < (simulated ? 700 : 7000)).map(([, value]) => value));
  const perSecond = {};
  for (const [time, value] of readings) (perSecond[Math.floor(time / 1000)] ??= []).push(value - base);
  report.headphones = { events, clockErrorPerSecondMs: Object.values(perSecond).map((values) => Number(median(values).toFixed(1))), stateAtEnd: audio.state };
  say("After plugging the headphones in again, what did you hear?");
  report.headphones.heardAfter = await ask("The song came back by itself", "It stayed silent", "Something else");
  await save(report.name);
}
async function followUp() {
  await openAudio();
  say("With what do you play?");
  report.way = await connect();
  report.name = `${browser}-follow-up`;
  await checkFollowing();
  if (report.way !== "keyboard" && !simulated) await checkChords();
  await checkHeadphones();
  $("step").textContent = "";
  say("Finished. Thank you.");
  return report;
}
export async function start() {
  if (new URLSearchParams(location.search).has("follow-up")) return followUp();

  await openAudio();
  report.deviceDelayMs = Number((outputDelay() * 1000).toFixed(1));
  say("With what do you play?");
  await checkTiming();
  if (simulated ? simulated.unplug : await (say("The calibration is finished. Do you have the wired headphones?"), ask("Test the headphones", "Skip")) === "Test the headphones") await checkUnplugging();
  $("step").textContent = "";
  say("Finished. Thank you.");
  return report;
}
globalThis.startCheck = start;
if (new URLSearchParams(location.search).has("follow-up") && $("intro")) $("intro").textContent = "Six songs with pictures only, then some chords, then the headphones: about four minutes. Play as before, and do not try to correct yourself.";
if (!simulated) $("begin").onclick = ({ target }) => { target.remove(); start().catch((error) => { report.error = `${error.name}: ${error.message}`; say(`The check stopped: ${error.message}`); save(report.name ?? browser); }); };
