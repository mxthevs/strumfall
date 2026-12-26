import { judge, pair, steps, waiting } from "./analysis.mjs";
import { readGamepad, readHid, readUsb } from "./readers.mjs";

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const guitar = { vendorId: 0x1209, productId: 0x2882 };
const browser = /Edg/.test(navigator.userAgent) ? "edge" : /Chrome/.test(navigator.userAgent) ? "chrome" : /Firefox/.test(navigator.userAgent) ? "firefox" : "safari";
const quick = Boolean(globalThis.simulated);
const report = { browser, userAgent: navigator.userAgent, isolated: crossOriginIsolated, date: new Date().toISOString(), apis: { gamepad: "getGamepads" in navigator, hid: "hid" in navigator, usb: "usb" in navigator } };
let source = null; // { way, device or index }

const say = (text) => { $("now").textContent = text; };
const ask = (...labels) => new Promise((done) => $("buttons").replaceChildren(...labels.map((label) => { const button = document.createElement("button"); button.textContent = label; button.onclick = () => { button.blur(); $("buttons").replaceChildren(); done(label); }; return button; })));
async function save(label) {
  const name = quick ? `simulated-${source?.way}-${label}` : label;
  $("report").textContent = JSON.stringify(report, null, 1);
  const saved = await fetch(`/report/SPK-021-guitar-readers/${name}`, { method: "PUT", body: JSON.stringify(report) }).then(({ ok }) => ok, () => false);
  $("status").textContent = saved ? "Report saved." : "The report was not saved. Copy the text below.";
}
const askWorker = (worker, message) => new Promise((done) => { worker.onmessage = ({ data }) => done(data); worker.onerror = (event) => done({ error: event.message || "The worker did not start" }); worker.postMessage(message); });
const start = (emit, onRead) => (source.way === "gamepad" ? readGamepad(source.index, emit, onRead) : source.way === "hid" ? readHid(source.device, emit, onRead) : readUsb(source.device, emit, onRead, (error) => { report.lost = `${error.name}: ${error.message}`; }));

// WebHID and WebUSB are used only if the Gamepad API does not show the guitar, so that no press counts twice
const pressedPad = () => [...navigator.getGamepads()].find((pad) => pad?.buttons.some(({ pressed }) => pressed));
async function connect() {
  say("Press a few frets on the guitar.");
  for (const until = performance.now() + (quick ? 300 : 6000); performance.now() < until; await wait(20)) {
    const pad = pressedPad();
    if (pad) { report.gamepad = { name: pad.id, mapping: pad.mapping }; return { way: "gamepad", index: pad.index }; }
  }
  const way = /Mac/.test(navigator.userAgent) ? "usb" : "hid";
  if (!navigator[way]) return null;
  const known = (await navigator[way].getDevices()).find(({ vendorId, productId }) => vendorId === guitar.vendorId && productId === guitar.productId);
  if (known) return { way, device: known, remembered: true };
  for (;;) {
    say("The browser does not show the guitar as a controller. Choose it from the list. It can take five seconds to appear.");
    if (!quick) { if (await ask("Choose the guitar", "It is not in the list") !== "Choose the guitar") return null; }
    try {
      const chosen = await navigator[way].requestDevice({ filters: [guitar] });
      const device = Array.isArray(chosen) ? chosen[0] : chosen;
      if (device) return { way, device };
    } catch (error) { report.refused = `${error.name}: ${error.message}`; }
  }
}

