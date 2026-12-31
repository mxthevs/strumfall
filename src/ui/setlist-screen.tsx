import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { availabilityIn } from "../library/availability";
import type { LibraryState } from "../library/library";
import { type Entry, filterEntries, genresOf, groupCharts, jumpFrom, sortEntries } from "../library/setlist";
import { NO_FILTER, type SetlistChoice, type SetlistView } from "../library/setlist-view";
import type { Song } from "../library/song";
import { KeyHints } from "./key-hints";
import { type MenuAction, useMenuActions } from "./menu-actions";
import { hasFilter, SetlistOptions } from "./setlist-options";
import type { LoadPicture } from "./song-cover";
import { SongDetails } from "./song-details";
import { SongRows } from "./song-rows";
import { countWords } from "./song-words";

export type SetlistProps = {
  view: SetlistView;
  changeView: (change: Partial<SetlistView>) => void;
  choice: SetlistChoice;
  changeChoice: (change: Partial<SetlistChoice>) => void;
  loadPicture: LoadPicture;
};
type SetlistScreenProps = SetlistProps & {
  library: Pick<LibraryState, "isLoaded" | "listing" | "folders">;
  back: () => void;
  openLibrary: () => void;
};

const PAGE = 8; // Rows
const HINTS = [
  { keys: "↑ ↓", does: "Move" },
  { keys: "← →", does: "Jump" },
  { keys: "/", does: "Search" },
  { keys: "Tab", does: "Options" },
  { keys: "Esc", does: "Back" },
];

/** The entries to show. Each step is done again only if something that it depends on has changed. */
function useEntries({ library, view }: Pick<SetlistScreenProps, "library" | "view">, search: string) {
  const { listing, folders } = library;
  const { order, isDescending, isGrouped, instrument, difficulty, genre, isOpen } = view;
  const songs = useMemo(() => listing.listed.filter(({ problem }) => problem === null), [listing]);
  const availabilityOf = useMemo(() => availabilityIn(folders), [folders]);
  const sorted = useMemo(() => {
    return sortEntries(groupCharts(songs, isGrouped), order, isDescending);
  }, [songs, isGrouped, order, isDescending]);
  const entries = useMemo(() => {
    const isOpenNow = (song: Song) => availabilityOf(song) === "open";
    return filterEntries(sorted, { search, instrument, difficulty, genre, isOpen: isOpen ? isOpenNow : null });
  }, [sorted, search, instrument, difficulty, genre, isOpen, availabilityOf]);
  const genres = useMemo(() => genresOf(songs), [songs]);
  return { entries, genres, availabilityOf, all: sorted.length };
}

/** The place of the chosen song. If it is gone, its old place counts, so the nearest song is chosen (F-13). */
function useChosenPlace(entries: readonly Entry[], songId: string | null) {
  const last = useRef(0);
  const found = useMemo(() => {
    return entries.findIndex(({ charts }) => charts.some(({ id }) => id === songId));
  }, [entries, songId]);
  if (found >= 0) last.current = found;
  return Math.max(0, Math.min(last.current, entries.length - 1));
}

const NoSongs = ({ library, openLibrary }: Pick<SetlistScreenProps, "library" | "openLibrary">) => {
  if (!library.isLoaded) return <p className="no-songs">Loading your songs...</p>;
  const isEmpty = !library.folders.length;
  return (
    <div className="no-songs">
      <p>{isEmpty ? "You have not added any songs yet." : "None of your songs can be played."}</p>
      <p>
        {isEmpty
          ? "Drop a folder with songs anywhere on this page, or choose one in your library."
          : "Your library says why, and what you can do."}
      </p>
      <button type="button" onClick={openLibrary}>
        Open the library
      </button>
    </div>
  );
};

/** How many songs wait in the library for the player: those with a problem, and questions about copies (F-12). */
const waitingWords = ({ listed, questions }: LibraryState["listing"]) => {
  const problems = listed.filter(({ problem }) => problem !== null).length;
  return [
    problems ? `${countWords(problems)} cannot be played` : "",
    questions.length ? `${questions.length} ${questions.length === 1 ? "question" : "questions"} about copies` : "",
  ]
    .filter(Boolean)
    .join(", ");
};

export function SetlistScreen(props: SetlistScreenProps) {
  const { library, view, changeView, choice, changeChoice, loadPicture, back, openLibrary } = props;
  const [search, setSearch] = useState("");
  const { entries, genres, availabilityOf, all } = useEntries(props, search);
  const chosen = useChosenPlace(entries, choice.songId);
  const entry = entries[chosen];
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const hasSongs = all > 0;
  // The list may only appear with the next drawing: with the first songs, or after a search that found nothing
  const wantsFocus = useRef(true);
  useEffect(() => {
    if (!wantsFocus.current || !list.current) return;
    list.current.focus();
    wantsFocus.current = false;
  });
  const leaveSearch = () => {
    setSearch("");
    wantsFocus.current = true;
    list.current?.focus();
  };

  const moveTo = (index: number) => {
    const next = entries[Math.max(0, Math.min(index, entries.length - 1))];
    if (next) changeChoice({ songId: next.charts[0]?.id ?? null });
  };
  const goBack = () => {
    if (field.current && document.activeElement === field.current) leaveSearch();
    else back();
  };
  const actions: Partial<Record<MenuAction, () => void>> = {
    up: () => moveTo(chosen - 1),
    down: () => moveTo(chosen + 1),
    left: () => moveTo(jumpFrom(entries, chosen, view.order, -1)),
    right: () => moveTo(jumpFrom(entries, chosen, view.order, 1)),
    "page-up": () => moveTo(chosen - PAGE),
    "page-down": () => moveTo(chosen + PAGE),
    first: () => moveTo(0),
    last: () => moveTo(entries.length - 1),
    search: () => field.current?.focus(),
    back: goBack,
  };
  useMenuActions((action) => {
    actions[action]?.();
    return action in actions;
  });

  const isLimited = hasFilter(view) || search.trim() !== "";
  const showAll = () => {
    leaveSearch();
    changeView(NO_FILTER);
  };
  const waiting = waitingWords(library.listing);
  const place = entry ? `Song ${chosen + 1} of ${entries.length}` : "No song";
  return (
    <div className="screen setlist-screen">
      <header>
        <button type="button" onClick={back}>
          Back
        </button>
        <h1>Songs</h1>
        {hasSongs && (
          <SetlistOptions {...{ view, changeView, genres, search }} onSearch={setSearch} searchRef={field} />
        )}
      </header>
      {isLimited && hasSongs && (
        <p className="limited">
          <span aria-live="polite">
            {entries.length ? `${entries.length} of ${countWords(all)} fit` : "No song fits"} your search and filters.
          </span>{" "}
          <button type="button" onClick={showAll}>
            Show all songs
          </button>
        </p>
      )}
      {entry && (
        <>
          <SongRows {...{ entries, chosen, availabilityOf }} onMove={moveTo} onChoose={() => {}} listRef={list} />
          <SongDetails {...{ entry, availabilityOf, loadPicture }} wanted={choice} />
        </>
      )}
      {!hasSongs && <NoSongs {...{ library, openLibrary }} />}
      {waiting && hasSongs && (
        <p className="waiting">
          {waiting}.{" "}
          <button type="button" onClick={openLibrary}>
            Open the library
          </button>
        </p>
      )}
      <KeyHints status={place} hints={HINTS} />
    </div>
  );
}
