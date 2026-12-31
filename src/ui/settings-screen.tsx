import { type ControlsActions, ControlsPanel, type ControlsView } from "./controls-panel";
import { PlainScreen } from "./plain-screen";
import { PlayOptions, type PlayOptionsProps } from "./play-options";

export type SettingsProps = PlayOptionsProps & { controls: { view: ControlsView; actions: ControlsActions } };

/** Everything that the player can set (SPEC-010, F-1). */
export function SettingsScreen({ settings, changeSettings, controls, back }: SettingsProps & { back: () => void }) {
  return (
    <PlainScreen title="Settings" status="Everything is kept in this browser" back={back}>
      <PlayOptions {...{ settings, changeSettings }} hasAll />
      <ControlsPanel {...controls} />
    </PlainScreen>
  );
}
