import { render } from "preact";
import { useMemo } from "preact/hooks";
import type { LibraryState } from "../library/library";
import { type CalibrationActions, CalibrationPanel, type CalibrationView } from "./calibration-panel";
import { type ControlsActions, ControlsPanel, type ControlsView } from "./controls-panel";
import { type PlayActions, PlayPanel, type PlayView } from "./play-panel";
import { ReportPanel, type ReportSource } from "./report-panel";
import { type SongsActions, SongsPanel } from "./songs-panel";

export type StartActions = {
  controls: ControlsActions;
  songs: SongsActions;
  play: PlayActions;
  calibration: CalibrationActions;
};
export type StartView = { controls: ControlsView; library: LibraryState; play: PlayView; calibration: CalibrationView };
type StartProps = { report: ReportSource; actions: StartActions; view: StartView };

function Start({ report, actions, view }: StartProps) {
  const { library } = view;
  // Kept as it is while only the controls change, because every press would otherwise compare thousands of songs
  const songs = useMemo(() => <SongsPanel library={library} {...actions.songs} />, [library, actions.songs]);
  return (
    <>
      <h1>Strumfall</h1>
      {songs}
      <PlayPanel view={view.play} {...actions.play} />
      <CalibrationPanel {...actions.calibration} view={view.calibration} />
      <ControlsPanel view={view.controls} {...actions.controls} />
      <ReportPanel {...report} />
    </>
  );
}

/** Shows the page again with each new state. */
export function showStart(root: HTMLElement, props: StartProps) {
  render(<Start {...props} />, root);
}
