// The songs of the library as the player browses them: charts of one song together, in order, and filtered (SPEC-008).
import { DIFFICULTIES, type Difficulty, type Instrument } from "../chart/chart";
import { plainText } from "./plain-text";
import type { Order, SetlistFilter } from "./setlist-view";
import type { Part, Song } from "./song";

/** One line of the list. */
export type Entry = {
  /** Gives the entry its text: the chart that was there first. */
  front: Song;
  /** All of them, or those that a filter leaves. Never empty. */
  charts: readonly Song[];
};

const LONGEST_DIFFERENCE = 2000; // Milliseconds, as proposed in RES-013

const byOrder = (a: Song, b: Song) => a.order - b.order;

const mayBeSameSong = ({ length: a }: Song, { length: b }: Song) => {
  if (!a || !b || a.isEstimate || b.isEstimate) return true;
  return Math.abs(a.ms - b.ms) <= LONGEST_DIFFERENCE;
};

/** Null for a song that says too little about itself to be compared. */
const nameOf = ({ artist, title }: Song) => {
  const names = [plainText(artist), plainText(title)];
  return names.every(Boolean) ? names.join("/") : null;
};

/** Each chart is compared with the first one of its group, so that the result does not depend on chance. */
export function groupCharts(songs: readonly Song[], isGrouped: boolean): Entry[] {
  const entries: { front: Song; charts: Song[] }[] = [];
  const byName = new Map<string, typeof entries>();
  for (const song of songs.toSorted(byOrder)) {
    const name = isGrouped ? nameOf(song) : null;
    const same = name === null ? [] : (byName.get(name) ?? []);
    const entry = same.find(({ front }) => mayBeSameSong(front, song));
    if (entry) {
      entry.charts.push(song);
      continue;
    }
    const next = { front: song, charts: [song] };
    entries.push(next);
    if (name !== null) byName.set(name, [...same, next]);
  }
  return entries;
}

const { compare: compareTexts } = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
  ignorePunctuation: true,
});

/** What each order compares. Null if the song does not say it. */
const VALUES: Readonly<Record<Order, (song: Song) => string | number | null>> = {
  title: ({ title }) => title || null,
  artist: ({ artist }) => artist || null,
  album: ({ album }) => album || null,
  year: ({ year }) => Number(year.match(/\d{4}/)?.[0]) || null,
  length: ({ length }) => length?.ms ?? null,
  added: ({ order }) => order,
};
const compareValues = (a: string | number, b: string | number) => {
  return typeof a === "number" && typeof b === "number" ? a - b : compareTexts(`${a}`, `${b}`);
};
const compareEqual = (a: Song, b: Song) => {
  return compareTexts(a.artist, b.artist) || compareTexts(a.title, b.title) || byOrder(a, b);
};

/** Songs without the value come last in both directions. */
export function sortEntries(entries: readonly Entry[], order: Order, isDescending: boolean): Entry[] {
  const direction = isDescending ? -1 : 1;
  const compare = ({ front: a }: Entry, { front: b }: Entry) => {
    const [valueA, valueB] = [VALUES[order](a), VALUES[order](b)];
    if (valueA === null || valueB === null) {
      return Number(valueA === null) - Number(valueB === null) || compareEqual(a, b);
    }
    return direction * compareValues(valueA, valueB) || compareEqual(a, b);
  };
  return entries.toSorted(compare);
}

/** Every text that the search looks into. Made once for each song, because every typed letter asks for all of them. */
const textsOfSongs = new WeakMap<Song, string>();
function textOf(song: Song) {
  const known = textsOfSongs.get(song);
  if (known !== undefined) return known;
  const text = [song.title, song.artist, song.album, song.genre, song.charter].map(plainText).join("\n");
  textsOfSongs.set(song, text);
  return text;
}

type Fits = (song: Song) => boolean;

const fitsPart = ({ instrument, difficulty }: SetlistFilter): Fits => {
  if (!instrument && !difficulty) return () => true;
  return ({ parts }) => {
    return parts.some((part) => {
      return (!instrument || part.instrument === instrument) && (!difficulty || part.difficulty === difficulty);
    });
  };
};

/** Keeps the entries of which at least one chart fits the filter and the search, with only the charts that fit. */
export function filterEntries(
  entries: readonly Entry[],
  { search, isOpen, ...filter }: Omit<SetlistFilter, "isOpen"> & { search: string; isOpen: Fits | null },
): Entry[] {
  const words = plainText(search).split(" ").filter(Boolean);
  const genre = filter.genre === null ? null : plainText(filter.genre);
  const hasPart = fitsPart({ ...filter, isOpen: false });
  const fits: Fits = (song) => {
    if (genre !== null && plainText(song.genre) !== genre) return false;
    if (!hasPart(song) || (isOpen && !isOpen(song))) return false;
    const text = words.length ? textOf(song) : "";
    return words.every((word) => text.includes(word));
  };
  return entries
    .map((entry) => ({ ...entry, charts: entry.charts.filter(fits) }))
    .filter(({ charts }) => charts.length > 0);
}

/** Every genre once, however it is written. */
export function genresOf(songs: readonly Song[]): string[] {
  const genres = new Map<string, string>();
  for (const { genre } of songs) {
    const plain = plainText(genre);
    if (plain && !genres.has(plain)) genres.set(plain, genre);
  }
  return [...genres.values()].sort(compareTexts);
}

/** What the songs between two jumps have in common. */
const SECTIONS: Readonly<Record<Order, (song: Song) => string | number>> = {
  title: ({ title }) => plainText(title).match(/^\p{L}/u)?.[0] ?? "",
  artist: ({ artist }) => plainText(artist),
  album: ({ album }) => plainText(album),
  year: (song) => VALUES.year(song) ?? "",
  length: ({ length }) => (length ? Math.floor(length.ms / 60_000) : ""),
  added: ({ folderId }) => folderId, // Whatever was added together
};

/** The place of the next section, or the beginning of this one, and then of the one before. */
export function jumpFrom(entries: readonly Entry[], from: number, order: Order, by: 1 | -1): number {
  const sectionAt = (index: number) => {
    const entry = entries[index];
    return entry && SECTIONS[order](entry.front);
  };
  if (by > 0) {
    const next = entries.findIndex((_, i) => i > from && sectionAt(i) !== sectionAt(from));
    return next < 0 ? entries.length - 1 : next;
  }
  let to = sectionAt(from - 1) === sectionAt(from) ? from : from - 1;
  while (to > 0 && sectionAt(to - 1) === sectionAt(to)) to -= 1;
  return Math.max(0, to);
}

const levelOf = ({ difficulty }: Pick<Part, "difficulty">) => DIFFICULTIES.indexOf(difficulty);

/** The part that the player probably wants: the same as last time, or else an easier one, or else a harder one. */
export function choosePart(parts: readonly Part[], wanted: { instrument: Instrument; difficulty: Difficulty }) {
  const same = parts.filter(({ instrument }) => instrument === wanted.instrument);
  const possible = same.length ? same : parts.filter(({ instrument }) => instrument === parts[0]?.instrument);
  const levels = possible.toSorted((a, b) => levelOf(a) - levelOf(b));
  return levels.findLast((part) => levelOf(part) <= levelOf(wanted)) ?? levels[0] ?? null;
}
