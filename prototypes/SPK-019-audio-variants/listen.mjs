// Finds out whether crackling comes from the player, from the output, or from the test sound itself. A pure tone is smooth, so any crackling in it is a fault.
import { openOutputs, output, playSong } from "./page.mjs";
import { makeStem } from "./signal.mjs";

const listen = 6;
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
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
// One pure tone that fades in and out, so that nothing in it can sound like crackling
const loud = 0.09;
export function makeTone(rate) {
  const fade = 0.3;
  const one = Float32Array.from({ length: (listen + 1) * rate }, (_, i) => { const t = i / rate; const edge = Math.max(0, Math.min(1, t / fade, (listen - 0.2 - t) / fade)); return loud * edge * edge * (3 - 2 * edge) * Math.sin(2 * Math.PI * 330 * t); });
  return [one, one];
}
// The hum of the songs: five tones 40 Hz apart, which together peak 40 times a second. The first version of this page wrongly called it smooth
const hums = [0, 1, 2, 3, 4].map((slot) => ({ slot, channels: 2 }));
const short = (channels, rate) => channels.map((samples) => samples.slice(0, listen * rate));
async function playTone(rate, volume) {
  const tone = makeTone(rate);
  const { noise, missingSamples, latePieces } = await playSong("tone", { own: [{ file: "tone", slot: 0, channels: 2, rate, blob: wav(tone, rate) }], volume, listen, ideal: short(tone, rate) });
  return { noise, missingSamples, latePieces };
}
// Without our player: one buffer that the browser plays by itself
async function playPlain(rate, volume, channels) {
  const audio = await output(rate);
  const buffer = new AudioBuffer({ numberOfChannels: 2, length: channels[0].length, sampleRate: rate });
  channels.forEach((samples, channel) => buffer.copyToChannel(samples, channel));
  const node = new AudioBufferSourceNode(audio, { buffer });
  node.connect(new GainNode(audio, { gain: volume })).connect(audio.destination);
  node.start(audio.currentTime + 0.3);
  await wait(listen * 1000 + 500);
  return {};
}
const sounds = [
  { name: "tone, player, 44.1 kHz", rates: [44100], play: (volume) => playTone(44100, volume) },
  { name: "tone, player, 48 kHz", rates: [48000], play: (volume) => playTone(48000, volume) },
  { name: "tone, player, 48 kHz, with a second output open", rates: [44100, 48000], play: (volume) => playTone(48000, volume) },
  { name: "tone, without the player, 48 kHz", rates: [48000], play: (volume) => playPlain(48000, volume, short(makeTone(48000), 48000)) },
  { name: "five hums, without the player, 48 kHz", rates: [48000], play: (volume) => playPlain(48000, volume, mixOf(48000, hums, { clicks: false })) },
];
const ask = (...labels) => new Promise((done) => $("buttons").replaceChildren(...labels.map((label) => { const button = document.createElement("button"); button.textContent = label; button.onclick = () => { $("buttons").replaceChildren(); done(label); }; return button; })));

export async function listenAll({ volume = 1, quick = false } = {}) {
  const report = { userAgent: navigator.userAgent, date: new Date().toISOString(), deviceRate: null, sounds: [] };
  const order = sounds.map((sound) => [Math.random(), sound]).sort(([a], [b]) => a - b).map(([, sound]) => sound);
  for (const [i, { name, rates, play }] of order.entries()) {
    $("now").textContent = `Sound ${i + 1} of ${order.length}`;
    if (quick) openOutputs(rates, true);
    else await new Promise((done) => { const button = document.createElement("button"); button.textContent = "Play"; button.onclick = () => { openOutputs(rates, true); $("buttons").replaceChildren(); done(); }; $("buttons").replaceChildren(button); });
    const result = { name };
    report.sounds.push(result);
    try { Object.assign(result, await play(volume)); } catch (error) { result.error = `${error.name}: ${error.message}`; }
    if (!quick) result.heard = (await ask("Smooth", "Rattling or crackling", "Not sure"));
  }
  const device = new AudioContext(); report.deviceRate = device.sampleRate; device.close();
  $("report").textContent = JSON.stringify(report, null, 1);
  const browser = /Edg/.test(report.userAgent) ? "edge" : /Chrome/.test(report.userAgent) ? "chrome" : /Firefox/.test(report.userAgent) ? "firefox" : "safari";
  const saved = await fetch(`/report/SPK-019-audio-variants/${browser}-listen`, { method: "PUT", body: JSON.stringify(report) }).then(({ ok }) => ok, () => false);
  $("now").textContent = saved ? "Finished. The report is saved." : "Finished, but the report was not saved. Copy the text below.";
  return report;
}
window.listenAll = listenAll;
if ($("now") && !new URLSearchParams(location.search).has("test")) listenAll();
