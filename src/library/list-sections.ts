// The parts of a sorted song list, such as all titles that begin with "A" (SPEC-008, F-30).
import { plainText } from "./plain-text";
import type { Order } from "./setlist-view";
import type { Song } from "./song";

export type ListSection = {
  key: string;
  /** Null if the list has no visible parts in this order. */
  name: string | null;
  /** Sections are ordered by this number, and then by name. */
  rank: number;
};

const RANKS = { symbols: 0, digits: 1, letters: 2, others: 3 } as const;
/** For songs that do not say the value. They come last, in both directions. */
export const NOT_SAID = Number.POSITIVE_INFINITY;

const section = (order: Order, name: string, rank: number): ListSection => ({ key: `${order} ${name}`, name, rank });

/** The first character decides, so "(I Just) Died" is among the symbols, as in Clone Hero and YARG. */
function byFirstLetter(order: Order, text: string): ListSection {
  const [first = ""] = text.normalize("NFKD").trim();
  if (!first) return section(order, `No ${order}`, NOT_SAID);
  if (/\p{N}/u.test(first)) return section(order, "0-9", RANKS.digits);
  if (!/\p{L}/u.test(first)) return section(order, "Symbols", RANKS.symbols);
  // Scripts with thousands of characters would have a section for nearly every song
  if (!/[\p{sc=Latin}\p{sc=Greek}\p{sc=Cyrillic}]/u.test(first)) return section(order, "Other letters", RANKS.others);
  return section(order, (plainText(first)[0] ?? first).toUpperCase(), RANKS.letters);
}

export const yearOf = ({ year }: Song) => Number(year.match(/\d{4}/)?.[0]) || null;

const SECTIONS: Readonly<Record<Order, (song: Song) => ListSection>> = {
  title: ({ title }) => byFirstLetter("title", title),
  artist: ({ artist }) => byFirstLetter("artist", artist),
  album: ({ album }) => byFirstLetter("album", album),
  year: (song) => {
    const year = yearOf(song);
    if (year === null) return section("year", "No year", NOT_SAID);
    const decade = Math.floor(year / 10) * 10;
    return section("year", `${decade}s`, decade);
  },
  length: ({ length }) => {
    if (!length) return section("length", "No length", NOT_SAID);
    const minute = Math.floor(length.ms / 60_000);
    return section("length", `${minute}:00 to ${minute}:59`, minute);
  },
  // Whatever was added together. The game does not know when that was, so there is nothing to show
  added: ({ folderId }) => ({ key: folderId, name: null, rank: 0 }),
};

export const sectionOf = (song: Song, order: Order): ListSection => SECTIONS[order](song);
