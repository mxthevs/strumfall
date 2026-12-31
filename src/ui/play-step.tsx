import { useEffect, useRef } from "preact/hooks";
import { KeyList } from "./key-hints";
import { PlayOptions, type PlayOptionsProps } from "./play-options";
import { type CheckSong, SongCheckResult, type SongCheckResultProps } from "./song-check";

export type GuitarView = {
  text: string;
  canChoose: boolean;
  /** Must run directly in the click, because the browser then shows its list. */
  choose: () => void;
};
/** What the step before a song needs from the game. */
export type Preparation = PlayOptionsProps & { checkSong: CheckSong; guitar: GuitarView };

const KEYS = [
  { keys: "A S J K L", does: "Frets" },
  { keys: "↑ ↓", does: "Strum" },
  { keys: "Esc", does: "Pause" },
];

type PlayStepProps = Omit<SongCheckResultProps, "checkSong"> & { preparation: Preparation };

/** The last step before a song: whether everything is there, how to play, and Play (SPEC-009, F-1, F-20, and F-23). */
export function PlayStep({ preparation, ...check }: PlayStepProps) {
  const { guitar, settings, changeSettings, checkSong } = preparation;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="play-step">
      <h3 ref={heading} tabIndex={-1} className="only-heard">
        Play
      </h3>
      <SongCheckResult {...check} checkSong={checkSong} />
      <PlayOptions {...{ settings, changeSettings }} />
      <div className="play-devices">
        <KeyList hints={KEYS} />
        <p role="status">{guitar.text}</p>
        {guitar.canChoose && (
          <button type="button" onClick={guitar.choose}>
            Choose the guitar
          </button>
        )}
      </div>
    </div>
  );
}
