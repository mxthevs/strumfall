import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Availability } from "../library/availability";
import type { LibraryState } from "../library/library";
import type { SortedEntry } from "../library/setlist";
import { NO_FILTER, type SetlistChoice, type SetlistView } from "../library/setlist-view";
import type { Song } from "../library/song";
import { isStop, jumpFrom, type Line, sectionOfLine } from "../library/song-lines";
import { type KeyHint, KeyHints } from "./key-hints";
import { type MenuAction, useMenuActions } from "./menu-actions";
import { PartChoice } from "./part-choice";
import type { Preparation } from "./play-step";
import type { SongPictures } from "./song-cover";
import { SongDetails } from "./song-details";
import { hasFilter, SongOptions, Switch } from "./song-options";
import { SongRows } from "./song-rows";
import { countWords } from "./song-words";
import { type ClosedSections, useSongLines } from "./use-song-lines";
import { type SongPreviews, useSongPreview } from "./use-song-preview";

export type SetlistProps = {
  view: SetlistView;
  changeView: (change: Partial<SetlistView>) => void;
  choice: SetlistChoice;
  changeChoice: (change: Partial<SetlistChoice>) => void;
  pictures: SongPictures;
  previews: SongPreviews;
  preparation: Preparation;
};
type SetlistScreenProps = SetlistProps & {
  library: Pick<LibraryState, "isLoaded" | "listing" | "folders">;
  sections: ClosedSections;
  /** The player chooses what to play in the chosen song. */
  isChoosing: boolean;
  choose: () => void;
  back: () => void;
  openLibrary: () => void;
  /** The player asked for this song on another screen. */
  songToShow: string | null;
  onShown: () => void;
};

const PAGE = 8; // Rows
const HINTS: readonly KeyHint[] = [
  { keys: "↑ ↓", does: "Move" },
  { keys: "← →", does: "Jump" },
  { keys: "/", does: "Search" },
  { keys: "F", does: "Filters" },
  { keys: "Tab", does: "Options", isForKeysOnly: true },
  { keys: "Esc", does: "Back" },
];

const placeOfSong = (lines: readonly Line[], songId: string | null) => {
  return lines.findIndex((line) => line.kind === "song" && line.entry.charts.some(({ id }) => id === songId));
};
const placeOfSection = (lines: readonly Line[], key: string | undefined) => {
  return lines.findIndex((line) => line.kind === "section" && line.section.key === key);
};

/** Of several charts, the chosen one. They can have different audio. Null if its files cannot be opened now. */
const songToHear = (line: Line | undefined, songId: string | null, availabilityOf: (song: Song) => Availability) => {
  if (line?.kind !== "song") return null;
  const { charts, front } = line.entry;
  const song = charts.find(({ id }) => id === songId) ?? charts[0] ?? front;
  return availabilityOf(song) === "open" ? song.id : null;
};

type Chosen = {
  lines: readonly Line[];
  entries: readonly SortedEntry[];
  songId: string | null;
  section: string | null;
};

