import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { DeviceKind } from "../settings/controls";
import { type CalibrationActions, CalibrationScreen, type CalibrationView } from "./calibration-screen";
import { DeletePanel, type DeletePanelProps } from "./delete-panel";
import { KeyNote, type NeedsKey } from "./key-note";
import { LibraryPanel, type LibraryPanelProps } from "./library-panel";
import { LogPanel, type LogPanelProps } from "./log-panel";
import { MainMenu, type MenuMusic } from "./main-menu";
import { Messages, type MessagesProps } from "./messages";
import { PlainScreen } from "./plain-screen";
import { ProgressNote } from "./progress-note";
import { type SetlistProps, SetlistScreen } from "./setlist-screen";
import { type SettingsProps, SettingsScreen } from "./settings-screen";
import { type PlayActions, type PlayedSong, SongScreen } from "./song-screen";
import { countWords } from "./song-words";
import { type AddDropped, useDrop } from "./use-drop";
import { type Screen, useScreens } from "./use-screens";
import { useClosedSections } from "./use-song-lines";
import { UsedDevice } from "./used-device";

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
  };
  controls: SettingsProps["controls"];
  /** The state is null outside of a calibration. */
  calibration: { state: CalibrationView | null; actions: CalibrationActions };
  usedDevice: DeviceKind;
  needsKey: NeedsKey;
  addDropped: AddDropped;
};

const LIBRARY_HINTS = [{ keys: "/", does: "Search" }];

export function Page(props: PageProps) {
  const {
    log,
    deletion,
    library,
    setlist,
    music,
    song,
    addDropped,
    controls,
    calibration,
    usedDevice,
    needsKey,
    ...messages
  } = props;
  const { screen, isChoosing, open, back } = useScreens();
  const sections = useClosedSections();
  useDrop(addDropped);
  const { state } = library;
  const { settings, changeSettings } = setlist.preparation;
  const songs = state.listing.listed.length;
  const openLibrary = () => open("library");
  const [songToShow, setSongToShow] = useState<string | null>(null);
  const showSong = (songId: string) => {
    setlist.changeChoice({ songId });
    setSongToShow(songId);
    open("songs");
  };

  const { actions, state: played } = song;
  // Leaving a song leads to its place in the list, and so does the back button of the browser (F-8 and F-18)
  useEffect(() => {
    if (!isChoosing) actions.leave();
  }, [isChoosing]);
  useEffect(() => calibration.actions.leave, [screen]);
  useEffect(() => {
    document.documentElement.classList.toggle("by-pad", usedDevice !== "keyboard");
  }, [usedDevice]);
  const isPlaying = [played?.stage.kind, calibration.state?.stage.kind].includes("playing");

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
    settings: () => {
      return <SettingsScreen {...{ settings, changeSettings, controls, back }} calibrate={calibration.actions.open} />;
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
    <UsedDevice.Provider value={usedDevice}>
      {!isPlaying && (
        <div className="notes">
          <KeyNote needsKey={needsKey} />
          <Messages {...messages} />
          {screen !== "library" && !played && <ProgressNote step={state.step} openLibrary={openLibrary} />}
        </div>
      )}
      {played ? (
        <SongScreen playing={played} actions={{ ...actions, leave: back }} {...{ settings, changeSettings }} />
      ) : (
        !calibration.state && screens[screen]()
      )}
      {calibration.state && <CalibrationScreen state={calibration.state} actions={calibration.actions} />}
    </UsedDevice.Provider>
  );
}

export function showPage(place: HTMLElement, props: PageProps) {
  render(<Page {...props} />, place);
}
