import type { Part, Song } from "../library/song";

export const INSTRUMENT_NAMES: Readonly<Record<Part["instrument"], string>> = {
  lead: "Guitar",
  coop: "Co-op guitar",
  rhythm: "Rhythm guitar",
  bass: "Bass",
};
export const DIFFICULTY_NAMES: Readonly<Record<Part["difficulty"], string>> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
  expert: "Expert",
};

/** Such as "Guitar (Easy, Expert), Bass (Expert)". */
export function partWords(parts: readonly Part[]): string {
  const byInstrument = Map.groupBy(parts, ({ instrument }) => instrument);
  return [...byInstrument]
    .map(([name, group]) => {
      return `${INSTRUMENT_NAMES[name]} (${group.map(({ difficulty }) => DIFFICULTY_NAMES[difficulty]).join(", ")})`;
    })
    .join(", ");
}

/** The mark goes before a length that is only an estimate. */
export function lengthWords(length: Song["length"], mark = "about "): string {
  if (!length) return "";
  const seconds = Math.round(length.ms / 1000);
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return length.isEstimate ? `${mark}${time}` : time;
}

export const songName = ({ title, artist }: Song) => (artist ? `${title}, ${artist}` : title);
export const countWords = (songs: number) => `${songs} ${songs === 1 ? "song" : "songs"}`;
