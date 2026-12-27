import { render } from "preact";
import { type ControlsActions, ControlsPanel, type ControlsView } from "./controls-panel";
import { ReportPanel, type ReportSource } from "./report-panel";

/** Shows the page again with each new state of the controls. */
export function showStart(root: HTMLElement, report: ReportSource, actions: ControlsActions, controls: ControlsView) {
  render(
    <>
      <h1>Strumfall</h1>
      <p role="status">Ready. Choosing songs comes with a later step.</p>
      <ControlsPanel view={controls} {...actions} />
      <ReportPanel {...report} />
    </>,
    root,
  );
}
