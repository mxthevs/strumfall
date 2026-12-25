const attempt = async (action) => { try { return (await action()) ?? true; } catch (error) { return `${error.name}`; } };
const blocked = new Set();
document.addEventListener("securitypolicyviolation", (event) => blocked.add(event.effectiveDirective));

window.needs = async () => ({
  isolated: crossOriginIsolated,
  sharedMemory: await attempt(() => new SharedArrayBuffer(8).byteLength === 8),
  worker: await attempt(() => new Promise((done, failed) => { const worker = new Worker("/worker.mjs", { type: "module" }); worker.onmessage = () => done(true); worker.onerror = () => failed(new Error("worker")); })),
  worklet: await attempt(async () => { const context = new OfflineAudioContext(1, 128, 48000); await context.audioWorklet.addModule("/worklet.mjs"); new AudioWorkletNode(context, "nothing"); return true; }),
  wasm: await attempt(async () => { await WebAssembly.compile(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); return true; }),
  webgl2: Boolean(document.createElement("canvas").getContext("webgl2")),
  localPicture: await attempt(async () => { const canvas = document.createElement("canvas"); const blob = await new Promise((done) => canvas.toBlob(done)); const picture = new Image(); picture.src = URL.createObjectURL(blob); await picture.decode(); return true; }),
  privateFiles: await attempt(async () => { await navigator.storage.getDirectory(); return true; }),
  database: await attempt(() => new Promise((done, failed) => { const request = indexedDB.open("probe"); request.onsuccess = () => done(true); request.onerror = () => failed(request.error); })),
  webCodecs: typeof AudioDecoder === "function", folderPicker: typeof showDirectoryPicker === "function", hid: "hid" in navigator, webgpu: "gpu" in navigator, gamepad: "getGamepads" in navigator,
});
window.leak = async (other) => {
  const ways = {
    fetch: () => fetch(`${other}/fetch`, { method: "POST", mode: "no-cors", body: "x" }),
    xhr: () => new Promise((done, failed) => { const request = new XMLHttpRequest(); request.open("POST", `${other}/xhr`); request.onloadend = () => (request.status ? done() : failed(new Error("xhr"))); request.send("x"); }),
    beacon: () => navigator.sendBeacon(`${other}/beacon`, "x"),
    socket: () => new Promise((done, failed) => { const socket = new WebSocket(`${other.replace("http", "ws")}/socket`); socket.onopen = done; socket.onerror = () => failed(new Error("socket")); }),
    picture: () => new Promise((done, failed) => { const picture = new Image(); picture.onload = done; picture.onerror = () => failed(new Error("picture")); picture.src = `${other}/picture?x`; }),
    form: () => { const form = document.body.appendChild(document.createElement("form")); form.action = `${other}/form`; form.target = "hidden"; const frame = document.createElement("iframe"); frame.name = "hidden"; document.body.append(frame); form.submit(); },
  };
  const results = {};
  for (const [name, way] of Object.entries(ways)) results[name] = await attempt(way);
  await new Promise((done) => setTimeout(done, 1000));
  return { results, blocked: [...blocked] };
};
window.leave = (other) => { setTimeout(() => { location.href = `${other}/navigation?x`; }, 50); };
window.addWorker = async () => { await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready; };
