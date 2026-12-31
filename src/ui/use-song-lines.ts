import { useCallback, useMemo, useState } from "preact/hooks";
import { availabilityIn } from "../library/availability";
import type { FolderState } from "../library/library";
import { filterEntries, genresOf, groupCharts, sortEntries } from "../library/setlist";
import type { SetlistView } from "../library/setlist-view";
import type { Song } from "../library/song";
import { linesOf } from "../library/song-lines";

export type ClosedSections = {
  closed: ReadonlySet<string>;
  /** Closes an open section, and opens a closed one. */
  toggle: (key: string) => void;
};

/** Which sections of a list the player has closed, for as long as this session lasts. */
export function useClosedSections(): ClosedSections {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const toggle = useCallback((key: string) => {
    setClosed((before) => {
      const after = new Set(before);
      if (!after.delete(key)) after.add(key);
      return after;
    });
  }, []);
  return { closed, toggle };
}

const NONE: ReadonlySet<string> = new Set();

type Wanted = {
  songs: readonly Song[];
  folders: readonly FolderState[];
  view: SetlistView;
  search: string;
  closed: ReadonlySet<string>;
};

/** The lines to show. Each step is done again only if something that it depends on has changed. */
export function useSongLines({ songs, folders, view, search, closed }: Wanted) {
  const { order, isDescending, isGrouped, instrument, difficulty, genre, isOpen } = view;
  const availabilityOf = useMemo(() => availabilityIn(folders), [folders]);
  const sorted = useMemo(() => {
    return sortEntries(groupCharts(songs, isGrouped), order, isDescending);
  }, [songs, isGrouped, order, isDescending]);
  const entries = useMemo(() => {
    const isOpenNow = (song: Song) => availabilityOf(song) === "open";
    return filterEntries(sorted, { search, instrument, difficulty, genre, isOpen: isOpen ? isOpenNow : null });
  }, [sorted, search, instrument, difficulty, genre, isOpen, availabilityOf]);
  // What a search has found must not be hidden in a closed section
  const isSearching = search.trim() !== "";
  const lines = useMemo(() => linesOf(entries, isSearching ? NONE : closed), [entries, closed, isSearching]);
  const genres = useMemo(() => genresOf(songs), [songs]);
  return { lines, entries, genres, availabilityOf, isSearching, all: sorted.length };
}
