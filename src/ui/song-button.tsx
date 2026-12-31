import type { Song } from "../library/song";
import { focusNeighbor } from "./keep-focus";
import { songName } from "./song-words";

type SongButtonProps = { song: Song; label: string; onPress: (songId: string) => void };

/** Does something that takes the song out of its list. */
export function SongButton({ song, label, onPress }: SongButtonProps) {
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
