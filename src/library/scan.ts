// What happened to the songs of a folder since it was read last (SPEC-007, F-16). Songs are recognized by their path, and by
// the names, sizes, and dates of their files. A song that is somewhere else is recognized by its chart.
import type { FolderFile } from "../storage/folder-files";
import { type FoundSong, isSng, isSongIni, nameIn } from "./find-songs";
import { type FileState, haveSameSettings, type Song, type SongFacts, wasRead } from "./song";

export type FoundState = { path: string; files: readonly FileState[] };
export type ScanOptions = {
  /** False where the browser hides song.ini. */
  seesSettings: boolean;
  /** Reads every song, also those that look unchanged. */
  isComplete: boolean;
};
export type ScanCounts = {
  added: number;
  changed: number;
  moved: number;
  /** Songs that were missing, and are back. */
  returned: number;
  /** Missing now, and not before. */
  missing: number;
};

export const stateOf = ({ path, files }: FoundSong<FolderFile>): FoundState => {
  return {
    path,
    files: [...files].map(([name, { file }]) => ({ name, size: file.size, modified: file.lastModified })),
  };
};

const printOf = (files: readonly FileState[], withSettings: boolean) => {
  return files
    .filter(({ name }) => withSettings || !isSongIni(name))
    .map(({ name, size, modified }) => `${name}/${size}/${modified}`) // No name of a file holds a "/"
    .sort()
    .join("/");
};
export const haveSameFiles = (a: readonly FileState[], b: readonly FileState[], withSettings = true) => {
  return printOf(a, withSettings) === printOf(b, withSettings);
};

/** The songs that have to be read, because they are new or something about them has changed. */
export function songsToRead(
  known: readonly Song[],
  found: readonly FoundState[],
  { seesSettings, isComplete }: ScanOptions,
): FoundState[] {
  if (isComplete) return [...found];
  const byPath = new Map(known.map((song) => [song.path, song]));
  return found.filter(({ path, files }) => {
    const song = byPath.get(path);
    if (!song) return true;
    // Reading an incomplete song again only helps if its settings can be seen now
    if (!wasRead(song) && (seesSettings || song.problem?.code !== "settings-hidden")) return true;
    const seesAll = seesSettings || isSng(path);
    const isFromEarlierVersion = !song.intensities || !song.preview;
    return (seesAll && isFromEarlierVersion) || !haveSameFiles(song.files, files, seesAll);
  });
}

export type Scan = {
  folderId: string;
  found: readonly FoundState[];
  /** The facts of the songs that were read, by path. */
  read: ReadonlyMap<string, SongFacts>;
  seesSettings: boolean;
  newId: () => string;
};

/** Finds the known song that a chart belonged to, and gives each known song away only once. */
function createIdentities(candidates: readonly Song[]) {
  const left = new Set(candidates);
  const byChart = Map.groupBy(candidates, ({ chartHash }) => chartHash);
  return {
    take: (song: Song) => left.delete(song),
    /** The song that has moved to this path. */
    find(path: string, facts: SongFacts): Song | undefined {
      if (!facts.chartHash) return undefined;
      const same = (byChart.get(facts.chartHash) ?? []).filter((song) => {
        // Settings that are hidden now were read before, so they do not speak against it
        return left.has(song) && wasRead(song) && (!wasRead(facts) || haveSameSettings(song, facts));
      });
      return same.find((song) => nameIn(song.path) === nameIn(path)) ?? same[0];
    },
    has: (song: Song) => left.has(song),
    left: () => [...left],
  };
}

/** Keeps the entry of a song.ini that is hidden, so that the song counts as unchanged when it is seen again. */
function filesToKeep(found: FoundState, song: Song | undefined, seesSettings: boolean) {
  const hidden = seesSettings || isSng(found.path) ? [] : (song?.files.filter(({ name }) => isSongIni(name)) ?? []);
  return [...found.files.filter(({ name }) => !hidden.some((file) => file.name === name)), ...hidden];
}

type Read = { state: FoundState; facts: SongFacts };

