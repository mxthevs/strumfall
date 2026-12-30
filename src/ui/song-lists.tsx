import { useEffect, useMemo, useState } from "preact/hooks";
import type { Listing } from "../library/copies";
import type { Song, SongProblem } from "../library/song";
import { focusNeighbor } from "./keep-focus";
import { countWords, lengthWords, partWords, songName } from "./song-words";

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

type SongButtonProps = { song: Song; label: string; onPress: (songId: string) => void };

function SongButton({ song, label, onPress }: SongButtonProps) {
  const press = ({ currentTarget }: { currentTarget: HTMLElement }) => {
    focusNeighbor(currentTarget);
    onPress(song.id);
  };
  return (
    <button type="button" aria-label={`${label}: ${songName(song)}`} onClick={press}>
      {label}
    </button>
  );
}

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
  if (!questions.length) return null;
  return (
    <section aria-labelledby="questions-title">
      <h2 id="questions-title" tabIndex={-1}>
        Which one do you want?
      </h2>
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
    </section>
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
  if (!songs.length) return null;
  const groups = Map.groupBy(songs, ({ problem }) => problem?.code);
  return (
    <section aria-labelledby="problems-title">
      <h2 id="problems-title" tabIndex={-1}>
        Songs that cannot be played ({songs.length})
      </h2>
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
    </section>
  );
}

type SongsProps = {
  title: string;
  note?: string;
  songs: readonly Song[];
  label: string;
  onPress: (id: string) => void;
};

function Songs({ title, note, songs, label, onPress }: SongsProps) {
  const id = `${label.toLowerCase().replaceAll(" ", "-")}-title`;
  if (!songs.length) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} tabIndex={-1}>
        {title} ({countWords(songs.length)})
      </h2>
      {note && <p>{note}</p>}
      <Rows songs={songs} label={label} onPress={onPress} />
    </section>
  );
}

/** Drawn again only if the songs have changed: thousands of rows would slow down every step of the progress. */
export function SongLists({ listing, explain, prefer, removeSong, restoreSong }: SongListsProps) {
  return useMemo(() => {
    const { listed, questions, removed } = listing;
    const playable = listed.filter(({ problem }) => problem === null);
    const others = listed.filter(({ problem }) => problem !== null);
    return (
      <>
        <Questions questions={questions} prefer={prefer} />
        <SongProblems songs={others} explain={explain} removeSong={removeSong} />
        <Songs title="Songs" songs={playable} label="Remove" onPress={removeSong} />
        <Songs
          title="Removed songs"
          note="Their files are still on your computer."
          songs={removed}
          label="Bring back"
          onPress={restoreSong}
        />
      </>
    );
  }, [listing, explain, prefer, removeSong, restoreSong]);
}
