import { mayHavePicture } from "../library/open-picture";
import type { Song } from "../library/song";
import type { SongPictures } from "../ui/song-cover";

/** The last pictures stay ready, so that going back to a song shows its picture at once. */
const KEPT = 60;

/** Changes with the files of the song, so that a new picture is noticed after a scan. */
const keyOf = ({ id, files }: Song) => `${id} ${files.map(({ modified }) => modified).join(" ")}`;

export function createSongPictures(open: (songId: string) => Promise<Blob | null>) {
  /** The one that was used last is at the end. */
  const addresses = new Map<string, string | null>();
  const release = (key: string) => {
    const address = addresses.get(key);
    if (address) URL.revokeObjectURL(address);
    addresses.delete(key);
  };
  const keep = (key: string, address: string | null) => {
    release(key);
    addresses.set(key, address);
    for (const oldest of addresses.keys()) {
      if (addresses.size <= KEPT) break;
      release(oldest);
    }
  };
  return {
    known(song) {
      if (!mayHavePicture(song)) return null;
      const key = keyOf(song);
      const address = addresses.get(key);
      if (address === undefined) return undefined;
      addresses.delete(key);
      addresses.set(key, address);
      return address;
    },
    async load(song) {
      const picture = await open(song.id);
      keep(keyOf(song), picture && URL.createObjectURL(picture));
    },
    refuse: (song) => keep(keyOf(song), null),
    /** Everything was deleted. */
    forget() {
      for (const key of [...addresses.keys()]) release(key);
    },
  } satisfies SongPictures & { forget: () => void };
}
