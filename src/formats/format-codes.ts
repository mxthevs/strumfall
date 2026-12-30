import type { Chart } from "../chart/chart";

/** Every reason why a chart or a container cannot be read (SPEC-006, F-9). */
export const FORMAT_CODES = [
  "not-a-chart-file",
  "not-a-midi-file",
  "not-an-sng-file",
  "unknown-sng-version",
  "cut-off",
  "damaged",
  "no-usable-resolution",
  "counts-video-frames",
  "independent-patterns",
  "no-guitar-or-bass",
] as const;
export type FormatCode = (typeof FORMAT_CODES)[number];

/** What was recognized but not used, or needed a guess (SPEC-006, F-10). */
export const NOTICE_CODES = [
  "animations",
  "big-endings",
  "damaged-parts",
  "drums",
  "end-events-setting",
  "end-markers",
  "face-off-phrases",
  "guessed-resolution",
  "keys",
  "lanes",
  "lyrics",
  "nearly-together",
  "never-ends",
  "old-hopo-setting",
  "other-events",
  "other-star-power",
  "other-tracks",
  "pro-instruments",
  "several-tracks-for-one-part",
  "six-frets",
  "unusable-offset",
  "unusable-setting",
  "vocals",
] as const;
export type NoticeCode = (typeof NOTICE_CODES)[number];
export type Notices = Set<NoticeCode>;

export type ReadResult = { chart: Chart; notices: readonly NoticeCode[] } | { failure: FormatCode };

/** Leaves a reader from any depth. It never leaves this folder: whoever calls a reader gets the code. */
export class Unreadable extends Error {
  constructor(readonly code: FormatCode) {
    super(code);
  }
}

export function failureOf(error: unknown): { failure: FormatCode } {
  if (error instanceof Unreadable) return { failure: error.code };
  throw error;
}
