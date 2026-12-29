import { render } from "preact";
import { DeletePanel, type DeletePanelProps } from "./delete-panel";
import { LogPanel, type LogPanelProps } from "./log-panel";
import { Messages, type MessagesProps } from "./messages";

export type PageProps = MessagesProps & { log: LogPanelProps; deletion: DeletePanelProps };

function Page({ log, deletion, ...messages }: PageProps) {
  return (
    <>
      <h1>Strumfall</h1>
      <Messages {...messages} />
      <p role="status">The game is ready. There is nothing to play yet.</p>
      <LogPanel {...log} />
      <DeletePanel {...deletion} />
    </>
  );
}

export function showPage(place: HTMLElement, props: PageProps) {
  render(<Page {...props} />, place);
}
