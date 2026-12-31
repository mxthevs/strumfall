import { type Explanation, LEAVE, MOVE, SongMenu, SongPicture, Why } from "./song-menu";

export type CalibrationStage =
  /** A song waits for the player. The note says why an earlier one did not count. */
  | { kind: "ready"; number: number; songs: number; note: Explanation | null }
  | { kind: "preparing" | "playing" }
  | { kind: "failed"; problem: Explanation }
  /** In milliseconds. `before` is what is used until the player accepts the new value. */
  | { kind: "result"; value: number; before: number; spread: number; isAccepted: boolean };
export type CalibrationView = {
  /** What the player follows. */
  test: "sound" | "picture";
  stage: CalibrationStage;
  /** Beats at the beginning of each song that do not count. */
  leadBeats: number;
  /** Where the notes are drawn, in the test with pictures. */
  canvas: HTMLCanvasElement | null;
};
export type CalibrationActions = {
  open: () => void;
  goOnWithPicture: () => void;
  /** Must run directly in the click or key press, or Safari stays silent. */
  begin: () => void;
  stopSong: () => void;
  accept: () => void;
  leave: () => void;
};

const TITLES = { sound: "Calibration with sound", picture: "Calibration with pictures" } as const;
const TASKS = {
  sound: "Strum on every click. Listen, and do not look for anything.",
  picture: "Strum when a note reaches the frets. There is no sound.",
} as const;
const HINTS = [...MOVE, LEAVE];

type StageProps<K extends CalibrationStage["kind"]> = {
  test: CalibrationView["test"];
  stage: Extract<CalibrationStage, { kind: K }>;
  actions: CalibrationActions;
};

const Ready = ({ test, stage, leadBeats, actions }: StageProps<"ready"> & Pick<CalibrationView, "leadBeats">) => {
  const { number, songs, note } = stage;
  return (
    <SongMenu label={TITLES[test]} hints={HINTS} back={actions.leave}>
      <h2>{TITLES[test]}</h2>
      {note && <Why {...note} />}
      <p>
        Song {number} of {songs}
      </p>
      <p>
        {TASKS[test]} The first {leadBeats} do not count. On the keyboard, a fret counts as a strum.
      </p>
      <div className="song-buttons">
        <button type="button" onClick={actions.begin}>
          Start this song
        </button>
        <button type="button" onClick={actions.leave}>
          Leave the calibration
        </button>
      </div>
    </SongMenu>
  );
};

const NextTest = () => {
  return (
    <p>
      The second test uses pictures. It matters with a television, or if notes and music seem apart. Otherwise you are
      done.
    </p>
  );
};
const Result = ({ test, stage, actions }: StageProps<"result">) => {
  const { value, before, spread, isAccepted } = stage;
  const name = test === "sound" ? "Timing" : "Picture";
  return (
    <SongMenu label="Result" hints={HINTS} back={actions.leave}>
      <h2>
        {name}: {value} ms
      </h2>
      <p>Your songs differed by {spread} ms.</p>
      <p role="status">
        {isAccepted ? "Saved in your settings." : `Until now, it is ${before} ms. Nothing changes until you use this.`}
      </p>
      {isAccepted && test === "sound" && <NextTest />}
      <div className="song-buttons">
        {!isAccepted && (
          <button type="button" onClick={actions.accept}>
            Use {value} ms
          </button>
        )}
        <button type="button" onClick={actions.leave}>
          {isAccepted ? "Done" : `Keep ${before} ms`}
        </button>
        {isAccepted && test === "sound" && (
          <button type="button" onClick={actions.goOnWithPicture}>
            Test with pictures
          </button>
        )}
      </div>
    </SongMenu>
  );
};

const Failed = ({ stage, actions }: Pick<StageProps<"failed">, "stage" | "actions">) => {
  return (
    <SongMenu label="Problem" hints={HINTS} back={actions.leave}>
      <Why {...stage.problem} />
      <div className="song-buttons">
        <button type="button" onClick={actions.begin}>
          Try again
        </button>
        <button type="button" onClick={actions.leave}>
          Leave the calibration
        </button>
      </div>
    </SongMenu>
  );
};

/** Finds the timing of the player, and the delay of the display (SPEC-010, F-18 to F-24). */
export function CalibrationScreen({ state, actions }: { state: CalibrationView; actions: CalibrationActions }) {
  const { test, stage, leadBeats, canvas } = state;
  return (
    <div className="song-screen">
      <div className="song-stage">
        {canvas && <SongPicture canvas={canvas} />}
        {stage.kind === "playing" && (
          <>
            {test === "sound" && <p className="playing-title">Strum on every click.</p>}
            <button type="button" className="pause" onClick={actions.stopSong}>
              Stop
            </button>
          </>
        )}
      </div>
      {stage.kind === "ready" && <Ready {...{ test, stage, leadBeats, actions }} />}
      {stage.kind === "preparing" && (
        <SongMenu label="Preparing" hints={[LEAVE]} back={actions.leave}>
          <p role="status">Getting ready...</p>
        </SongMenu>
      )}
      {stage.kind === "failed" && <Failed {...{ stage, actions }} />}
      {stage.kind === "result" && <Result key={String(stage.isAccepted)} {...{ test, stage, actions }} />}
    </div>
  );
}
