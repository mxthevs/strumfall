import { useEffect, useRef, useState } from "preact/hooks";

/** What opening a song has shown. */
export type SongCheck =
  | {
      files: number;
      /** Files of a kind that the game does not know. */
      unknownFiles: number;
      notices: readonly string[];
    }
  | { problem: { what: string; action: string } };
export type CheckSong = (songId: string) => Promise<SongCheck>;

const filesWords = (files: number) => `${files} ${files === 1 ? "file" : "files"}`;

function audioWords({ files, unknownFiles }: { files: number; unknownFiles: number }) {
  if (!unknownFiles) return `Ready, ${filesWords(files)}`;
  return `${filesWords(unknownFiles)} of ${files} cannot be played`;
}

type SongCheckProps = { songId: string; notes: number; checkSong: CheckSong; openLibrary: () => void };

/** The last step until songs can be played: whether everything for it is there (SPEC-008, F-24). */
export function SongCheckResult({ songId, notes, checkSong, openLibrary }: SongCheckProps) {
  const [check, setCheck] = useState<SongCheck | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    let isOver = false;
    setCheck(null);
    void checkSong(songId).then((result) => {
      if (!isOver) setCheck(result);
    });
    return () => {
      isOver = true;
    };
  }, [songId, checkSong]);
  return (
    <div className="song-check">
      <h3 ref={heading} tabIndex={-1}>
        This song cannot be played yet
      </h3>
      <p>The part of the game that plays songs is still being made. Until then, the game checks your files.</p>
      <div aria-live="polite">
        {!check && <p>Checking the song...</p>}
        {check && "problem" in check && (
          <>
            <p>
              <strong>{check.problem.what}</strong>
            </p>
            <p>{check.problem.action}</p>
          </>
        )}
        {check && !("problem" in check) && (
          <>
            <dl>
              <dt>Chart</dt>
              <dd>Ready, {notes} notes</dd>
              <dt>Audio</dt>
              <dd>{audioWords(check)}</dd>
            </dl>
            {check.notices.length > 0 && (
              <ul aria-label="About this chart">
                {check.notices.map((notice) => {
                  return <li key={notice}>{notice}</li>;
                })}
              </ul>
            )}
          </>
        )}
      </div>
      {check && "problem" in check && (
        <button type="button" onClick={openLibrary}>
          Open the library
        </button>
      )}
    </div>
  );
}
