// Measures what this browser's decoders do at the start of a file, in samples of the file, with two known sounds.
// Browsers differ: Safari cuts the MP3 decoder's delay itself, others do not, and its decodeAudioData gives Vorbis early.
import { findPulses } from "./signal.mjs";
import { openStem, trimmed } from "./stems.mjs";

const encoderDelay = 576; // LAME made the MP3 sound, and this part is in the file itself
const middle = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
function shift(samples, rate, slot) {
  const found = findPulses(samples, rate, slot, 0, { reachMs: 60 }).filter((value) => value !== null);
  if (found.length < 2) throw new Error("The known sound was not found");
  return Math.round((middle(found) * rate) / 1000);
}
export async function measureDelays({ mp3, vorbis }) {
  const rate = 48000;
  const whole = async (blob, slot) => shift((await new OfflineAudioContext(1, 1, rate).decodeAudioData(await blob.arrayBuffer())).getChannelData(0), rate, slot);
  const parts = [];
  for await (const [samples] of trimmed(await openStem(mp3), { cut: false })) parts.push(samples);
  const pieces = new Float32Array(await new Blob(parts).arrayBuffer());
  return { decoderDelay: shift(pieces, rate, 3) - encoderDelay, wholeMp3: await whole(mp3, 3), wholeVorbis: await whole(vorbis, 0) };
}
