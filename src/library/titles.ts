import type { SongIni } from "../formats/song-ini";
import type { SongFacts } from "./song";

export type Titles = Pick<SongFacts, "title" | "artist" | "album" | "year" | "genre" | "charter">;

/** Marks for color and style, which other games understand in titles. */
const STYLE_MARKS =
  /<\/?(?:b|i|u|s|align|alpha|color|cspace|font|gradient|lowercase|mark|material|size|smallcaps|sub|sup|uppercase)(?:[ =][^<>]*)?>/gi;

const plain = (text: string) => text.replace(STYLE_MARKS, "").trim();

/** Takes each text from the first source that has it. Other documentation calls the charter `frets`, too. */
export function readTitles(sources: readonly SongIni[], nameOfFolder: string): Titles {
  const find = (...keys: string[]) => {
    for (const source of sources) {
      for (const key of keys) {
        const text = plain(source.get(key) ?? "");
        if (text) return text;
      }
    }
    return "";
  };
  return {
    title: find("name") || nameOfFolder,
    artist: find("artist"),
    album: find("album"),
    year: find("year"),
    genre: find("genre"),
    charter: find("charter", "frets"),
  };
}
