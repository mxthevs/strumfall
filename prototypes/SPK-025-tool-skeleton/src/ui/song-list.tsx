import { render } from "preact";
import type { Song } from "../library/song";

type State = { songs: Song[]; pick: number; chosen: boolean };
const rows = 9;
const length = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const Hint = ({ fret, children }: { fret: string; children: string }) => (
  <span class="hint">
    <i class={`fret ${fret}`} />
    {children}
  </span>
);

function SongList({ songs, pick, chosen }: State) {
  const song = songs[pick];
  if (!song) return <p>No songs yet</p>;
  if (chosen)
    return (
      <section class="chosen">
        <h2>{song.title}</h2>
        <p>
          {song.artist}, {length(song.seconds)}
        </p>
        <p class="hints">
          <Hint fret="red">Back to the songs</Hint>
        </p>
      </section>
    );
  const first = Math.max(0, Math.min(songs.length - rows, pick - Math.floor(rows / 2)));
  return (
    <section>
      <p class="count">
        Song {pick + 1} of {songs.length}
      </p>
      <div role="listbox" tabIndex={0} aria-label="Songs" aria-activedescendant={`song-${song.id}`}>
        {songs.slice(first, first + rows).map((item) => (
          <div
            key={item.id}
            id={`song-${item.id}`}
            role="option"
            tabIndex={-1}
            aria-selected={item === song}
            class="row"
          >
            <b>{item.title}</b>
            <span>{length(item.seconds)}</span>
          </div>
        ))}
      </div>
      <p class="hints">
        <Hint fret="strum">Strum to move, hold to go faster</Hint>
        <Hint fret="green">Choose</Hint>
        <Hint fret="yellow">Next letter</Hint>
        <Hint fret="blue">Previous letter</Hint>
      </p>
    </section>
  );
}
export function createSongList(root: HTMLElement, songs: Song[]) {
  const state: State = { songs, pick: 0, chosen: false };
  const letter = (i: number) => songs[i]?.title[0];
  const go = (pick: number) => {
    state.pick = Math.max(0, Math.min(songs.length - 1, pick));
  };
  const act: Record<string, () => void> = {
    up: () => go(state.pick - 1),
    down: () => go(state.pick + 1),
    green: () => {
      state.chosen = true;
    },
    yellow: () => {
      const next = songs.findIndex((_, i) => i > state.pick && letter(i) !== letter(state.pick));
      if (next > 0) go(next);
    },
    blue: () => {
      let i = state.pick - 1;
      while (i > 0 && letter(i - 1) === letter(i)) i -= 1;
      go(i);
    },
  };
  const draw = () => render(<SongList {...state} />, root);
  draw();
  return {
    press(control: string) {
      if (state.chosen) {
        if (control === "red") state.chosen = false;
      } else act[control]?.();
      draw();
    },
    state,
  };
}
