import { MOST_TIMING } from "../settings/play-settings";
import type { PlayOptionsProps } from "./play-options";

export type SongResult = {
  notes: number;
  hits: number;
  longestCombo: number;
  wrongStrums: number;
  /** How late the presses were on average, negative if early. Null without a hit. */
  averageMs: number | null;
  /** The setting that they were corrected with. */
  timing: number;
};

const ON_TIME = 5; // Milliseconds. Less is chance

const averageWords = (average: number) => {
  if (average === 0) return "On time";
  return `${Math.abs(average)} ms ${average < 0 ? "early" : "late"} on average`;
};

/** What was judged in a song, and what the average says about the timing (SPEC-009, F-18 and D-3). */
export function ResultTable({ result, settings, changeSettings }: PlayOptionsProps & { result: SongResult }) {
  const { notes, hits, longestCombo, wrongStrums, averageMs, timing } = result;
  const average = averageMs === null ? null : Math.round(averageMs);
  const better = Math.max(-MOST_TIMING, Math.min(MOST_TIMING, timing + (average ?? 0)));
  return (
    <div className="song-result">
      <p className="hits">
        <strong>{hits}</strong> of {notes} notes hit
      </p>
      <dl>
        <dt>Longest combo</dt>
        <dd>{longestCombo}</dd>
        <dt>Wrong strums</dt>
        <dd>{wrongStrums}</dd>
        {average !== null && (
          <>
            <dt>Presses</dt>
            <dd>{averageWords(average)}</dd>
          </>
        )}
      </dl>
      {average !== null && Math.abs(average) >= ON_TIME && better !== timing && (
        <p>
          If you were in time with the music, the timing should be {better} ms.{" "}
          {settings.timing === better ? (
            <strong>It is now.</strong>
          ) : (
            <button type="button" onClick={() => changeSettings({ timing: better })}>
              Set it
            </button>
          )}
        </p>
      )}
    </div>
  );
}
