// Songs with the same chart: which of them is listed, and when the player has to decide (SPEC-007, F-18 to F-21).
import { type FileState, haveSameSettings, type Song } from "./song";

/** Whether the audio of both songs is the same, byte for byte. Null if that cannot be read now. */
export type CompareAudio = (a: Song, b: Song) => Promise<boolean | null>;

const isSameSize = (a: readonly FileState[], b: readonly FileState[]) => {
  return a.length === b.length && a.every(({ name, size }, i) => name === b[i]?.name && size === b[i]?.size);
};
/** Null for an .sng, whose files inside are not known here. */
const audioOf = ({ files, audio }: Song): FileState[] | null => {
  const found = files.filter(({ name }) => audio.includes(name)).sort((a, b) => (a.name < b.name ? -1 : 1));
  return found.length === audio.length ? found : null;
};
function mayHaveSameAudio(a: Song, b: Song) {
  const [audioA, audioB] = [audioOf(a), audioOf(b)];
  if (audioA && audioB) return isSameSize(audioA, audioB);
  return [...a.audio].sort().join("/") === [...b.audio].sort().join("/");
}
const maySame = (a: Song, b: Song) => {
  return a.chartHash === b.chartHash && haveSameSettings(a, b) && mayHaveSameAudio(a, b);
};

/** Only songs that can be played have copies. */
const groupsOf = (songs: readonly Song[]) => {
  const playable = songs.filter(({ problem, chartHash }) => problem === null && chartHash !== null);
  return [...Map.groupBy(playable, ({ chartHash }) => chartHash).values()].filter((group) => group.length > 1);
};

/** Takes back every link that no longer holds, because one of its songs has changed or is gone. */
function dropWrongLinks(songs: readonly Song[]): Song[] {
  const byId = new Map(songs.map((song) => [song.id, song]));
  return songs.map((song) => {
    if (!song.behind) return song;
    const front = byId.get(song.behind.id);
    const isPlayable = front?.problem === null && song.problem === null;
    const holds = song.behind.why === "same" ? front && maySame(song, front) : front?.chartHash === song.chartHash;
    return isPlayable && holds ? song : { ...song, behind: null };
  });
}

/** Puts every song behind the first one that is the same. Compares audio only where nothing else differs. */
export async function linkCopies(songs: readonly Song[], compareAudio: CompareAudio): Promise<Song[]> {
  const checked = dropWrongLinks(songs);
  const links = new Map<string, Song["behind"]>();
  for (const group of groupsOf(checked)) {
    const fronts: Song[] = [];
    for (const song of group.sort((a, b) => a.order - b.order)) {
      if (song.behind?.why === "same") continue;
      // One that the player passed over stays there, and so does whatever is the same as it
      const front = song.behind ? undefined : await findSame(song, fronts, compareAudio);
      if (front) links.set(song.id, { id: front.id, why: "same" });
      else fronts.push(song);
    }
  }
  // Songs without a new link stay the same objects, so that only changes are saved
  return checked.map((song) => {
    const behind = links.get(song.id);
    return behind ? { ...song, behind } : song;
  });
}

async function findSame(song: Song, fronts: readonly Song[], compareAudio: CompareAudio) {
  for (const front of fronts) {
    // If one of them cannot be read now, equal names and sizes have to do
    if (maySame(song, front) && (await compareAudio(song, front)) !== false) return front;
  }
  return undefined;
}

/** The player wants this one of several songs with the same chart. */
export function preferSong(songs: readonly Song[], id: string): Song[] {
  const chosen = songs.find((song) => song.id === id);
  if (!chosen) return [...songs];
  return songs.map((song) => {
    if (song.id === id) return { ...song, behind: null };
    const isRival = song.problem === null && song.chartHash === chosen.chartHash && song.behind?.why !== "same";
    return isRival ? { ...song, behind: { id, why: "chosen" } } : song;
  });
}

export type Listing = {
  /** What the player sees, in no particular order. */
  listed: Song[];
  /** Songs with the same chart that differ, where the player has not decided yet. */
  questions: Song[][];
  removed: Song[];
};

/** The song at the end of the links that say "the same". */
function firstOfSame(song: Song, byId: ReadonlyMap<string, Song>): Song {
  let first = song;
  while (first.behind?.why === "same") {
    const next = byId.get(first.behind.id);
    if (!next) break;
    first = next;
  }
  return first;
}

/** Songs that are the same are removed together, and come back together. Otherwise a copy would take the place. */
export function markRemoved(songs: readonly Song[], id: string, isRemoved: boolean): Song[] {
  const byId = new Map(songs.map((song) => [song.id, song]));
  const chosen = byId.get(id);
  const first = chosen && firstOfSame(chosen, byId);
  return songs.map((song) => (firstOfSame(song, byId) === first ? { ...song, isRemoved } : song));
}

export function listSongs(songs: readonly Song[], canOpen: (song: Song) => boolean): Listing {
  const byId = new Map(songs.map((song) => [song.id, song]));
  const isFirst = (song: Song) => firstOfSame(song, byId) === song;
  const isHidden = (song: Song) => firstOfSame(song, byId).isRemoved;
  const isShown = (song: Song | undefined) => song !== undefined && !isHidden(song);
  const isFront = ({ behind }: Song) => !behind || (behind.why === "chosen" && !isShown(byId.get(behind.id)));
  const visible = songs.filter((song) => !isHidden(song));
  const removed = songs.filter((song) => song.isRemoved && isFirst(song));
  const listing: Listing = { listed: [], questions: [], removed };

  const isInGroup = new Set<Song>();
  for (const group of groupsOf(visible)) {
    for (const song of group) isInGroup.add(song);
    group.sort((a, b) => a.order - b.order);
    const fronts = group.filter(isFront);
    const [front] = fronts.filter(({ isMissing }) => !isMissing).concat(fronts);
    const isSameAsFront = (song: Song) => firstOfSame(song, byId) === front;
    const rank = (song: Song) => {
      return [!song.isMissing, isSameAsFront(song), canOpen(song), song === front].map(Number).join("");
    };
    // The first of equal ones stays first, because sorting is stable
    const [best] = group.toSorted((a, b) => Number(rank(b)) - Number(rank(a)));
    if (best) listing.listed.push(best);
    const rivals = fronts.filter(({ isMissing }) => !isMissing);
    if (rivals.length > 1) listing.questions.push(rivals);
  }
  listing.listed.push(...visible.filter((song) => !isInGroup.has(song)));
  return listing;
}
