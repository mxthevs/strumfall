import { render } from "preact";
import { DeletePanel, type DeletePanelProps } from "./delete-panel";
import { LibraryPanel, type LibraryPanelProps } from "./library-panel";
import { LogPanel, type LogPanelProps } from "./log-panel";
import { MainMenu } from "./main-menu";
import { Messages, type MessagesProps } from "./messages";
import { PlainScreen } from "./plain-screen";
import { ProgressNote } from "./progress-note";
import { type SetlistProps, SetlistScreen } from "./setlist-screen";
import { countWords } from "./song-words";
import { type AddDropped, useDrop } from "./use-drop";
import { type Screen, useScreens } from "./use-screens";
import { useClosedSections } from "./use-song-lines";

export type PageProps = MessagesProps & {
  log: LogPanelProps;
  deletion: DeletePanelProps;
  library: LibraryPanelProps;
  setlist: SetlistProps;
  addDropped: AddDropped;
};

const LIBRARY_HINTS = [{ keys: "/", does: "Search" }];

export function Page({ log, deletion, library, setlist, addDropped, ...messages }: PageProps) {
  const { screen, isChoosing, open, back } = useScreens();
  const sections = useClosedSections();
  useDrop(addDropped);
  const { state } = library;
  const songs = state.listing.listed.length;
  const openLibrary = () => open("library");

  const screens: Record<Screen, () => preact.JSX.Element> = {
    menu: () => <MainMenu open={open} songs={songs} isLoaded={state.isLoaded} />,
    songs: () => {
      const choose = () => open("songs", true);
      return <SetlistScreen {...setlist} {...{ sections, isChoosing, choose, back, openLibrary }} library={state} />;
    },
    library: () => {
      return (
        <PlainScreen title="Library" status={countWords(songs)} moreHints={LIBRARY_HINTS} back={back}>
          <LibraryPanel {...library} />
        </PlainScreen>
      );
    },
    about: () => {
      return (
        <PlainScreen title="About" status="Strumfall" back={back}>
          <p>Strumfall plays the songs that you already have. Nothing about them ever leaves your computer.</p>
          <LogPanel {...log} />
          <DeletePanel {...deletion} />
        </PlainScreen>
      );
    },
  };
  return (
    <>
      <div className="notes">
        <Messages {...messages} />
        {screen !== "library" && <ProgressNote step={state.step} openLibrary={openLibrary} />}
      </div>
      {screens[screen]()}
    </>
  );
}

export function showPage(place: HTMLElement, props: PageProps) {
  render(<Page {...props} />, place);
}
