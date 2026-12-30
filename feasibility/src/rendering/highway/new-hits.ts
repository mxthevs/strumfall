// Finds the notes that were hit since the last frame, because sparks fly only once for each.
import type { Note } from "../../../../src/chart/chart";
import type { HighwayMoment } from "./highway-state";

const NEW_SECONDS = 0.1; // Hits from before a pause set off nothing

export function createHitWatch() {
  let judged = 0; // Notes that were already looked at
  return {
    restart() {
      judged = 0;
    },
    newHits({ song, seconds, verdicts, shownAt }: HighwayMoment): Note[] {
      const found: Note[] = [];
      for (; judged < verdicts.length; judged++) {
        const since = seconds - (shownAt[judged] ?? seconds);
        const note = song.notes[judged];
        if (note && verdicts[judged] === "hit" && since >= 0 && since <= NEW_SECONDS) found.push(note);
      }
      return found;
    },
  };
}
