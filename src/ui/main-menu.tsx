import { useEffect, useRef, useState } from "preact/hooks";
import { KeyList } from "./key-hints";
import { type MenuAction, useMenuActions } from "./menu-actions";
import { type MusicActions, MusicPlayer, type MusicState } from "./music-player";
import { countWords } from "./song-words";
import type { Screen } from "./use-screens";

const ENTRIES: readonly { screen: Screen; label: string }[] = [
  { screen: "songs", label: "Songs" },
  { screen: "library", label: "Library" },
  { screen: "settings", label: "Settings" },
  { screen: "about", label: "About" },
];
const HINTS = [
  { keys: "↑ ↓", does: "Move" },
  { keys: "Enter", does: "Choose" },
];
const FRETS = ["green", "red", "yellow", "blue", "orange"] as const;

const musicHints = (isPlaying: boolean) => {
  return [
    { keys: "P", does: isPlaying ? "Pause" : "Play" },
    { keys: "N", does: "Next song" },
    { keys: "S", does: "Show song" },
  ];
};

/** Null while there is nothing to play. */
export type MenuMusic = MusicActions & { state: MusicState | null };
export type MainMenuProps = {
  open: (screen: Screen) => void;
  songs: number;
  isLoaded: boolean;
  music: MenuMusic;
  /** Opens the song list at this song. */
  showSong: (songId: string) => void;
};

export function MainMenu({ open, songs, isLoaded, music, showSong }: MainMenuProps) {
  const list = useRef<HTMLElement>(null);
  const [chosen, setChosen] = useState(0);
  // The focus goes along, so that screen readers agree about the choice. The page itself may not have the focus
  const choose = (index: number) => {
    const place = (index + ENTRIES.length) % ENTRIES.length;
    setChosen(place);
    list.current?.querySelectorAll("button")[place]?.focus();
  };
  useEffect(() => choose(0), []);
  useEffect(() => {
    music.enter();
    return music.leave;
  }, []);
  const { state } = music;
  const showCurrent = () => state && showSong(state.song.id);

  const moves: Partial<Record<MenuAction, () => void>> = {
    up: () => choose(chosen - 1),
    down: () => choose(chosen + 1),
    first: () => choose(0),
    last: () => choose(-1),
    ...(state && { pause: music.toggle, "next-song": music.next, "show-song": showCurrent }),
  };
  useMenuActions((action) => {
    moves[action]?.();
    return action in moves;
  });

  return (
    <div className="screen main-menu">
      <h1>
        Strumf
        {/* From the end of the F to the last L, in every typeface */}
        <span className="falling">
          al
          <span aria-hidden="true">
            {FRETS.map((fret) => {
              return <i key={fret} className={fret} />;
            })}
          </span>
        </span>
        l
      </h1>
      <nav ref={list} aria-label="Main menu">
        {ENTRIES.map(({ screen, label }, index) => {
          return (
            <button
              key={screen}
              type="button"
              className={index === chosen ? "chosen" : ""}
              onMouseEnter={() => choose(index)}
              onFocus={() => setChosen(index)}
              onClick={() => open(screen)}
            >
              {label}
            </button>
          );
        })}
      </nav>
      <footer className="hints">
        <KeyList hints={state ? [...HINTS, ...musicHints(state.isPlaying)] : HINTS} />
        {state ? (
          <MusicPlayer {...state} toggle={music.toggle} next={music.next} onShow={showCurrent} />
        ) : (
          <p role="status">{isLoaded ? countWords(songs) : "Loading your songs..."}</p>
        )}
      </footer>
    </div>
  );
}
