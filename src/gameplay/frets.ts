// Which frets are down, as one bit for each. An open note has none.
import type { Fret, Note } from "../chart/chart";

export const bitOf = (fret: Fret) => (fret === 0 ? 0 : 1 << (fret - 1));
export const bitsOf = (frets: Note["frets"]) => frets.reduce((bits, { fret }) => bits | bitOf(fret), 0);

/** Whether these frets play the note (SPEC-001, F-23). */
export function fretsFit({ frets, type }: Pick<Note, "frets" | "type">, held: number) {
  const wanted = bitsOf(frets);
  if (held === wanted) return true;
  if (frets[0]?.fret === 0 || (frets.length > 1 && type === "strum")) return false;
  return (held ^ wanted) < (wanted & -wanted); // The only differences are below the lowest fret of the note
}

/** Whether only frets of this note are held. */
export const isPart = ({ frets }: Pick<Note, "frets">, held: number) => (held & ~bitsOf(frets)) === 0;
