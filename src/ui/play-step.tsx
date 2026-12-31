import { useEffect, useRef } from "preact/hooks";
import { type Control, FRET_CONTROLS } from "../settings/controls";
import { type ControlsView, keyName } from "./controls-panel";
import { KeyNames } from "./key-hints";
import { PlayOptions, type PlayOptionsProps } from "./play-options";
import { type CheckSong, SongCheckResult, type SongCheckResultProps } from "./song-check";

export type GuitarView = {
  text: string;
  canChoose: boolean;
  /** Must run directly in the click, because the browser then shows its list. */
  choose: () => void;
};
/** What the step before a song needs from the game. */
export type Preparation = PlayOptionsProps & {
  checkSong: CheckSong;
  controls: Pick<ControlsView, "guitar" | "assignments" | "keyNames">;
};

/** How to play with the keyboard, as it is assigned. */
const keysToPlay = ({ assignments, keyNames }: Preparation["controls"]) => {
  const names = (controls: readonly Control[]) => {
    return controls.map((control) => keyName(assignments.keyboard[control], keyNames)).join(" ");
  };
  return [
    { keys: names(FRET_CONTROLS), does: "Frets" },
    { keys: names(["strum-up", "strum-down"]), does: "Strum" },
    { keys: names(["pause"]), does: "Pause" },
  ];
};

type PlayStepProps = Omit<SongCheckResultProps, "checkSong"> & { preparation: Preparation };

/** The last step before a song: whether everything is there, how to play, and Play (SPEC-009, F-1, F-20, and F-23). */
export function PlayStep({ preparation, ...check }: PlayStepProps) {
  const { controls, settings, changeSettings, checkSong } = preparation;
  const { guitar } = controls;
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
        <KeyNames hints={keysToPlay(controls)} />
        <p role="status">{guitar.text}</p>
        {guitar.canChoose && (
          <button type="button" data-needs-key onClick={guitar.choose}>
            Choose the guitar
          </button>
        )}
      </div>
    </div>
  );
}
