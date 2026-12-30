import type { Chart } from "../../../src/chart/chart";

/** A chart that cannot be played. The message is for the player, and holds only our own words. */
export class ChartError extends Error {}

/** Something that was recognized but not used, or that needed a guess. Fixed words, so they may be counted (N-2). */
export type Notice =
  | "an unusable Offset"
  | "an unusable value in song.ini"
  | "animations and other markers"
  | "battle and face-off phrases"
  | "big endings"
  | "damaged lines or events"
  | "drums"
  | "end markers"
  | "keys"
  | "lanes"
  | "lyrics"
  | "no resolution, so 192 was used"
  | "notes or phrases that never end"
  | "notes that nearly meet"
  | "other events"
  | "other tracks"
  | "pro guitar and pro keys"
  | "several tracks for one part"
  | "six-fret guitar"
  | "vocals"
  | "whether songs end at the marker (end_events)";

export type ReadResult = { chart: Chart; notices: readonly Notice[] };