/** The place of the chosen line. If it is gone, its old place counts, so the nearest song is chosen (F-13). */
function useChosenPlace({ lines, entries, songId, section }: Chosen) {
  const last = useRef(0);
  const found = useMemo(() => {
    const line = section === null ? -1 : placeOfSection(lines, section);
    if (line >= 0) return line;
    const song = placeOfSong(lines, songId);
    if (song >= 0) return song;
    // The song may be in a closed section
    return placeOfSection(lines, entries.find(({ charts }) => charts.some(({ id }) => id === songId))?.section.key);
  }, [lines, entries, songId, section]);
  if (found >= 0) last.current = found;
  else {
    last.current = Math.max(0, Math.min(last.current, lines.length - 1));
    if (!isStop(lines[last.current])) last.current += 1; // An open section always has a song below it
  }
  return last.current;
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

const placeWords = (line: Line | undefined, songs: number) => {
  if (!line) return "No song";
  if (line.kind === "song") return `Song ${line.number} of ${songs}`;
  return `${sectionOfLine(line).name}: ${countWords(line.songs)}`;
};
const hintsFor = (line: Line | undefined) => {
  if (line?.kind !== "section") return [{ keys: "Enter", does: "Choose" }, ...HINTS];
  return [{ keys: "Enter", does: line.isClosed ? "Open" : "Close" }, ...HINTS];
};

type HiddenSong = Pick<SetlistScreenProps, "songToShow" | "onShown" | "view" | "changeView" | "sections"> & {
  entries: readonly SortedEntry[];
};

/** Takes away the filter or opens the section that hides the song which the player wants to see (F-40). */
function useSongToShow({ songToShow, onShown, view, changeView, sections, entries }: HiddenSong) {
  useEffect(() => {
    if (songToShow === null) return;
    const entry = entries.find(({ charts }) => charts.some(({ id }) => id === songToShow));
    if (!entry && hasFilter(view)) {
      changeView(NO_FILTER);
      return; // The next drawing has the song
    }
    if (entry && sections.closed.has(entry.section.key)) sections.toggle(entry.section.key);
    onShown();
  }, [songToShow, entries]);
}

/** The song whose parts are being chosen, or null in the list. If it is gone, the player is back in the list (F-13). */
function useEntryToPlay(
  { isChoosing, back, library }: Pick<SetlistScreenProps, "isChoosing" | "back" | "library">,
  found: Chosen,
) {
  const [isGone, setIsGone] = useState(false);
  const { entries, songId } = found;
  const entry = isChoosing ? entries.find(({ charts }) => charts.some(({ id }) => id === songId)) : undefined;
  const isLost = isChoosing && library.isLoaded && !entry; // After a reload, the library comes later
  useEffect(() => {
    if (isChoosing) setIsGone(isLost);
    if (isLost) back();
  }, [isChoosing, isLost]);
  return { entry, note: isGone && !isChoosing ? "That song is no longer in the list." : "" };
}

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
  const { library, sections, view, changeView, choice, changeChoice, pictures, isChoosing, back, openLibrary } = props;
  const [search, setSearch] = useState("");
  const [areFiltersOpen, setAreFiltersOpen] = useState(false);
  const [section, setSection] = useState<string | null>(null);
  const { listing, folders } = library;
  const songs = useMemo(() => listing.listed.filter(({ problem }) => problem === null), [listing]);
  const found = useSongLines({ songs, folders, view, search, closed: sections.closed });
  const { lines, entries, genres, availabilityOf, isSearching, all } = found;
  const place = { lines, entries, songId: choice.songId, section };
  const chosen = useChosenPlace(place);
  const onShown = () => {
    setSection(null);
    props.onShown();
  };
  useSongToShow({ songToShow: props.songToShow, onShown, view, changeView, sections, entries });
  const toPlay = useEntryToPlay({ isChoosing, back, library }, place);
  const line = lines[chosen];
  useSongPreview(choice.hasPreview ? songToHear(line, choice.songId, availabilityOf) : null, props.previews);
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const hasSongs = all > 0;
  // The list may only appear with the next drawing: with the first songs, or after a search that found nothing
  const wantsFocus = useRef(true);
  useEffect(() => {
    wantsFocus.current = !isChoosing;
  }, [isChoosing]);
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
    const next = lines[Math.max(0, Math.min(index, lines.length - 1))];
    if (!next) return;
    setSection(next.kind === "section" ? next.section.key : null);
    if (next.kind === "song") changeChoice({ songId: next.entry.charts[0]?.id ?? null });
  };
  /** Past the line of an open section, which is only there to be closed. */
  const moveToSong = (index: number) => moveTo(isStop(lines[index]) ? index : index + 1);
  const chooseLine = (index: number) => {
    const next = lines[index];
    if (!next) return;
    // Before the first move, the first line is chosen, but nobody has saved its song
    if (index !== chosen || placeOfSong([next], choice.songId) < 0) moveTo(index);
    if (next.kind === "song") props.choose();
    else if (!isSearching) sections.toggle(next.section.key);
  };
  const goToSearch = () => {
    wantsFocus.current = false; // Else the list would take it back with the next drawing
    field.current?.focus();
  };
  /** They opened with a key, so the keys go back to the list afterwards. */
  const openFilters = () => {
    if (hasSongs) setAreFiltersOpen(true);
  };
  const goBack = () => {
    if (field.current && document.activeElement === field.current) leaveSearch();
    else back();
  };
  const actions: Partial<Record<MenuAction, () => void>> = {
    up: () => moveTo(chosen - 1),
    down: () => moveTo(chosen + 1),
    left: () => moveTo(jumpFrom(lines, chosen, -1)),
    right: () => moveTo(jumpFrom(lines, chosen, 1)),
    "page-up": () => moveTo(chosen - PAGE),
    "page-down": () => moveTo(chosen + PAGE),
    first: () => moveToSong(0),
    last: () => moveTo(lines.length - 1),
    choose: () => chooseLine(chosen),
    search: goToSearch,
    filters: openFilters,
    back: goBack,
  };
  useMenuActions((action) => {
    if (toPlay.entry) return false;
    actions[action]?.();
    return action in actions;
  });

  const isLimited = hasFilter(view) || search.trim() !== "";
  const showAll = () => {
    leaveSearch();
    changeView(NO_FILTER);
  };
  const waiting = waitingWords(library.listing);
  return (
    <div className="screen setlist-screen">
      <header>
        <button type="button" onClick={back}>
          Back
        </button>
        <h1>Songs</h1>
        {hasSongs && !toPlay.entry && (
          <SongOptions
            {...{ view, changeView, genres, search }}
            onSearch={(next) => {
              setSearch(next);
              setSection(null); // The player looks for a song
            }}
            searchRef={field}
            areOpened={areFiltersOpen}
            onClosed={() => {
              setAreFiltersOpen(false);
              list.current?.focus();
            }}
            onOrdered={() => list.current?.focus()}
          >
            <Switch isOn={view.isGrouped} onChange={(isGrouped) => changeView({ isGrouped })}>
              Show several charts of one song as one entry
            </Switch>
            <Switch isOn={choice.hasPreview} onChange={(hasPreview) => changeChoice({ hasPreview })}>
              Play a preview of the chosen song
            </Switch>
          </SongOptions>
        )}
      </header>
      {line && <SongDetails {...{ line, availabilityOf, pictures, openLibrary }} wanted={choice} />}
      {!hasSongs && <NoSongs {...{ library, openLibrary }} />}
      {toPlay.entry ? (
        <PartChoice
          entry={toPlay.entry}
          {...{ choice, changeChoice, openLibrary, back }}
          preparation={props.preparation}
        />
      ) : (
        <>
          {isLimited && hasSongs && (
            <p className="limited">
              <span aria-live="polite">
                {entries.length ? `${entries.length} of ${countWords(all)} fit` : "No song fits"} your search and
                filters.
              </span>{" "}
              <button type="button" onClick={showAll}>
                Show all songs
              </button>
            </p>
          )}
          {line && (
            <SongRows
              {...{ lines, chosen, availabilityOf }}
              songs={entries.length}
              onMove={moveTo}
              onScroll={moveToSong}
              onChoose={chooseLine}
              listRef={list}
            />
          )}
          {toPlay.note && (
            <p className="waiting" role="alert">
              {toPlay.note}
            </p>
          )}
          {waiting && hasSongs && !toPlay.note && (
            <p className="waiting">
              {waiting}.{" "}
              <button type="button" onClick={openLibrary}>
                Open the library
              </button>
            </p>
          )}
          <KeyHints status={placeWords(line, entries.length)} hints={hintsFor(line)} />
        </>
      )}
    </div>
  );
}
