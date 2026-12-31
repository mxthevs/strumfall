import { type ControlsActions, ControlsPanel, type ControlsView } from "./controls-panel";
import { PlainScreen } from "./plain-screen";
import { PlayOptions, type PlayOptionsProps } from "./play-options";

export type SettingsProps = PlayOptionsProps & { controls: { view: ControlsView; actions: ControlsActions } };
type SettingsScreenProps = SettingsProps & { calibrate: () => void; back: () => void };

/** Everything that the player can set (SPEC-010, F-1). */
export function SettingsScreen({ settings, changeSettings, controls, calibrate, back }: SettingsScreenProps) {
  return (
    <PlainScreen title="Settings" status="Everything is kept in this browser" back={back}>
      <div className="settings">
        <PlayOptions {...{ settings, changeSettings }} hasAll />
        <section aria-labelledby="calibration-title">
          <h2 id="calibration-title">Calibration</h2>
          <p>
            Finds your timing in about a minute. Do it again after you change headphones, speakers, or the display. The
            game cannot know which value belongs to them.
          </p>
          <button type="button" onClick={calibrate}>
            Calibrate
          </button>
        </section>
        <ControlsPanel {...controls} />
      </div>
    </PlainScreen>
  );
}
