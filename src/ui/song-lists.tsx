import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Listing } from "../library/copies";
import type { FolderState } from "../library/library";
import { type SetlistView, STANDARD_VIEW } from "../library/setlist-view";
import type { Song, SongProblem } from "../library/song";
import { useMenuActions } from "./menu-actions";
import { SongButton } from "./song-button";
import { hasFilter, SongOptions } from "./song-options";
import { SongTable } from "./song-table";
import { countWords, lengthWords, partWords } from "./song-words";
import { useClosedSections, useSongLines } from "./use-song-lines";

export type SongActions = {
  /** Lists this one of several songs with the same chart. */
  prefer: (songId: string) => void;
  removeSong: (songId: string) => void;
  restoreSong: (songId: string) => void;
};
export type SongListsProps = SongActions & {
  listing: Listing;
  explain: (problem: SongProblem) => { what: string; action: string };
};

const SongText = ({ song }: { song: Song }) => {
  return (
    <>
      <strong>{song.title}</strong> {song.artist}
      <br />
      {[lengthWords(song.length), partWords(song.parts)].filter(Boolean).join(". ")}
      {song.isMissing && " Its files are not where they were."}
    </>
  );
};

function Questions({ questions, prefer }: Pick<Listing, "questions"> & Pick<SongActions, "prefer">) {
  return (
    <div className="song-problems">
      <h3>Which one do you want?</h3>
      <p>
        These songs have the same notes, but different audio or settings. Until you choose, the first one is listed.
      </p>
      {questions.map((songs) => {
        return (
          <ul key={songs[0]?.id}>
            {songs.map((song) => {
              return (
                <li key={song.id}>
                  <SongText song={song} /> In: {song.path || "the folder itself"}{" "}
                  <SongButton song={song} label="List this one" onPress={prefer} />
                </li>
              );
            })}
          </ul>
        );
      })}
    </div>
  );
}

const ROWS_AT_ONCE = 250;

/** The part of the songs that is drawn already. The rest follows in steps, so that thousands do not stop the page. */
function useGrowing(songs: readonly Song[]): readonly Song[] {
  const [shown, setShown] = useState(ROWS_AT_ONCE);
  const isGrowing = shown < songs.length;
  useEffect(() => {
    if (!isGrowing) return;
    const timer = setTimeout(() => setShown(shown + ROWS_AT_ONCE));
    return () => clearTimeout(timer);
  }, [shown, isGrowing]);
  return isGrowing ? songs.slice(0, shown) : songs;
}

type RowsProps = { songs: readonly Song[]; label: string; onPress: (songId: string) => void };

function Rows({ songs, label, onPress }: RowsProps) {
  return (
    <ul className="songs">
      {useGrowing(songs).map((song) => {
        return (
          <li key={song.id}>
            <SongText song={song} /> <SongButton song={song} label={label} onPress={onPress} />
          </li>
        );
      })}
    </ul>
  );
}

type ProblemsProps = Pick<SongListsProps, "explain" | "removeSong"> & { songs: readonly Song[] };

/** The reason is said once for all songs that share it. */
function SongProblems({ songs, explain, removeSong }: ProblemsProps) {
  const groups = Map.groupBy(songs, ({ problem }) => problem?.code);
  return (
    <div className="song-problems">
      {[...groups].map(([code, group]) => {
        const problem = group[0]?.problem;
        const words = problem && explain(problem);
        return (
          <div key={code}>
            <h3>{words?.what}</h3>
            <p>{words?.action}</p>
            <Rows songs={group} label="Remove" onPress={removeSong} />
          </div>
        );
      })}
    </div>
  );
}

const VIEWS = ["songs", "problems", "questions", "removed"] as const;
type View = (typeof VIEWS)[number];

type ListedSongsProps = SongListsProps & { folders: readonly FolderState[]; shown: "songs" | "problems" | "removed" };

/** One kind of songs, with search, order, and filters. */
function ListedSongs({ listing, folders, shown, ...actions }: ListedSongsProps) {
  const [view, setView] = useState<SetlistView>({ ...STANDARD_VIEW, isGrouped: false });
  const [search, setSearch] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const { closed, toggle } = useClosedSections();
  const songs = useMemo(() => {
    if (shown === "removed") return listing.removed;
    return listing.listed.filter(({ problem }) => (problem === null) === (shown === "songs"));
  }, [listing, shown]);
  const { lines, entries, genres, isSearching } = useSongLines({ songs, folders, view, search, closed });
  useMenuActions((action) => {
    if (action === "search") field.current?.focus();
    else if (action === "back" && field.current && document.activeElement === field.current) {
      setSearch("");
      field.current.blur();
    } else return false;
    return true;
  });
  const isLimited = hasFilter(view) || isSearching;
  return (
    <>
      <SongOptions
        {...{ view, genres, search }}
        changeView={(change) => setView((before) => ({ ...before, ...change }))}
        onSearch={setSearch}
        searchRef={field}
      />
      {shown === "removed" && <p>Their files are still on your computer.</p>}
      <p aria-live="polite">
        {isLimited && `${entries.length} of ${countWords(songs.length)} fit your search and filters.`}
      </p>
      {shown === "problems" ? (
        <SongProblems songs={entries.map(({ front }) => front)} {...actions} />
      ) : (
        <SongTable
          lines={lines}
          label={shown === "songs" ? "Remove" : "Bring back"}
          onPress={shown === "songs" ? actions.removeSong : actions.restoreSong}
          toggle={toggle}
        />
      )}
    </>
  );
}

const TITLES: Readonly<Record<View, string>> = {
  songs: "Songs",
  problems: "Cannot be played",
  questions: "Questions about copies",
  removed: "Removed",
};

/** What the library knows about songs, one kind at a time. */
export function SongLists({ folders, ...props }: SongListsProps & { folders: readonly FolderState[] }) {
  const { listed, questions, removed } = props.listing;
  const [wanted, setWanted] = useState<View>("songs");
  const problems = listed.filter(({ problem }) => problem !== null).length;
  const counts: Readonly<Record<View, number>> = {
    songs: listed.length - problems,
    ...{ problems, questions: questions.length, removed: removed.length },
  };
  const present = VIEWS.filter((view) => counts[view] > 0);
  const [first] = present;
  if (!first) return null;
  const shown = present.includes(wanted) ? wanted : first;
  return (
    <section className="library-songs" aria-labelledby="library-songs-title">
      <h2 id="library-songs-title" tabIndex={-1}>
        {TITLES[shown]} ({counts[shown]})
      </h2>
      {present.length > 1 && (
        <p className="views">
          {present.map((view) => {
            return (
              <button key={view} type="button" aria-pressed={view === shown} onClick={() => setWanted(view)}>
                {TITLES[view]} ({counts[view]})
              </button>
            );
          })}
        </p>
      )}
      {shown === "questions" ? (
        <Questions questions={questions} prefer={props.prefer} />
      ) : (
        <ListedSongs {...props} folders={folders} shown={shown} />
      )}
    </section>
  );
}
