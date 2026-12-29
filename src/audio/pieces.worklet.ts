// Mixes the pieces of all files. Each piece says where in the song it belongs, so a late one leaves silence and never
// shifts the song (ADR-0010). Adapted from our own SPK-019.
import type { FromPage, FromWorklet, Gaps, Piece, ToWorklet, WorkletOptions } from "./piece-messages";

// TypeScript describes only the page
declare const currentFrame: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new (options: never) => AudioWorkletProcessor): void;

const BLOCK = 128; // Frames
const REPORT_EVERY = 64; // Blocks, so that a bad moment does not send hundreds of messages

type Queue = { pieces: Piece[]; end: number };

/** Adds what this file sounds like at this place to the output. Gives the number of frames for which it had pieces. */
function mix({ pieces }: Queue, at: number, silent: number, output: readonly Float32Array[]) {
  let covered = 0;
  for (const { from, piece } of pieces) {
    const first = Math.max(silent, from - at);
    const last = Math.min(BLOCK, from + (piece[0]?.length ?? 0) - at);
    if (last <= first) continue;
    covered += last - first;
    for (const [channel, mixed] of output.entries()) {
      const samples = piece[channel % piece.length] ?? new Float32Array();
      for (let i = first; i < last; i++) mixed[i] = (mixed[i] ?? 0) + (samples[at + i - from] ?? 0);
    }
  }
  return covered;
}

class PiecesProcessor extends AudioWorkletProcessor {
  private readonly queues: Queue[];
  private readonly gaps: Gaps = { late: 0, missing: 0 };
  private isChanged = false;
  private blocks = 0;
  private isOver = false;
  private next = 0; // The place of the next block, if none is left out
  private decoder: MessagePort | null = null;
  private readonly start: number;
  private readonly from: number;

  constructor({ processorOptions: { stems, start, from } }: { processorOptions: WorkletOptions }) {
    super();
    this.start = start;
    this.from = from;
    this.queues = Array.from({ length: stems }, () => ({ pieces: [], end: Infinity }));
    this.port.onmessage = ({ data }: MessageEvent<FromPage>) => {
      if (data === "stop") {
        this.stop();
        return;
      }
      this.decoder = data.decoder;
      this.decoder.onmessage = ({ data: message }: MessageEvent<ToWorklet>) => this.receive(message);
    };
  }

  /** Gives all memory back at once. Firefox would otherwise keep it until it is idle for a while (SPEC-003, F-14). */
  private stop() {
    this.isOver = true;
    for (const [stem, queue] of this.queues.entries()) {
      const unused = queue.pieces.splice(0).map(({ piece }) => piece);
      const memory = unused.flat().map((samples) => samples.buffer);
      this.decoder?.postMessage({ stem, unused } satisfies FromWorklet, memory);
    }
    this.decoder?.close();
    this.decoder = null;
  }

  private receive(message: ToWorklet) {
    const queue = this.queues[message.stem];
    if (!queue) return;
    if ("end" in message) {
      queue.end = message.end;
      return;
    }
    if (message.from + (message.piece[0]?.length ?? 0) <= currentFrame - this.start + this.from) {
      this.gaps.late++;
      this.isChanged = true;
    }
    queue.pieces.push(message);
  }

  process(_: Float32Array[][], [output = []]: Float32Array[][]) {
    if (this.isOver) return false;
    this.report();
    // Under load, Chromium sometimes names the last block's place again, although this is the next one (SPEC-003)
    const place = Math.max(currentFrame, this.next);
    this.next = place + BLOCK;
    const silent = Math.max(0, this.start - place); // Frames of this block before the song begins or continues
    if (silent >= BLOCK) return true;
    const at = place - this.start + this.from;
    for (const [stem, queue] of this.queues.entries()) {
      this.giveBack(stem, queue, at);
      const wanted = Math.min(BLOCK, queue.end - at) - Math.max(silent, -at);
      const missing = wanted - mix(queue, at, silent, output);
      if (missing <= 0) continue;
      this.gaps.missing += missing;
      this.isChanged = true;
    }
    return true;
  }

  private report() {
    if (!this.isChanged || ++this.blocks % REPORT_EVERY !== 0) return;
    this.port.postMessage(this.gaps);
    this.isChanged = false;
  }

  private giveBack(stem: number, { pieces }: Queue, at: number) {
    for (let next = pieces[0]; next; next = pieces[0]) {
      const { from, piece } = next;
      if (from + (piece[0]?.length ?? 0) > at) return;
      pieces.shift();
      const memory = piece.map((samples) => samples.buffer);
      this.decoder?.postMessage({ stem, from, piece } satisfies FromWorklet, memory);
    }
  }
}
registerProcessor("pieces", PiecesProcessor);
