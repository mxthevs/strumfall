import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { DeletePanel, type DeletePanelProps } from "./delete-panel";
import { LibraryPanel, type LibraryPanelProps } from "./library-panel";
import { LogPanel, type LogPanelProps } from "./log-panel";
import { MainMenu, type MenuMusic } from "./main-menu";
import { Messages, type MessagesProps } from "./messages";
import { PlainScreen } from "./plain-screen";
import { ProgressNote } from "./progress-note";
import { type SetlistProps, SetlistScreen } from "./setlist-screen";
import { type PlayActions, type PlayedSong, SongScreen } from "./song-screen";
import { countWords } from "./song-words";
import { type AddDropped, useDrop } from "./use-drop";
import { type Screen, useScreens } from "./use-screens";
import { useClosedSections } from "./use-song-lines";

export type PageProps = MessagesProps & {
  log: LogPanelProps;
  deletion: DeletePanelProps;
  library: LibraryPanelProps;
  setlist: SetlistProps;
  music: MenuMusic;
  song: {
    /** Null while no song is played. */
    state: PlayedSong | null;
    actions: PlayActions;
    /** Begins to read keyboard and guitar for playing. Gives a way to stop. */
    openDevices: () => () => void;
  };
  addDropped: AddDropped;
};

const LIBRARY_HINTS = [{ keys: "/", does: "Search" }];

export function Page({ log, deletion, library, setlist, music, song, addDropped, ...messages }: PageProps) {
  const { screen, isChoosing, open, back } = useScreens();
  const sections = useClosedSections();
  useDrop(addDropped);
  const { state } = library;
  const songs = state.listing.listed.length;
  const openLibrary = () => open("library");
  const [songToShow, setSongToShow] = useState<string | null>(null);
  const showSong = (songId: string) => {
    setlist.changeChoice({ songId });
    setSongToShow(songId);
    open("songs");
  };

  const { openDevices, actions, state: played } = song;
  const needsDevices = isChoosing || played !== null;
  useEffect(() => (needsDevices ? openDevices() : undefined), [needsDevices, openDevices]);
  // Leaving a song leads to its place in the list, and so does the back button of the browser (F-8 and F-18)
  useEffect(() => {
    if (!isChoosing) actions.leave();
  }, [isChoosing]);
  const isPlaying = played?.stage.kind === "playing";

  const screens: Record<Screen, () => preact.JSX.Element> = {
    menu: () => <MainMenu {...{ open, songs, music, showSong }} isLoaded={state.isLoaded} />,
    songs: () => {
      const choose = () => open("songs", true);
      const onShown = () => setSongToShow(null);
      return (
        <SetlistScreen
          {...{ ...setlist, sections, isChoosing, choose, back, openLibrary, songToShow, onShown }}
          library={state}
        />
      );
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
      {!isPlaying && (
        <div className="notes">
          <Messages {...messages} />
          {screen !== "library" && !played && <ProgressNote step={state.step} openLibrary={openLibrary} />}
        </div>
      )}
      {played ? (
        <SongScreen
          playing={played}
          actions={{ ...actions, leave: back }}
          settings={setlist.preparation.settings}
          changeSettings={setlist.preparation.changeSettings}
        />
      ) : (
        screens[screen]()
      )}
    </>
  );
}

export function showPage(place: HTMLElement, props: PageProps) {
  render(<Page {...props} />, place);
}
