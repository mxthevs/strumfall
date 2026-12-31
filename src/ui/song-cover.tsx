import { useEffect, useState } from "preact/hooks";
import type { Song } from "../library/song";
import { DrawnCover } from "./drawn-cover";

/** The album pictures of songs, as addresses for the page. */
export type SongPictures = {
  /** Null if the song has none, and undefined if nobody has looked yet. */
  known: (song: Song) => string | null | undefined;
  /** Resolves when the picture is known. */
  load: (song: Song) => Promise<void>;
  /** The browser could not show it. */
  refuse: (song: Song) => void;
};

const REST_MS = 80; // Moving quickly through the list opens no file (SPEC-008, N-9)

type SongCoverProps = { song: Song; isOpen: boolean; pictures: SongPictures };

/** The album picture. Without one, a drawn cover, and a blur for as long as nobody knows. */
export function SongCover({ song, isOpen, pictures }: SongCoverProps) {
  const [, setChanges] = useState(0);
  const drawAgain = () => setChanges((before) => before + 1);
  const address = isOpen ? pictures.known(song) : null;
  const isUnknown = address === undefined;
  useEffect(() => {
    if (!isUnknown) return;
    let isOver = false;
    const timer = setTimeout(async () => {
      await pictures.load(song);
      if (!isOver) drawAgain();
    }, REST_MS);
    return () => {
      isOver = true;
      clearTimeout(timer);
    };
  }, [song, isUnknown, pictures]);
  const giveUp = () => {
    pictures.refuse(song);
    drawAgain();
  };
  return (
    <div className="cover-place">
      {isUnknown && <div className="cover loading" />}
      {address === null && <DrawnCover hash={song.chartHash ?? ""} />}
      {address && <img key={address} className="cover" src={address} alt="" decoding="sync" onError={giveUp} />}
    </div>
  );
}
