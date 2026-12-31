import { useEffect, useState } from "preact/hooks";
import type { Part, Song } from "../library/song";
import { PlayOptions, type PlayOptionsProps } from "./play-options";
import { type Explanation, LEAVE, MOVE, SongMenu, SongPicture, Why } from "./song-menu";
import { ResultTable, type SongResult } from "./song-result";
import { DIFFICULTY_NAMES, INSTRUMENT_NAMES } from "./song-words";

export type SongStage =
  | { kind: "preparing" | "playing" }
  /** Without a reason, the player did it. */
  | { kind: "paused"; why: Explanation | null }
  | { kind: "failed"; problem: Explanation }
  | { kind: "over"; result: SongResult };
export type PlayedSong = {
  song: Song;
  part: Part;
  stage: SongStage;
  combo: number;
  /** Where the notes are drawn. Another one comes when the browser has taken the picture away. */
  canvas: HTMLCanvasElement;
  /** Files that could not be played. */
  silentFiles: number;
};
/** All but "leave" and "pause" must run directly in the click or key press, or Safari stays silent. */
export type PlayActions = { goOn: () => void; beginAgain: () => void; pause: () => void; leave: () => void };

const TITLE_MS = 6000;

const SongName = ({ song, part }: Pick<PlayedSong, "song" | "part">) => {
  return (
    <div>
      <h1 dir="auto">{song.title}</h1>
      <p dir="auto">{song.artist}</p>
      <p>
        {INSTRUMENT_NAMES[part.instrument]}, {DIFFICULTY_NAMES[part.difficulty]}
      </p>
    </div>
  );
};
const SilentFiles = ({ silentFiles }: Pick<PlayedSong, "silentFiles">) => {
  if (!silentFiles) return null;
  return (
    <p>{silentFiles === 1 ? "1 audio file" : `${silentFiles} audio files`} cannot be played and will be silent.</p>
  );
};

type SongScreenProps = PlayOptionsProps & { playing: PlayedSong; actions: PlayActions };

const Paused = ({ why, playing, actions, ...options }: SongScreenProps & { why: Explanation | null }) => {
  return (
    <SongMenu label="Pause" hints={MOVE}>
      <h2>Paused</h2>
      {why && <Why {...why} />}
      <div className="song-buttons">
        <button type="button" onClick={actions.goOn}>
          Continue
        </button>
        <button type="button" onClick={actions.beginAgain}>
          Start again
        </button>
        <button type="button" onClick={actions.leave}>
          Leave the song
        </button>
      </div>
      <SongName {...playing} />
      <SilentFiles {...playing} />
      <PlayOptions {...options} />
    </SongMenu>
  );
};

const Failed = ({ problem, actions }: { problem: Explanation; actions: PlayActions }) => {
  return (
    <SongMenu label="Problem" hints={[...MOVE, LEAVE]} back={actions.leave}>
      <div role="alert">
        <h2>{problem.what}</h2>
        <p>{problem.action}</p>
      </div>
      <div className="song-buttons">
        <button type="button" onClick={actions.goOn}>
          Try again
        </button>
        <button type="button" onClick={actions.leave}>
          Back to the songs
        </button>
      </div>
    </SongMenu>
  );
};

const Over = ({ result, playing, actions, ...options }: SongScreenProps & { result: SongResult }) => {
  return (
    <SongMenu label="Result" hints={[...MOVE, LEAVE]} back={actions.leave}>
      <SongName {...playing} />
      <SilentFiles {...playing} />
      <ResultTable {...options} result={result} />
      <div className="song-buttons">
        <button type="button" onClick={actions.beginAgain}>
          Play again
        </button>
        <button type="button" onClick={actions.leave}>
          Back to the songs
        </button>
      </div>
    </SongMenu>
  );
};

/** The title leaves after a moment. The combo stays beside the notes (F-15). */
function WhilePlaying({ playing, pause }: { playing: PlayedSong; pause: () => void }) {
  const [hasTitle, setHasTitle] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setHasTitle(false), TITLE_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      {hasTitle && (
        <div className="playing-title">
          <SongName {...playing} />
          <SilentFiles {...playing} />
        </div>
      )}
      {playing.combo > 0 && (
        <p className="combo">
          <strong>{playing.combo}</strong> Combo
        </p>
      )}
      <button type="button" className="pause" onClick={pause}>
        Pause
      </button>
    </>
  );
}

const Preparing = ({ playing, leave }: { playing: PlayedSong; leave: () => void }) => {
  return (
    <SongMenu label="Preparing" hints={[LEAVE]} back={leave}>
      <SongName {...playing} />
      <p role="status">Getting ready...</p>
      <div className="song-buttons">
        <button type="button" onClick={leave}>
          Leave the song
        </button>
      </div>
    </SongMenu>
  );
};

/** A song from Play to its result (SPEC-009). */
export function SongScreen(props: SongScreenProps) {
  const { playing, actions } = props;
  const { stage, canvas } = playing;
  return (
    <div className="song-screen">
      <div className="song-stage">
        <SongPicture canvas={canvas} />
        {stage.kind === "playing" && <WhilePlaying playing={playing} pause={actions.pause} />}
      </div>
      {stage.kind === "preparing" && <Preparing playing={playing} leave={actions.leave} />}
      {stage.kind === "paused" && <Paused {...props} why={stage.why} />}
      {stage.kind === "failed" && <Failed problem={stage.problem} actions={actions} />}
      {stage.kind === "over" && <Over {...props} result={stage.result} />}
    </div>
  );
}
