import { useState } from "preact/hooks";
import type { LibraryState } from "../library/library";
import type { Part, Song } from "../library/song";

const instruments: Record<Part["instrument"], string> = {
  lead: "Lead guitar",
  coop: "Co-op guitar",
  rhythm: "Rhythm guitar",
  bass: "Bass",
};
const difficulties: Record<Part["difficulty"], string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
  expert: "Expert",
};

const wholeFolder = { webkitdirectory: true }; // Every target browser knows it, but the types of Preact do not

function statusText({ import: state, found, songs }: LibraryState) {
  if (state === "none") {
    return "Choose the folder that holds your songs. The game only reads it, and nothing leaves this computer.";
  }
  if (state === "searching") return "Loading: looking for songs...";
  if (state === "reading") return `Loading: ${songs.length} of ${found} songs read...`;
  if (state === "failed") return "The game failed while it read this folder. Choose the folder again.";
  if (!found) return "This folder has no songs. A song is a folder with a chart and its audio.";
  const damaged = songs.filter(({ problem }) => problem !== null).length;
  return `${found} ${found === 1 ? "song" : "songs"}${damaged ? `, ${damaged} of them cannot be played` : ""}.`;
}

export type Choice = { song: Song; title: string };
export type SongsActions = {
  add: (files: readonly File[]) => void;
  /** Null if nothing is chosen any more. */
  select: (choice: Choice | null) => void;
};

export function SongsPanel({ library, add, select }: SongsActions & { library: LibraryState }) {
  const [openId, setOpenId] = useState<number | null>(null);
  const [nothingChosen, setNothingChosen] = useState(false);
  const open = library.songs.find(({ id }) => id === openId);
  const openSong = (id: number | null) => {
    if (id !== null && id === openId) return; // Its part stays chosen
    setOpenId(id);
    select(null);
  };
  const onFiles = (input: HTMLInputElement) => {
    const files = [...(input.files ?? [])];
    input.value = ""; // Otherwise choosing the same folder again would do nothing
    setNothingChosen(!files.length);
    if (!files.length) return; // The songs before stay
    openSong(null);
    add(files);
  };
  return (
    <section aria-labelledby="songs-title">
      <h2 id="songs-title">Songs</h2>
      <p>
        <label>
          Song folder <input type="file" {...wholeFolder} multiple onChange={(event) => onFiles(event.currentTarget)} />
        </label>
      </p>
      <p role="status">{statusText(library)}</p>
      {nothingChosen && <p>The browser passed on no files. The folder may be empty.</p>}
      {open && <OpenSong key={open.id} song={open} select={select} />}
      {library.songs.length > 0 && (
        <ul class="songs" aria-label="Songs" aria-busy={library.import === "reading"}>
          {library.songs.map((song) => {
            return (
              <li key={song.id}>
                {song.problem === null ? (
                  <button type="button" aria-pressed={song.id === openId} onClick={() => openSong(song.id)}>
                    {nameOf(song)}
                  </button>
                ) : (
                  <>
                    {nameOf(song)}
                    <br />
                    <strong>{song.problem}</strong> <small>{song.folder}</small>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const nameOf = ({ title, artist }: Song) => (artist ? `${title} (${artist})` : title);

// Buttons and not a menu, because the arrow keys are strums
function OpenSong({ song, select }: Pick<SongsActions, "select"> & { song: Song }) {
  const [part, setPart] = useState<Part | null>(null);
  const choose = (next: Part) => {
    setPart(next);
    select({ song, title: `${nameOf(song)}, ${instruments[next.instrument]}, ${difficulties[next.difficulty]}` });
  };
  return (
    <section class="open-song" aria-labelledby="open-song-title">
      <h3 id="open-song-title">{nameOf(song)}</h3>
      {[...new Set(song.parts.map(({ instrument }) => instrument))].map((instrument) => {
        return (
          <p key={instrument}>
            {instruments[instrument]}:{" "}
            {song.parts
              .filter((each) => each.instrument === instrument)
              .map((each) => {
                return (
                  <button
                    key={each.difficulty}
                    type="button"
                    aria-label={`${instruments[instrument]}, ${difficulties[each.difficulty]}`}
                    aria-pressed={each === part}
                    onClick={() => choose(each)}
                  >
                    {difficulties[each.difficulty]}
                  </button>
                );
              })}
          </p>
        );
      })}
      <p>
        {part
          ? `Chosen: ${instruments[part.instrument]}, ${difficulties[part.difficulty]}, ${part.notes} notes. The notes come with a later step, but the sound plays.`
          : "Choose a part and its difficulty."}
      </p>
      {song.notices.length > 0 && <p>Found in this song, but not used or only guessed: {song.notices.join(", ")}.</p>}
    </section>
  );
}
