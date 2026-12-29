// Imitates how Safari 26.2 differs when it decodes (SPK-019). Whole files: MP3 without a tag begins 529 samples earlier
// than elsewhere, and Vorbis 128 samples too early. In pieces: MP3 comes without the decoder's delay of 529 samples.
import { readStemInfo } from "../../src/audio/stem-info";

function imitateInPieces() {
  const Original = AudioDecoder;
  globalThis.AudioDecoder = class extends Original {
    constructor({ output, error }: AudioDecoderInit) {
      let left = 529;
      super({
        error,
        output: (data) => {
          const { numberOfFrames, numberOfChannels, sampleRate, timestamp } = data;
          const cut = isMp3 ? Math.min(left, numberOfFrames) : 0;
          left -= cut;
          if (!cut) {
            output(data);
            return;
          }
          const frames = numberOfFrames - cut;
          const kept = new Float32Array(frames * numberOfChannels);
          for (let planeIndex = 0; frames && planeIndex < numberOfChannels; planeIndex++) {
            const target = kept.subarray(planeIndex * frames, (planeIndex + 1) * frames);
            data.copyTo(target, { planeIndex, frameOffset: cut, format: "f32-planar" });
          }
          data.close();
          if (!frames) return;
          const format = "f32-planar";
          output(
            new AudioData({ format, sampleRate, numberOfFrames: frames, numberOfChannels, timestamp, data: kept }),
          );
        },
      });
      let isMp3 = false;
      const configure = this.configure.bind(this);
      this.configure = (config) => {
        isMp3 = config.codec === "mp3";
        configure(config);
      };
    }
  };
}

/** Works on the page and in a worker. */
export function imitateSafari() {
  imitateInPieces();
  if (!("OfflineAudioContext" in globalThis)) return;
  const { decodeAudioData } = OfflineAudioContext.prototype;
  OfflineAudioContext.prototype.decodeAudioData = async function (bytes: ArrayBuffer) {
    const info = await readStemInfo(new Blob([bytes]));
    const rate = info && "sampleRate" in info ? info.sampleRate : 1;
    const buffer = await decodeAudioData.call(this, bytes);
    const early = info?.kind === "vorbis" ? 128 : info?.kind === "mp3" && !info.tagged ? 529 : 0;
    const by = Math.round((early * buffer.sampleRate) / rate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const moved = new Float32Array(buffer.length);
      moved.set(buffer.getChannelData(channel).subarray(by));
      buffer.copyToChannel(moved, channel);
    }
    return buffer;
  };
}
