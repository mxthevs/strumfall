import type { Song } from "../library/song";

export type MusicState = {
  song: Song;
  /** It can be heard, or is about to. */
  isPlaying: boolean;
};
export type MusicActions = {
  /** The main menu has appeared. */
  enter: () => void;
  leave: () => void;
  /** Pauses, or goes on. */
  toggle: () => void;
  next: () => void;
};

const Icon = ({ path }: { path: string }) => {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  );
};
const PLAY = "M8.5 5.5V18.5L19 12Z";
const PAUSE = "M7 5.5H10.5V18.5H7ZM13.5 5.5H17V18.5H13.5Z";
const NEXT = "M5 6L12 12L5 18ZM12 6L19 12L12 18Z";

type MusicPlayerProps = MusicState & Pick<MusicActions, "toggle" | "next"> & { onShow: () => void };

/** What plays in the main menu (SPEC-008, F-39). */
export function MusicPlayer({ song, isPlaying, toggle, next, onShow }: MusicPlayerProps) {
  const { title, artist } = song;
  return (
    <section className="music-player" aria-label="Music">
      <button type="button" className="now" title="Show it in the song list (S)" onClick={onShow}>
        <span className="only-heard">Show in the song list: </span>
        <span className="song-title" dir="auto">
          {title}
        </span>
        <span className="song-artist" dir="auto">
          {artist}
        </span>
      </button>
      <button type="button" className="round" title={isPlaying ? "Pause (P)" : "Play (P)"} onClick={toggle}>
        <span className="only-heard">{isPlaying ? "Pause" : "Play"}</span>
        <Icon path={isPlaying ? PAUSE : PLAY} />
      </button>
      <button type="button" className="round" title="Another song (N)" onClick={next}>
        <span className="only-heard">Another song</span>
        <Icon path={NEXT} />
      </button>
    </section>
  );
}
