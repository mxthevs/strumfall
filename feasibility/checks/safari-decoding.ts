// Imitates how Safari 26.2 differs when it decodes whole files (SPK-019): an MP3 file without a tag begins 529 samples
// earlier than elsewhere, and a Vorbis file 128 samples too early.
import { readStemInfo } from "../src/audio/stem-info";

export function imitateSafari() {
  const { decodeAudioData } = OfflineAudioContext.prototype;
  OfflineAudioContext.prototype.decodeAudioData = async function (bytes: ArrayBuffer) {
    const info = await readStemInfo(new Blob([bytes]));
    const buffer = await decodeAudioData.call(this, bytes);
    const early = info?.kind === "vorbis" ? 128 : info?.kind === "mp3" && !info.tagged ? 529 : 0;
    const by = Math.round((early * buffer.sampleRate) / (info?.sampleRate ?? 1));
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const moved = new Float32Array(buffer.length);
      moved.set(buffer.getChannelData(channel).subarray(by));
      buffer.copyToChannel(moved, channel);
    }
    return buffer;
  };
}
