// Imitates how Safari 26.2 differs when it decodes (SPK-019). Whole files: MP3 without a tag begins 529 samples earlier
// than elsewhere, and Vorbis 128 samples too early. In pieces: MP3 comes without the decoder's delay of 529 samples.
import { readStemInfo, type StemInfo } from "../../../src/audio/stem-info";

const MP3_EARLY = 529;
const VORBIS_EARLY = 128;
const MEASURED_SECONDS = 1.5; // Our two sounds that measure the decoders are shorter, and all others are longer

/** The same sound without its first samples. Null if nothing is left. */
function cutStart(data: AudioData, cut: number) {
  const { numberOfFrames, numberOfChannels, sampleRate, timestamp } = data;
  const frames = numberOfFrames - cut;
  const kept = new Float32Array(frames * numberOfChannels);
  for (let planeIndex = 0; frames && planeIndex < numberOfChannels; planeIndex++) {
    const target = kept.subarray(planeIndex * frames, (planeIndex + 1) * frames);
    data.copyTo(target, { planeIndex, frameOffset: cut, format: "f32-planar" });
  }
  data.close();
  if (!frames) return null;
  return new AudioData({
    format: "f32-planar",
    sampleRate,
    numberOfFrames: frames,
    numberOfChannels,
    timestamp,
    data: kept,
  });
}

function imitateInPieces() {
  const Original = AudioDecoder;
  globalThis.AudioDecoder = class extends Original {
    constructor({ output, error }: AudioDecoderInit) {
      let left = 0;
      super({
        error,
        output(data) {
          const cut = Math.min(left, data.numberOfFrames);
          left -= cut;
          const kept = cut ? cutStart(data, cut) : data;
          if (kept) output(kept);
        },
      });
      const configure = this.configure.bind(this);
      this.configure = (config) => {
        left = config.codec === "mp3" ? MP3_EARLY : 0;
        configure(config);
      };
    }
  };
}

function earlySeconds(info: StemInfo | null) {
  if (info?.kind === "vorbis") return VORBIS_EARLY / info.sampleRate;
  if (info?.kind === "mp3" && !info.tagged) return MP3_EARLY / info.sampleRate;
  return 0;
}

function imitateWholeFiles(alsoWhenMeasuring: boolean) {
  const { decodeAudioData } = OfflineAudioContext.prototype;
  OfflineAudioContext.prototype.decodeAudioData = async function (bytes: ArrayBuffer) {
    const info = await readStemInfo(new Blob([bytes]));
    const buffer = await decodeAudioData.call(this, bytes);
    if (!alsoWhenMeasuring && buffer.duration < MEASURED_SECONDS) return buffer;
    const by = Math.round(earlySeconds(info) * buffer.sampleRate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const moved = new Float32Array(buffer.length);
      moved.set(buffer.getChannelData(channel).subarray(by));
      buffer.copyToChannel(moved, channel);
    }
    return buffer;
  };
}

/** Works on the page, which decodes in pieces only to measure, and in a worker. */
export function imitateSafari({ alsoWhenMeasuring }: { alsoWhenMeasuring: boolean }) {
  if (alsoWhenMeasuring) imitateInPieces();
  if ("OfflineAudioContext" in globalThis) imitateWholeFiles(alsoWhenMeasuring);
}
