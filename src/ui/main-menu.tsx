import { useEffect, useRef, useState } from "preact/hooks";
import { KeyHints } from "./key-hints";
import { type MenuAction, useMenuActions } from "./menu-actions";
import { countWords } from "./song-words";
import type { Screen } from "./use-screens";

const ENTRIES: readonly { screen: Screen; label: string }[] = [
  { screen: "songs", label: "Songs" },
  { screen: "library", label: "Library" },
  { screen: "about", label: "About" },
];
const HINTS = [
  { keys: "↑ ↓", does: "Move" },
  { keys: "Enter", does: "Choose" },
];
const FRETS = ["green", "red", "yellow", "blue", "orange"] as const;

export type MainMenuProps = { open: (screen: Screen) => void; songs: number; isLoaded: boolean };

export function MainMenu({ open, songs, isLoaded }: MainMenuProps) {
  const list = useRef<HTMLElement>(null);
  const [chosen, setChosen] = useState(0);
  // The focus goes along, so that screen readers agree about the choice. The page itself may not have the focus
  const choose = (index: number) => {
    const place = (index + ENTRIES.length) % ENTRIES.length;
    setChosen(place);
    list.current?.querySelectorAll("button")[place]?.focus();
  };
  useEffect(() => choose(0), []);

  const moves: Partial<Record<MenuAction, () => void>> = {
    up: () => choose(chosen - 1),
    down: () => choose(chosen + 1),
    first: () => choose(0),
    last: () => choose(-1),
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
      <KeyHints
        status={`The game is ready, but songs cannot be played yet. ${isLoaded ? `${countWords(songs)}.` : "Loading your songs..."}`}
        hints={HINTS}
      />
    </div>
  );
}
