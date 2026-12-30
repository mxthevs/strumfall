import { render } from "preact";
import { DeletePanel, type DeletePanelProps } from "./delete-panel";
import { LibraryPanel, type LibraryPanelProps } from "./library-panel";
import { LogPanel, type LogPanelProps } from "./log-panel";
import { Messages, type MessagesProps } from "./messages";

export type PageProps = MessagesProps & { log: LogPanelProps; deletion: DeletePanelProps; library: LibraryPanelProps };

function Page({ log, deletion, library, ...messages }: PageProps) {
  return (
    <>
      <h1>Strumfall</h1>
      <Messages {...messages} />
      <p role="status">The game is ready. You can collect your songs, but not play them yet.</p>
      <LibraryPanel {...library} />
      <LogPanel {...log} />
      <DeletePanel {...deletion} />
    </>
  );
}

export function showPage(place: HTMLElement, props: PageProps) {
  render(<Page {...props} />, place);
}
