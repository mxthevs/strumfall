import { useEffect, useState } from "preact/hooks";
import type { Song } from "../library/song";
import { DrawnCover } from "./drawn-cover";

/** Null if the song has no picture, or it cannot be opened now. */
export type LoadPicture = (songId: string) => Promise<Blob | null>;

const REST_MS = 150; // Moving quickly through the list opens no file (SPEC-008, N-9)

/** The address of the picture of this song, or null for as long as there is none to show. */
function usePicture(songId: string, isOpen: boolean, load: LoadPicture) {
  const [picture, setPicture] = useState<{ songId: string; address: string } | null>(null);
  useEffect(() => {
    if (!isOpen) return;
    let address: string | null = null;
    let isOver = false;
    const timer = setTimeout(async () => {
      const file = await load(songId);
      if (!file || isOver) return;
      address = URL.createObjectURL(file);
      setPicture({ songId, address });
    }, REST_MS);
    return () => {
      isOver = true;
      clearTimeout(timer);
      if (address) URL.revokeObjectURL(address);
      setPicture(null);
    };
  }, [songId, isOpen, load]);
  return {
    address: picture?.songId === songId ? picture.address : null,
    giveUp: () => setPicture(null),
  };
}

type SongCoverProps = { song: Song; isOpen: boolean; load: LoadPicture };

/** The drawn cover is there at once, and the picture covers it when it has arrived. */
export function SongCover({ song, isOpen, load }: SongCoverProps) {
  const { address, giveUp } = usePicture(song.id, isOpen, load);
  return (
    <div className="cover-place">
      <DrawnCover hash={song.chartHash ?? ""} />
      {address && <img className="cover" src={address} alt="" onError={giveUp} />}
    </div>
  );
}
