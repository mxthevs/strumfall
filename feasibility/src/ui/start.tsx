import { render } from "preact";
import { useMemo } from "preact/hooks";
import type { LibraryState } from "../library/library";
import { type ControlsActions, ControlsPanel, type ControlsView } from "./controls-panel";
import { ReportPanel, type ReportSource } from "./report-panel";
import { SongsPanel } from "./songs-panel";

export type StartActions = ControlsActions & { add: (files: readonly File[]) => void };
export type StartView = { controls: ControlsView; library: LibraryState };
type StartProps = { report: ReportSource; actions: StartActions; view: StartView };

function Start({ report, actions, view }: StartProps) {
  const { library } = view;
  // Kept as it is while only the controls change, because every press would otherwise compare thousands of songs
  const songs = useMemo(() => <SongsPanel library={library} add={actions.add} />, [library, actions.add]);
  return (
    <>
      <h1>Strumfall</h1>
      {songs}
      <ControlsPanel view={view.controls} choose={actions.choose} check={actions.check} />
      <ReportPanel {...report} />
    </>
  );
}

/** Shows the page again with each new state. */
export function showStart(root: HTMLElement, props: StartProps) {
  render(<Start {...props} />, root);
}
