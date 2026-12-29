// Decodes one file a few seconds ahead of the playback, and keeps what was heard last, so that a paused song continues
// without decoding from its beginning (ADR-0010).
import { decodePieces } from "./decode-pieces";
import type { PackedStem } from "./packed-stem";
import type { FromWorklet, ToWorklet } from "./piece-messages";

const AHEAD = 3; // Pieces, each of one second
const BEHIND = 2; // More than the output's delay and a jump of its clock

type StemDecoderOptions = {
  packed: PackedStem;
  /** Its place among the files of the song. */
  stem: number;
  rate: number;
  /** After the first pieces were ready. The file is silent from here on. */
  onFailed: (error: unknown) => void;
};

export function createStemDecoder({ packed, stem, rate, onFailed }: StemDecoderOptions) {
  const pieces = new Map<number, Float32Array[]>();
  const spare: Float32Array[] = []; // Memory that the worklet gave back
  let port: MessagePort | null = null;
  let next = 0; // The piece that is decoded next
  let playing = 0;
  let end: number | null = null; // Frames, once everything is decoded
  let run = 0; // Counts up when decoding begins again
  let wake = () => {};

  const post = (message: ToWorklet, memory: Transferable[] = []) => port?.postMessage(message, memory);
  /** Another copy, because the worklet takes the memory over. */
  const copyOf = (samples: Float32Array) => {
    const isFull = samples.length === rate;
    const target = (isFull && spare.pop()) || new Float32Array(samples.length);
    target.set(samples);
    return target;
  };
  function give(index: number) {
    const piece = pieces.get(index);
    if (!piece || !port) return;
    const copy = piece.map(copyOf);
    post(
      { stem, from: index * rate, piece: copy },
      copy.map((samples) => samples.buffer),
    );
  }
  function finish(frames: number) {
    end = frames;
    post({ stem, end });
  }
  function keep(index: number, piece: Float32Array[]) {
    if (index < playing - BEHIND) return;
    pieces.set(index, piece);
    if (index >= playing) give(index);
  }
  function forget() {
    for (const index of pieces.keys()) if (index < playing - BEHIND) pieces.delete(index);
  }
  const isFarEnough = () => next >= playing + AHEAD;

  async function untilNeeded(isCurrent: () => boolean) {
    while (isFarEnough() && isCurrent()) {
      await new Promise<void>((done) => {
        wake = done;
      });
    }
  }
  async function decodeAll(isCurrent: () => boolean, onReady: () => void) {
    let frames = 0;
    for await (const piece of decodePieces(packed, rate)) {
      if (!isCurrent()) return;
      frames += piece[0]?.length ?? 0;
      keep(next++, piece);
      if (isFarEnough()) onReady();
      await untilNeeded(isCurrent);
      if (!isCurrent()) return;
    }
    if (!frames) throw new Error("There is no sound");
    finish(frames);
    onReady();
  }

  /** Begins at the start of the file. Resolves when the first pieces are ready, and rejects if there are none. */
  function decode() {
    const mine = ++run;
    const isCurrent = () => mine === run;
    let isReady = false;
    pieces.clear();
    next = 0;
    end = null;
    wake();
    return new Promise<void>((ready, failed) => {
      const onReady = () => {
        isReady = true;
        ready();
      };
      decodeAll(isCurrent, onReady).catch((error) => {
        if (!isCurrent()) return;
        finish(next * rate);
        if (isReady) onFailed(error);
        else failed(error);
      });
    });
  }

  return {
    decode,
    /** Gives the pieces from this frame on to the worklet behind the port. */
    play(from: number, to: MessagePort) {
      port = to;
      playing = Math.max(0, Math.floor(from / rate));
      const oldest = Math.min(next, ...pieces.keys());
      if (playing < oldest) {
        decode().catch(onFailed);
        return;
      }
      forget();
      for (const index of [...pieces.keys()].sort((a, b) => a - b)) if (index >= playing) give(index);
      if (end !== null) finish(end);
      wake();
    },
    stop() {
      port = null;
    },
    /** The worklet no longer needs this memory. */
    takeBack(message: FromWorklet) {
      const isUnused = "unused" in message;
      for (const samples of isUnused ? message.unused.flat() : message.piece) {
        if (samples.length === rate) spare.push(samples);
      }
      if (isUnused) return; // The song did not get there
      playing = Math.max(playing, message.from / rate + 1);
      forget();
      wake();
    },
  };
}
export type StemDecoder = ReturnType<typeof createStemDecoder>;
