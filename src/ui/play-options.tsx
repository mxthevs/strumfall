import { useState } from "preact/hooks";
import { isTiming, MOST_TIMING, type PlaySettings } from "../settings/play-settings";
import { Switch } from "./song-options";

export type PlayOptionsProps = { settings: PlaySettings; changeSettings: (change: Partial<PlaySettings>) => void };

type MillisecondsProps = { label: string; about: string; value: number; onValue: (value: number) => void };
const Milliseconds = ({ label, about, value, onValue }: MillisecondsProps) => {
  const [typed, setTyped] = useState<string | null>(null); // Also while it is no number yet, such as "-"
  const id = `about-${label.toLowerCase()}`;
  return (
    <label className="milliseconds">
      <span>{label}</span>
      <input
        type="number"
        aria-label={label}
        min={-MOST_TIMING}
        max={MOST_TIMING}
        aria-describedby={id}
        value={typed ?? value}
        onInput={({ currentTarget }) => {
          setTyped(currentTarget.value);
          if (isTiming(currentTarget.valueAsNumber)) onValue(currentTarget.valueAsNumber);
        }}
        onBlur={() => setTyped(null)}
      />
      <span id={id}>{about}</span>
    </label>
  );
};

/** What can be set for playing, in the settings, before a song, and in a pause (SPEC-009, F-20, and SPEC-010, F-2). */
export function PlayOptions({ settings, changeSettings, hasAll }: PlayOptionsProps & { hasAll?: true }) {
  const { volume, timing, picture, hasOptionalStrumming, isLefty } = settings;
  return (
    <fieldset className="play-options">
      <legend>{hasAll ? <h2>Playing</h2> : "Settings"}</legend>
      <label>
        <span>Volume</span>
        <input
          type="range"
          aria-label="Volume"
          min={0}
          max={100}
          value={volume}
          onInput={({ currentTarget }) => changeSettings({ volume: currentTarget.valueAsNumber })}
        />
        <span>{volume}%</span>
      </label>
      <Milliseconds
        label="Timing"
        about="ms. Below zero if you press early, as the result of a song shows"
        value={timing}
        onValue={(next) => changeSettings({ timing: next })}
      />
      {hasAll && (
        <Milliseconds
          label="Picture"
          about="ms by which the notes are drawn earlier, for a slow display"
          value={picture}
          onValue={(next) => changeSettings({ picture: next })}
        />
      )}
      <Switch isOn={hasOptionalStrumming} onChange={(isOn) => changeSettings({ hasOptionalStrumming: isOn })}>
        Optional Strumming: on a keyboard or controller, a fret alone hits a note
      </Switch>
      <Switch isOn={isLefty} onChange={(isOn) => changeSettings({ isLefty: isOn })}>
        Lefty Flip: green is on the right
      </Switch>
    </fieldset>
  );
}
