import { render } from "preact";
import { ReportPanel, type ReportSource } from "./report-panel";

export function showStart(root: HTMLElement, report: ReportSource) {
  render(
    <>
      <h1>Strumfall</h1>
      <p role="status">Ready. Choosing songs comes with a later step.</p>
      <ReportPanel {...report} />
    </>,
    root,
  );
}
