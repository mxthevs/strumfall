import { useState } from "preact/hooks";
import { isTiming, MOST_TIMING, type PlaySettings } from "../settings/play-settings";
import { Switch } from "./song-options";

export type PlayOptionsProps = { settings: PlaySettings; changeSettings: (change: Partial<PlaySettings>) => void };

/** What can be set for playing, before a song and in a pause (SPEC-009, F-20). */
export function PlayOptions({ settings, changeSettings }: PlayOptionsProps) {
  const { volume, timing, hasOptionalStrumming } = settings;
  const [typed, setTyped] = useState<string | null>(null); // Also while it is no number yet, such as "-"
  return (
    <fieldset className="play-options">
      <legend>Settings</legend>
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
      <label className="timing">
        <span>Timing</span>
        <input
          type="number"
          aria-label="Timing"
          min={-MOST_TIMING}
          max={MOST_TIMING}
          aria-describedby="about-timing"
          value={typed ?? timing}
          onInput={({ currentTarget }) => {
            setTyped(currentTarget.value);
            if (isTiming(currentTarget.valueAsNumber)) changeSettings({ timing: currentTarget.valueAsNumber });
          }}
          onBlur={() => setTyped(null)}
        />
        <span id="about-timing">ms. Below zero if you press early, as the result of a song shows</span>
      </label>
      <Switch
        isOn={hasOptionalStrumming}
        onChange={(isOn) => {
          changeSettings({ hasOptionalStrumming: isOn });
        }}
      >
        Optional Strumming: on the keyboard, a fret alone hits a note
      </Switch>
    </fieldset>
  );
}
