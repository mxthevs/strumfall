// The plain picture (SPEC-001, F-30): lanes, notes by kind, the strikeline, held frets, and hits. Calibration uses it, and
// it stands in for the highway until that exists.
import type { Fret, Note } from "../../../src/chart/chart";

export type PlainScene = {
  /** The place of the song that is at the strikeline. */
  seconds: number;
  /** In the order of time. */
  notes: readonly Note[];
  /** One for each judged note, from the first. */
  verdicts: readonly ("hit" | "missed")[];
  /** When each of them was first shown, on the scale of `seconds`. */
  shownAt: readonly number[];
  /** From green to orange. */
  held: readonly boolean[];
};

export const travelSeconds = 1.5; // From the top to the strikeline
export const strikeline = 0.85; // Of the height
export const colors = {
  back: "#101018",
  lane: "#2a2a34",
  line: "#ffffff",
  missed: "#66666e",
  open: "#b070ff",
  frets: ["#30c040", "#e04040", "#e8d030", "#4080ff", "#ff9020"],
};
const noteHeight = 14;
const lineHeight = 4;
const flashSeconds = 0.12;

export function drawPlainView(pen: CanvasRenderingContext2D, { seconds, notes, verdicts, shownAt, held }: PlainScene) {
  const { width, height } = pen.canvas;
  const lane = width / 5;
  const line = strikeline * height;
  const heightOf = (time: number) => line * (1 - (time - seconds) / travelSeconds);
  const box = (color: string, x: number, y: number, wide: number, high: number) => {
    pen.fillStyle = color;
    pen.fillRect(x, y, wide, high);
  };
  const colorOf = (fret: Fret) => (fret === 0 ? colors.open : (colors.frets[fret - 1] ?? colors.open));
  /** The place of a note in its lane, or over all lanes if it is open. */
  const placeOf = (fret: Fret) => (fret === 0 ? { x: 0, wide: width } : { x: (fret - 1) * lane + 8, wide: lane - 16 });

  box(colors.back, 0, 0, width, height);
  for (let i = 1; i < 5; i++) box(colors.lane, i * lane - 1, 0, 2, height);
  held.forEach((isHeld, i) => {
    if (isHeld) box(colors.frets[i] ?? colors.line, i * lane + 4, line + 12, lane - 8, 10);
  });
  box(colors.line, 0, line - lineHeight / 2, width, lineHeight);

  for (const [i, note] of notes.entries()) {
    if (note.seconds > seconds + travelSeconds) break;
    const verdict = verdicts[i];
    const y = heightOf(note.seconds);
    for (const { fret, end } of note.frets) {
      const { x, wide } = placeOf(fret);
      const color = verdict === "missed" ? colors.missed : colorOf(fret);
      if (end.seconds > note.seconds && end.seconds > seconds - travelSeconds) {
        const bottom = verdict === "hit" ? Math.min(y, line) : y;
        const top = heightOf(end.seconds);
        if (top < bottom) box(color, x + wide / 2 - 3, top, 6, bottom - top);
      }
      if (verdict === "hit") {
        // It leaves the lane, and its place at the strikeline lights up for a moment
        const since = seconds - (shownAt[i] ?? Number.NEGATIVE_INFINITY);
        if (since >= 0 && since < flashSeconds) {
          box(colors.line, x, line - noteHeight, wide, 2 * noteHeight);
        }
        continue;
      }
      if (y > height + noteHeight) continue;
      box(color, x, y - noteHeight / 2, wide, noteHeight);
      // A bright middle needs no strum, and a dark one is a tap
      if (note.type !== "strum") {
        box(note.type === "hopo" ? colors.line : colors.back, x + wide / 4, y - 3, wide / 2, 6);
      }
    }
  }
}