// Part 1: every prompted movement must give exactly the prompted actions
async function movements() {
  let actions = [];
  const stop = await start((action) => actions.push(action));
  report.movements = [];
  let skipped = false;
  const skip = document.createElement("button");
  skip.textContent = "Nothing happens";
  skip.onclick = () => { skip.blur(); skipped = true; };
  $("buttons").replaceChildren(skip);
  for (const step of steps) {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      say("Let go of everything.");
      await wait(quick ? 50 : 700);
      actions = [];
      skipped = false;
      say(step.say);
      globalThis.simulated?.(step);
      const amount = (step.times ?? 1) * step.controls.length * 2;
      // Waits until enough happened and then until nothing happens any more, so that extra actions are noticed
      for (let last = 0, quiet = 0; quiet < (quick ? 150 : 1200); await wait(20)) { const enough = step.whammy ? actions.length > 1 && actions.at(-1).value < 0.05 : actions.length >= amount; quiet = enough && actions.length === last ? quiet + 20 : 0; last = actions.length; if (skipped || (!enough && globalThis.giveUp?.())) break; }
      const result = { step: step.say, attempt, skipped, ...judge(step, actions) };
      report.movements.push(result);
      if (result.ok || skipped) break;
      say("That gave something else. Once more, please.");
      await wait(quick ? 50 : 1500);
    }
  }
  $("buttons").replaceChildren();
  await stop();
}

// Keeps the page busy for some milliseconds in every frame
function busy(ms) { let on = true; const frame = () => { if (!on) return; for (const until = performance.now() + ms; performance.now() < until;); requestAnimationFrame(frame); }; requestAnimationFrame(frame); return () => { on = false; }; }

// Part 2: the page and a worker read the guitar while the page is idle or busy
async function delays() {
  const seconds = quick ? 2 : 15;
  const shared = (time) => performance.timeOrigin + time;
  const worker = new Worker("reader.worker.mjs", { type: "module" });
  report.worker = await askWorker(worker, { command: "look" });
  report.delays = {};
  const measure = async (name, { onPage, inWorker, load }) => {
    const reads = []; const handled = []; const actions = [];
    let stop = null;
    const result = report.delays[name] = {};
    try {
      if (onPage) stop = await start((action) => actions.push({ ...action, time: shared(action.time) }), (time, late = time) => { reads.push(shared(time)); handled.push(late - time); });
      if (inWorker) { const answer = await askWorker(worker, { command: "start", way: source.way }); if (answer.error) result.workerError = answer.error; }
      const rest = load ? busy(load) : () => {};
      say(`Play anything on the guitar, with many strums, for ${seconds} seconds. (${name})`);
      await wait(seconds * 1000);
      rest();
      await wait(100);
      const other = inWorker && !result.workerError ? await askWorker(worker, { command: "stop" }) : null;
      if (onPage) { result.page = waiting(reads); if (source.way === "hid") result.handledLateMs = Math.max(...handled); }
      if (other) result.worker = other.reads.length > 2 ? waiting(other.reads) : { readings: other.reads.length };
      if (onPage && other) result.samePress = pair(actions, other.actions);
    } catch (error) { result.error = `${error.name}: ${error.message}`; }
    await stop?.();
  };
  await measure("page idle", { onPage: true });
  await measure("page busy", { onPage: true, load: 10 });
  if (source.way !== "gamepad" && report.worker[source.way]) {
    await measure("worker, page busy", { inWorker: true, load: 10 });
    await measure("both, page busy", { onPage: true, inWorker: true, load: 10 });
  }
  worker.terminate();
}

export async function check() {
  if (new URLSearchParams(location.search).has("again")) { // Part 4, after the restart
    source = await connect();
    Object.assign(report, { way: source?.way ?? null, remembered: Boolean(source?.remembered) || source?.way === "gamepad" });
    if (source) { let seen = 0; const stop = await start(() => { seen += 1; }); say("Press any fret."); globalThis.simulated?.(steps[0]); for (const until = performance.now() + (quick ? 1000 : 15000); !seen && performance.now() < until;) await wait(20); await stop(); report.readable = seen > 0; }
    await save(`${browser}-restart`);
    say(report.remembered && report.readable ? "The guitar works again after the restart. This browser is finished." : "The guitar did not come back by itself. That is in the report.");
    return report;
  }
  source = await connect();
  report.way = source?.way ?? null;
  if (!source) { await save(browser); say("This browser cannot read the guitar. That is in the report."); return report; }
  await movements();
  await save(browser);
  if (globalThis.movementsOnly) return report;
  await delays();
  await save(browser);
  say(`Finished. Now close the browser completely, open it again, and go to ${location.origin}${location.pathname}?again`);
  return report;
}
if (!quick) { say("Ready?"); await ask("Start"); await check(); }
