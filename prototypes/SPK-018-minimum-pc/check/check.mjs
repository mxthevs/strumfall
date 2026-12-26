// Checks what a hosted page allows, before the whole game is tested there (first step of SPK-018).
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const within = (promise, ms = 8000) => Promise.race([promise, wait(ms).then(() => { throw new Error(`No answer in ${ms / 1000} seconds`); })]);
const report = { id: `${new Date().toISOString().replace(/[:.]/g, "-")}-${/Firefox/.test(navigator.userAgent) ? "firefox" : /Edg/.test(navigator.userAgent) ? "edge" : /Chrome/.test(navigator.userAgent) ? "chrome" : "other"}`, userAgent: navigator.userAgent, checks: {} };
const essential = new Set(["workerFromFile", "workletFromFile", "vorbisInWorker", "opusInWorker"]);
const names = {
  isolated: "Page is isolated (sharper timers)", timerStepMs: "Smallest timer step", workerFromFile: "Background worker", workerFromBlob: "Worker from memory", ownFile: "Loads its own sound files",
  vorbisInWorker: "Decodes Vorbis in a worker", opusInWorker: "Decodes Opus in a worker", mp3InWorker: "Decodes MP3 in a worker", workletFromFile: "Audio worklet", workletFromBlob: "Audio worklet from memory",
  graphics: "WebGL 2", refreshHz: "Screen refresh rate", fullscreen: "Full screen allowed", screen: "Screen",
};
function show(name, value, ok = value !== false && !value?.error) {
  report.checks[name] = value;
  const row = $("rows").insertRow();
  row.insertCell().textContent = names[name];
  const cell = row.insertCell();
  cell.textContent = value?.error ? `No: ${value.error}` : value === true ? "Yes" : value === false ? "No" : typeof value === "object" ? Object.entries(value).map(([key, item]) => `${key} ${item}`).join(", ") : String(value);
  cell.className = ok ? "good" : "bad";
}
async function check(name, action) { try { show(name, await within(action())); } catch (error) { show(name, { error: `${error.name}: ${error.message}` }); } }

function timerStep() {
  let least = Infinity;
  const end = performance.now() + 200;
  for (let last = performance.now(); last < end;) { const now = performance.now(); if (now > last) least = Math.min(least, now - last); last = now; }
  return Number(least.toFixed(4));
}
const ask = (worker, message) => new Promise((done, fail) => { worker.onmessage = ({ data }) => (data.error ? fail(new Error(data.error)) : done(data)); worker.onerror = (event) => fail(new Error(event.message || "The worker did not start")); worker.postMessage(message); });
async function decode(name) {
  const response = await fetch(name);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const worker = new Worker(new URL("check.worker.mjs", import.meta.url), { type: "module" });
  try { return await ask(worker, { file: new Blob([await response.arrayBuffer()]) }); } finally { worker.terminate(); }
}
async function worklet(address, audio) {
  await audio.audioWorklet.addModule(address);
  const node = new AudioWorkletNode(audio, address.startsWith("blob:") ? "from-blob" : "from-file");
  const answer = new Promise((done) => { node.port.onmessage = ({ data }) => done(data); });
  node.connect(audio.destination);
  try { return await within(answer, 4000); } finally { node.disconnect(); }
}

$("start").onclick = async () => {
  $("start").disabled = true;
  $("rows").replaceChildren();
  $("status").textContent = "Checking...";
  const audio = new AudioContext({ sampleRate: 48000 }); // Must be made during the click
  show("isolated", crossOriginIsolated, true);
  show("timerStepMs", `${timerStep()} ms`);
  show("screen", { size: `${screen.width}x${screen.height}`, scale: devicePixelRatio, processors: navigator.hardwareConcurrency });
  show("fullscreen", document.fullscreenEnabled);
  await check("graphics", async () => {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) throw new Error("Not available");
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  });
  await check("refreshHz", async () => {
    const times = [];
    await new Promise((done) => { const step = (now) => { times.push(now); if (times.length > 60) done(); else requestAnimationFrame(step); }; requestAnimationFrame(step); });
    return Math.round(60000 / (times.at(-1) - times[0]));
  });
  await check("workerFromFile", async () => { const worker = new Worker(new URL("check.worker.mjs", import.meta.url), { type: "module" }); try { return (await ask(worker, { hello: true })).hello; } finally { worker.terminate(); } });
  await check("workerFromBlob", async () => { const address = URL.createObjectURL(new Blob(["postMessage({hello:true})"], { type: "text/javascript" })); const worker = new Worker(address); try { return await new Promise((done, fail) => { worker.onmessage = () => done(true); worker.onerror = () => fail(new Error("Did not start")); }); } finally { worker.terminate(); } });
  await check("ownFile", async () => { const response = await fetch("tone.ogg"); if (!response.ok) throw new Error(`HTTP ${response.status}`); return { bytes: (await response.arrayBuffer()).byteLength }; });
  await check("vorbisInWorker", () => decode("tone.ogg"));
  await check("opusInWorker", () => decode("tone-opus.ogg"));
  await check("mp3InWorker", () => decode("tone.mp3"));
  await within(audio.resume()).catch(() => {});
  await check("workletFromFile", () => worklet(new URL("check.worklet.mjs", import.meta.url).href, audio));
  await check("workletFromBlob", () => worklet(URL.createObjectURL(new Blob(['registerProcessor("from-blob", class extends AudioWorkletProcessor { process() { this.port.postMessage({ blocks: 1 }); return false; } })'], { type: "text/javascript" })), audio));
  report.audio = { state: audio.state, sampleRate: audio.sampleRate, baseLatency: audio.baseLatency, outputLatency: audio.outputLatency };
  await audio.close();
  const missing = [...essential].filter((name) => report.checks[name]?.error || report.checks[name] === false);
  report.canRunTheTest = missing.length === 0;
  $("report").textContent = JSON.stringify(report, null, 1);
  $("report").hidden = $("copy").hidden = false;
  let saved = false;
  try { const db = await within(Promise.resolve(globalThis.claude?.use?.("db") ?? null), 10000); if (db) { await db.doc(`runs/${report.id}`).set(JSON.parse(JSON.stringify(report))); saved = true; } } catch (error) { report.saveError = String(error.code ?? error.name); }
  $("status").textContent = `${report.canRunTheTest ? "The game test can run in this browser." : `Something the test needs is missing: ${missing.map((name) => names[name]).join(", ")}.`} ${saved ? "The report is saved." : "The report was not saved. Press Copy report and paste it to Claude."}`;
  globalThis.finished = report;
  $("start").disabled = false;
};
$("copy").onclick = async () => { try { await navigator.clipboard.writeText($("report").textContent); $("copy").textContent = "Copied"; } catch { getSelection().selectAllChildren($("report")); $("copy").textContent = "Selected. Press Ctrl+C"; } };
