// Finds out whether crackling comes from the player, from the output, or from the test sound itself. A hum has no clicks, so any crackling in it is a fault.
import { openOutputs, output, playSong } from "./page.mjs";
import { makeStem } from "./signal.mjs";
import { songs, variants } from "./variants.mjs";

const listen = 6;
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const title = "mixed rates at 48 kHz";
const mixed = songs[title].map((name) => variants.find(({ file }) => file === name));
const mixOf = (rate, stems, options) => [0, 1].map((side) => { const all = new Float32Array(listen * rate); for (const { slot, channels } of stems) { const stem = makeStem(rate, channels, slot, options); const one = stem[side % stem.length]; for (let i = 0; i < all.length; i += 1) all[i] += one[i]; } return all; });
function wav(channels, rate) {
  const view = new DataView(new ArrayBuffer(44 + channels[0].length * channels.length * 4));
  const write = (at, text) => [...text].forEach((letter, i) => view.setUint8(at + i, letter.charCodeAt(0)));
  const bytes = channels.length * 4;
  write(0, "RIFF"); view.setUint32(4, view.byteLength - 8, true); write(8, "WAVEfmt "); view.setUint32(16, 16, true); view.setUint16(20, 3, true); view.setUint16(22, channels.length, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * bytes, true); view.setUint16(32, bytes, true); view.setUint16(34, 32, true); write(36, "data"); view.setUint32(40, view.byteLength - 44, true);
  channels.forEach((samples, channel) => samples.forEach((value, i) => view.setFloat32(44 + i * bytes + channel * 4, value, true)));
  return new Blob([view.buffer]);
}
// Five hums at once, louder than in the songs, so that a fault is easy to hear
const hums = [0, 1, 2, 3, 4].map((slot) => ({ file: `hum ${slot}`, slot, channels: 2 }));
async function playHum(rate, volume) {
  const own = hums.map((hum) => ({ ...hum, rate, blob: wav(makeStem(rate, 2, hum.slot, { clicks: false }), rate) }));
  const { noise, missingSamples, latePieces } = await playSong("hum", { own, volume: volume * 3, listen, ideal: mixOf(rate, hums, { clicks: false }) });
  return { noise, missingSamples, latePieces };
}
// Without our player: one buffer that the browser plays by itself
async function playPlain(rate, volume, stems, options) {
  const audio = await output(rate);
  const buffer = new AudioBuffer({ numberOfChannels: 2, length: listen * rate, sampleRate: rate });
  mixOf(rate, stems, options).forEach((samples, channel) => buffer.copyToChannel(samples, channel));
  const node = new AudioBufferSourceNode(audio, { buffer });
  node.connect(new GainNode(audio, { gain: options.clicks ? volume : volume * 3 })).connect(audio.destination);
  node.start(audio.currentTime + 0.3);
  await wait(listen * 1000 + 500);
  return {};
}
const sounds = [
  { name: "hum, player, 44.1 kHz", rates: [44100], play: (volume) => playHum(44100, volume) },
  { name: "hum, player, 48 kHz", rates: [48000], play: (volume) => playHum(48000, volume) },
  { name: "hum, player, 48 kHz, with a second output open", rates: [44100, 48000], play: (volume) => playHum(48000, volume) },
  { name: "hum, without the player, 48 kHz", rates: [48000], play: (volume) => playPlain(48000, volume, hums, { clicks: false }) },
  { name: "clicks, player, 48 kHz", clicks: true, rates: [48000], play: async (volume) => { const { noise, missingSamples, latePieces } = await playSong(title, { volume, listen, ideal: mixOf(48000, mixed, { clicks: true }) }); return { noise, missingSamples, latePieces }; } },
  { name: "clicks, without the player, 48 kHz", clicks: true, rates: [48000], play: (volume) => playPlain(48000, volume, mixed, { clicks: true }) },
];
const ask = (...labels) => new Promise((done) => $("buttons").replaceChildren(...labels.map((label) => { const button = document.createElement("button"); button.textContent = label; button.onclick = () => { $("buttons").replaceChildren(); done(label); }; return button; })));

export async function listenAll({ volume = 0.3, quick = false } = {}) {
  const report = { userAgent: navigator.userAgent, date: new Date().toISOString(), deviceRate: null, sounds: [] };
  const order = sounds.map((sound) => [Math.random(), sound]).sort(([a], [b]) => a - b).map(([, sound]) => sound);
  for (const [i, { name, clicks, rates, play }] of order.entries()) {
    $("now").textContent = `Sound ${i + 1} of ${order.length}: ${clicks ? "groups of quick clicks over a hum" : "a steady hum"}`;
    if (quick) openOutputs(rates, true);
    else await new Promise((done) => { const button = document.createElement("button"); button.textContent = "Play"; button.onclick = () => { openOutputs(rates, true); $("buttons").replaceChildren(); done(); }; $("buttons").replaceChildren(button); });
    const result = { name };
    report.sounds.push(result);
    try { Object.assign(result, await play(volume)); } catch (error) { result.error = `${error.name}: ${error.message}`; }
    if (!quick) result.heard = (await ask(...(clicks ? ["Clean clicks", "Clicks and crackling"] : ["Smooth", "Crackling or gaps"]), "Not sure"));
  }
  const device = new AudioContext(); report.deviceRate = device.sampleRate; device.close();
  $("report").textContent = JSON.stringify(report, null, 1);
  const browser = /Edg/.test(report.userAgent) ? "edge" : /Chrome/.test(report.userAgent) ? "chrome" : /Firefox/.test(report.userAgent) ? "firefox" : "safari";
  const saved = await fetch(`/report/SPK-019-audio-variants/${browser}-listen`, { method: "PUT", body: JSON.stringify(report) }).then(({ ok }) => ok, () => false);
  $("now").textContent = saved ? "Finished. The report is saved." : "Finished, but the report was not saved. Copy the text below.";
  return report;
}
window.listenAll = listenAll;
if (!new URLSearchParams(location.search).has("test")) listenAll();
