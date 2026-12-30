// Finds and reads the songs of one folder. It runs in a worker, and in tests also without one.
import type { FolderContents, FolderFile } from "../storage/folder-files";
import { type FoundSong, findSongs } from "./find-songs";
import { type ReadOptions, readSong } from "./read-song";
import { type FoundState, stateOf } from "./scan";
import type { SongFacts } from "./song";

const SONGS_AT_ONCE = 32; // As in SPK-024

export type Listed = { found: FoundState[]; hasUnread: boolean };
export type SongToRead = { path: string; known: SongFacts | null };
export type ReadSongs = Omit<ReadOptions, "known"> & { songs: readonly SongToRead[] };
export type OnRead = (path: string, facts: SongFacts) => void;

export function createSongReader() {
  let found = new Map<string, FoundSong<FolderFile>>();
  return {
    list({ files, hasUnread }: FolderContents): Listed {
      const songs = findSongs(files);
      found = new Map(songs.map((song) => [song.path, song]));
      return { found: songs.map(stateOf), hasUnread };
    },
    async read({ songs, ...options }: ReadSongs, onRead: OnRead) {
      const waiting = songs.values();
      await Promise.all(
        Array.from({ length: SONGS_AT_ONCE }, async () => {
          for (const { path, known } of waiting) {
            const song = found.get(path);
            if (song) onRead(path, await readSong(song, { ...options, known }));
          }
        }),
      );
    },
  };
}
