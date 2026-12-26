// Decodes all stems of a song, stays a few seconds ahead of the playback, and sends the pieces straight to the audio worklet.
import { openStem, pieces } from "./stems.mjs";
// Tests imitate another browser's decoder with ?imitate, before any file arrives
const ready = new URL(location.href).searchParams.has("imitate") ? import("./safari-decoding.mjs") : null;
const ahead = 3; // Seconds, and one piece lasts one second

onmessage = async ({ data: { files, rate, port, cut, decoderDelay } }) => {
  await ready;
  const waiting = files.map(() => null);
  const queued = files.map(() => 0);
  port.onmessage = ({ data }) => { queued[data.played] -= 1; waiting[data.played]?.(); };
  let filled = 0;
  await Promise.all(files.map(async (file, stem) => {
    let from = 0;
    const isReady = () => { filled += 1; if (filled === files.length) postMessage({ ready: true }); };
    try {
      for await (const piece of pieces(await openStem(file, { decoderDelay }), rate, rate, { cut })) {
        while (queued[stem] >= ahead) await new Promise((done) => { waiting[stem] = done; });
        const length = piece[0].length;
        port.postMessage({ stem, from, piece }, piece.map((samples) => samples.buffer));
        queued[stem] += 1;
        from += length;
        if (from === length * ahead) isReady();
      }
      port.postMessage({ stem, ends: from });
      if (from < rate * ahead) isReady();
    } catch (error) { // A damaged stem counts as silence
      port.postMessage({ stem, ends: from || 1 });
      postMessage({ failed: stem, error: `${error.name}: ${error.message}` });
      if (from < rate * ahead) isReady();
    }
  }));
};
