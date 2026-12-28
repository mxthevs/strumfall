// Mixes the pieces of all files. Each piece says where in the song it belongs, so a late one leaves silence and never
// shifts the song (ADR-0010). Adapted from our own SPK-019.
import type { Faults, FromPage, FromWorklet, Piece, ToWorklet, WorkletOptions } from "./piece-messages";

// TypeScript describes only the page
declare const currentFrame: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new (options: never) => AudioWorkletProcessor): void;

const block = 128; // Frames
const reportEvery = 64; // Blocks, so that a bad moment does not send hundreds of messages

type Queue = { pieces: Piece[]; end: number };

class PiecesProcessor extends AudioWorkletProcessor {
  private readonly queues: Queue[];
  private readonly faults: Faults = { late: 0, missing: 0 };
  private isChanged = false;
  private blocks = 0;
  private isOver = false;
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

  /** Gives all memory back at once. Firefox would otherwise keep it until it is idle for a while (SPEC-001, N-6). */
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
      this.faults.late++;
      this.isChanged = true;
    }
    queue.pieces.push(message);
  }

  process(_: Float32Array[][], [output = []]: Float32Array[][]) {
    if (this.isOver) return false;
    if (this.isChanged && ++this.blocks % reportEvery === 0) {
      this.port.postMessage(this.faults);
      this.isChanged = false;
    }
    const silent = Math.max(0, this.start - currentFrame); // Frames of this block before the song begins or continues
    if (silent >= block) return true;
    const at = currentFrame - this.start + this.from;
    for (const [stem, queue] of this.queues.entries()) {
      this.giveBack(stem, queue, at);
      let covered = 0;
      for (const { from, piece } of queue.pieces) {
        const first = Math.max(silent, from - at);
        const last = Math.min(block, from + (piece[0]?.length ?? 0) - at);
        if (last <= first) continue;
        covered += last - first;
        for (const [channel, mixed] of output.entries()) {
          const samples = piece[channel % piece.length] ?? new Float32Array();
          for (let i = first; i < last; i++) mixed[i] = (mixed[i] ?? 0) + (samples[at + i - from] ?? 0);
        }
      }
      const wanted = Math.min(block, queue.end - at) - Math.max(silent, -at);
      if (covered >= wanted) continue;
      this.faults.missing += wanted - covered;
      this.isChanged = true;
    }
    return true;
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
