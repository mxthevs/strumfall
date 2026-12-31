// Which song the main menu plays (SPEC-008, F-38)

import { chooseMusic } from "./audio-files";
import { availabilityIn } from "./availability";
import type { LibraryState } from "./library";
import type { Song } from "./song";

type Songs = Pick<LibraryState, "listing" | "folders">;

/** Tells whether a song can be played, and heard now. */
function audibleIn(folders: Songs["folders"]) {
  const availabilityOf = availabilityIn(folders);
  return (song: Song) => {
    return song.problem === null && availabilityOf(song) === "open" && chooseMusic(song.audio).length > 0;
  };
}

export const songsToHear = ({ listing, folders }: Songs): Song[] => listing.listed.filter(audibleIn(folders));

/** For one song alone, because the library changes many times while it reads a folder. */
export function isStillToHear({ listing, folders }: Songs, songId: string): boolean {
  const song = listing.listed.find(({ id }) => id === songId);
  return song !== undefined && audibleIn(folders)(song);
}

/** Any of them, but not the last one again if there is another. `random` gives numbers from 0 up to 1, as Math.random. */
export function chooseAtRandom(songs: readonly Song[], lastId: string | null, random: () => number): Song | null {
  const others = songs.filter(({ id }) => id !== lastId);
  const possible = others.length ? others : songs;
  return possible[Math.floor(random() * possible.length)] ?? null;
}
