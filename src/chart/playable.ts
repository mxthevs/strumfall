import { beatsOf } from "./beats";
import type { Beat, Chart, Note, Track } from "./chart";

/** What playing one part of a song needs from its chart. */
export type Playable = {
  notes: readonly Note[];
  /** For each note, whether it belongs to a star power phrase. */
  stars: readonly boolean[];
  beats: readonly Beat[];
  /** A positive value makes the notes come later than the audio. */
  offsetMs: number;
};

/** Null if the chart does not have this part. */
export function playableOf(
  chart: Chart,
  { instrument, difficulty }: Pick<Track, "instrument" | "difficulty">,
): Playable | null {
  const track = chart.tracks.find((each) => each.instrument === instrument && each.difficulty === difficulty);
  if (!track) return null;
  const { notes, phrases } = track;
  const starPower = phrases.filter(({ kind }) => kind === "star power");
  const lastTick = notes.reduce((last, { frets }) => Math.max(last, ...frets.map(({ end }) => end.tick)), 0);
  return {
    notes,
    stars: notes.map(({ tick }) => starPower.some(({ start, end }) => tick >= start.tick && tick < end.tick)),
    beats: beatsOf(chart, lastTick),
    offsetMs: chart.offsetMs,
  };
}