/** The changes of one scan, collected step by step. Each path and each known song is settled once. */
function createChanges(songs: readonly Song[], { folderId, found, read, seesSettings, newId }: Scan) {
  const foundPaths = new Set(found.map(({ path }) => path));
  const isHere = (song: Song) => song.folderId === folderId;
  const known = new Map(songs.filter(isHere).map((song) => [song.path, song]));
  const identities = createIdentities(
    songs.filter((song) => (isHere(song) ? read.has(song.path) || !foundPaths.has(song.path) : song.isMissing)),
  );
  const counts: ScanCounts = { added: 0, changed: 0, moved: 0, returned: 0, missing: 0 };
  const after = new Map<string, Song>();
  const added: Song[] = [];
  const open = new Map<string, Read>();
  /** Songs whose files are not the ones that were compared with their copies. */
  const changed = new Set<string>();
  for (const state of found) {
    const facts = read.get(state.path);
    if (facts) open.set(state.path, { state, facts });
  }

  const settle = ({ state, facts }: Read, song: Song) => {
    identities.take(song);
    open.delete(state.path);
    const files = filesToKeep(state, song, seesSettings);
    if (!haveSameFiles(song.files, files)) changed.add(song.id);
    after.set(song.id, { ...song, ...facts, folderId, path: state.path, files, isMissing: false });
  };
  const loseSight = (song: Song) => {
    if (song.isMissing) return;
    counts.missing += 1;
    after.set(song.id, { ...song, isMissing: true });
  };

  return {
    /** Songs that were not read again, because their files are as before. */
    keepUnchanged() {
      for (const { path } of found) {
        const song = known.get(path);
        if (!song?.isMissing || read.has(path)) continue;
        counts.returned += 1;
        after.set(song.id, { ...song, isMissing: false });
      }
    },
    /** A file that cannot be opened now says nothing about the song, so what was known stays. */
    keepUnopened() {
      for (const { state, facts } of [...open.values()]) {
        const song = known.get(state.path);
        if (!song || facts.problem?.code !== "file-not-opened" || !wasRead(song)) continue;
        identities.take(song);
        open.delete(state.path);
        loseSight(song);
      }
    },
    /** Comes before moved songs, or a copy elsewhere could take the identity. */
    settleSameChart() {
      for (const each of [...open.values()]) {
        const song = known.get(each.state.path);
        if (!song || each.facts.chartHash === null || each.facts.chartHash !== song.chartHash) continue;
        const isChanged = !haveSameFiles(song.files, each.state.files, seesSettings || isSng(each.state.path));
        if (isChanged) counts.changed += 1;
        settle(each, song);
      }
    },
    settleMoved() {
      for (const each of [...open.values()]) {
        const song = identities.find(each.state.path, each.facts);
        if (!song) continue;
        counts.moved += 1;
        const facts = wasRead(each.facts) ? each.facts : { ...song, audio: each.facts.audio };
        settle({ state: each.state, facts }, song);
      }
    },
    settleRest() {
      let order = songs.reduce((last, song) => Math.max(last, song.order), 0);
      for (const each of [...open.values()]) {
        const { state, facts } = each;
        const song = known.get(state.path);
        if (song && identities.has(song)) {
          counts.changed += 1;
          settle(each, song);
          continue;
        }
        counts.added += 1;
        order += 1;
        const place = { id: newId(), folderId, path: state.path, files: state.files, order };
        added.push({ ...facts, ...place, isMissing: false, isRemoved: false, behind: null });
      }
    },
    loseTheRest() {
      for (const song of identities.left()) loseSight(song);
    },
    result() {
      const isOutdated = ({ id, behind }: Song) => {
        return behind?.why === "same" && (changed.has(id) || changed.has(behind.id));
      };
      const all = songs.map((song) => after.get(song.id) ?? song);
      return { songs: [...all.map((song) => (isOutdated(song) ? { ...song, behind: null } : song)), ...added], counts };
    },
  };
}

/** All songs of the library after the scan of one folder. No known song is ever lost. */
export function mergeScan(songs: readonly Song[], scan: Scan): { songs: Song[]; counts: ScanCounts } {
  const changes = createChanges(songs, scan);
  changes.keepUnchanged();
  changes.keepUnopened();
  changes.settleSameChart();
  changes.settleMoved();
  changes.settleRest();
  changes.loseTheRest();
  return changes.result();
}
