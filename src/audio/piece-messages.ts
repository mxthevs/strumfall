import type { InPieces } from "./stem-info";

/**
 * All positions are frames of the song at the rate of the output. One piece lasts one second. `startAt` is the place in the
 * files, in seconds, that counts as the beginning of the song.
 */
export type ToDecoder =
  | { kind: "open"; files: { file: Blob; info: InPieces }[]; rate: number; mp3DecoderDelay: number; startAt: number }
  | { kind: "play"; from: number; port: MessagePort }
  | { kind: "stop" };
export type FromDecoder =
  /** Length of each file in seconds, or null if it cannot be decoded in pieces. The first seconds are ready. */
  | { kind: "opened"; seconds: (number | null)[] }
  /** This file is silent from here on. */
  | { kind: "failed"; stem: number; isGone: boolean };

export type Piece = { stem: number; from: number; piece: Float32Array[] };
export type ToWorklet = Piece | { stem: number; end: number };
/** A piece that was played or, after a stop, all that were not. Their memory is used again. */
export type FromWorklet = Piece | { stem: number; unused: Float32Array[][] };
/** What the page tells the worklet: where the pieces come from, and at the end that it is over. */
export type FromPage = { decoder: MessagePort } | "stop";
export type WorkletOptions = {
  stems: number;
  /** The frame of the output at which the song is at `from`. It is silent before. */
  start: number;
  from: number;
};
/** Pieces that came too late, and samples that were not there in time. */
export type Gaps = { late: number; missing: number };
