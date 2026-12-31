// The lines of a song list on the page: its songs, and a line above each section (SPEC-008, F-30).
import type { ListSection } from "./list-sections";
import type { SortedEntry } from "./setlist";

export type SectionLine = { kind: "section"; section: ListSection; songs: number; isClosed: boolean };
export type SongLine = {
  kind: "song";
  entry: SortedEntry;
  /** Its place among all songs, from 1, also of those in closed sections. */
  number: number;
};
export type Line = SectionLine | SongLine;

/** Songs of closed sections have no line. */
export function linesOf(entries: readonly SortedEntry[], closed: ReadonlySet<string>): Line[] {
  const lines: Line[] = [];
  let above = null as SectionLine | null;
  for (const [i, entry] of entries.entries()) {
    const { section } = entry;
    if (section.key !== above?.section.key) {
      above = { kind: "section", section, songs: 0, isClosed: section.name !== null && closed.has(section.key) };
      if (section.name !== null) lines.push(above);
    }
    above.songs += 1;
    if (!above.isClosed) lines.push({ kind: "song", entry, number: i + 1 });
  }
  return lines;
}

export const sectionOfLine = (line: Line): ListSection => (line.kind === "section" ? line.section : line.entry.section);

/** Where the player looks for songs: at a song, or at a section that hides them. */
export const isStop = (line: Line | undefined) => line?.kind === "song" || line?.isClosed === true;

/** The place of the next section, or the beginning of this one, and then of the one before. */
export function jumpFrom(lines: readonly Line[], from: number, by: 1 | -1): number {
  let before = "";
  const starts: number[] = [];
  for (const [i, line] of lines.entries()) {
    const { key } = sectionOfLine(line);
    if (key === before || !isStop(line)) continue;
    starts.push(i);
    before = key;
  }
  if (by > 0) return starts.find((start) => start > from) ?? lines.length - 1;
  return starts.findLast((start) => start < from) ?? starts[0] ?? 0;
}
