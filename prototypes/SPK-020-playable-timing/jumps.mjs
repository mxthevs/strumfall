// Records the audio clock under load and through real losses. See the second follow-up in the report.
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const nextFrame = () => new Promise(requestAnimationFrame);
const block = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };

async function record(audio, seconds, { eachFrame = () => {}, losses = 0 } = {}) {
  const readings = [], lost = [];
  const begin = performance.now();
  for (let frame = 0; performance.now() - begin < seconds * 1000; frame += 1) {
    await nextFrame();
    const now = performance.now();
    readings.push([now - begin, audio.currentTime * 1000 - now]);
    eachFrame(frame, now - begin);
    if (lost.length < losses && now - begin > 1500 + lost.length * 1500) { const pause = [10, 20, 30, 40, 60, 90][lost.length]; lost.push(now - begin); audio.suspend().then(() => wait(pause)).then(() => audio.resume()); }
  }
  return { readings: readings.map(([at, offset]) => [Number(at.toFixed(2)), Number((offset - readings[0][1]).toFixed(3))]), lost };
}
globalThis.run = async () => {
  const audio = new AudioContext({ latencyHint: "interactive" });
  const tone = new OscillatorNode(audio, { frequency: 220 });
  tone.connect(new GainNode(audio, { gain: 0.001 })).connect(audio.destination);
  tone.start();
  await audio.resume();
  await wait(1500);
  const result = { rate: audio.sampleRate, baseLatency: audio.baseLatency };
  result.quiet = await record(audio, 8);
  result.blocked = await record(audio, 8, { eachFrame: (frame) => { if (frame % 30 === 0) block(35); } });
  result.busy = await record(audio, 8, { eachFrame: () => block(10) });
  let next = 1000;
  result.long = await record(audio, 8, { eachFrame: (_, at) => { if (at > next) { next += 1000; block(150); } } });
  const workers = Array.from({ length: navigator.hardwareConcurrency }, () => new Worker("burn.mjs", { type: "module" }));
  await wait(300);
  result.cores = await record(audio, 8);
  for (const worker of workers) worker.terminate();
  await wait(500);
  let keep = [];
  result.garbage = await record(audio, 8, { eachFrame: (frame) => { keep.push(Array.from({ length: 20000 }, (_, i) => ({ i }))); if (frame % 40 === 0) keep = []; } });
  keep = [];
  result.losses = await record(audio, 12, { losses: 6 });
  await audio.close();
  return result;
};
