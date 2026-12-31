import { useEffect, useRef, useState } from "preact/hooks";
import type { Part } from "../library/song";

/** What opening a song has shown. */
export type SongCheck =
  | {
      files: number;
      /** Files of a kind that the game does not know. */
      unknownFiles: number;
      notices: readonly string[];
      /** Must run directly in the click or key press, or Safari stays silent. */
      play: () => void;
    }
  | { problem: { what: string; action: string } };
export type CheckSong = (songId: string, part: Part) => Promise<SongCheck>;

const filesWords = (files: number) => `${files} ${files === 1 ? "file" : "files"}`;

function audioWords({ files, unknownFiles }: { files: number; unknownFiles: number }) {
  if (!unknownFiles) return `Ready, ${filesWords(files)}`;
  return `${filesWords(unknownFiles)} of ${files} cannot be played`;
}

export type SongCheckResultProps = { songId: string; part: Part; checkSong: CheckSong; openLibrary: () => void };

/** Whether everything for the song is there, and then the way to play it (SPEC-008, F-24, and SPEC-009, F-1). */
export function SongCheckResult({ songId, part, checkSong, openLibrary }: SongCheckResultProps) {
  const [check, setCheck] = useState<SongCheck | null>(null);
  const play = useRef<HTMLButtonElement>(null);
  const { instrument, difficulty, notes } = part;
  useEffect(() => {
    let isOver = false;
    setCheck(null);
    void checkSong(songId, part).then((result) => {
      if (!isOver) setCheck(result);
    });
    return () => {
      isOver = true;
    };
  }, [songId, instrument, difficulty, checkSong]);
  useEffect(() => play.current?.focus(), [check]);
  if (!check) return <p role="status">Opening the song...</p>;
  if ("problem" in check) {
    return (
      <div className="song-check" role="alert">
        <p>
          <strong>{check.problem.what}</strong>
        </p>
        <p>{check.problem.action}</p>
        <button type="button" onClick={openLibrary}>
          Open the library
        </button>
      </div>
    );
  }
  return (
    <div className="song-check">
      <div className="play-line">
        <button ref={play} type="button" className="play" onClick={check.play}>
          Play
        </button>
        <dl>
          <dt>Chart</dt>
          <dd>Ready, {notes} notes</dd>
          <dt>Audio</dt>
          <dd>{audioWords(check)}</dd>
        </dl>
      </div>
      {check.notices.length > 0 && (
        <ul aria-label="About this chart">
          {check.notices.map((notice) => {
            return <li key={notice}>{notice}</li>;
          })}
        </ul>
      )}
    </div>
  );
}
