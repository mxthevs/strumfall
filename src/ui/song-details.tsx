import type { Availability } from "../library/availability";
import { choosePart, type Entry } from "../library/setlist";
import type { SetlistChoice } from "../library/setlist-view";
import { INSTRUMENTS, type Part, type Song } from "../library/song";
import type { Line, SectionLine } from "../library/song-lines";
import { InstrumentIcon } from "./instrument-icon";
import { SongBackdrop } from "./song-backdrop";
import { SongCover, type SongPictures, useSongPicture } from "./song-cover";
import { countWords, DIFFICULTY_NAMES, INSTRUMENT_NAMES, lengthWords } from "./song-words";

/** Each instrument has its own place, whichever of them the song has. */
const Instruments = ({ parts, intensities }: Song) => {
  return (
    <ul className="instruments" aria-label="Instruments">
      {INSTRUMENTS.map((instrument) => {
        const isAbsent = !parts.some((part) => part.instrument === instrument);
        const intensity = isAbsent ? undefined : intensities?.[instrument];
        return (
          <li key={instrument} className={isAbsent ? "absent" : ""} aria-hidden={isAbsent}>
            <InstrumentIcon {...{ instrument, intensity }} />
          </li>
        );
      })}
    </ul>
  );
};

const STARS = [1, 2, 3, 4, 5];

/** The place of the best score. Until the game counts points, no song has one, and it says so (SPEC-008, F-26). */
const BestScore = ({ instrument, difficulty }: Part) => {
  return (
    <div className="best-score">
      <p>
        {INSTRUMENT_NAMES[instrument]}, {DIFFICULTY_NAMES[difficulty]}
      </p>
      <p>Not played yet</p>
      <p className="stars" aria-hidden="true">
        {STARS.map((star) => {
          return (
            <svg key={star} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 1L15.2 8.3L23 9.1L17.1 14.4L18.8 22L12 18L5.2 22L6.9 14.4L1 9.1L8.8 8.3Z" />
            </svg>
          );
        })}
      </p>
    </div>
  );
};

/** Short, because they lie on the cover. The library says more. */
const NOTICES: Readonly<Record<Exclude<Availability, "open">, string>> = {
  asks: "The browser asks before it opens this song",
  closed: "Add its folder again to play it",
  missing: "Its folder is not where it was",
};

const chartersOf = ({ charts }: Entry) => {
  return [...new Set(charts.map(({ charter }) => charter).filter(Boolean))].join(", ");
};

type FactProps = { name: string; value: string | null | undefined };
const Fact = ({ name, value }: FactProps) => {
  return (
    <div>
      <dt>{name}</dt>
      <dd dir="auto" title={value || undefined} className={value ? "" : "unknown"}>
        {value || "Unknown"}
      </dd>
    </div>
  );
};

type ShownSong = { entry: Entry; song: Song; availability: Availability; picture: ReturnType<typeof useSongPicture> };
type SongFactsProps = ShownSong & Pick<SongDetailsProps, "wanted" | "openLibrary">;

/** Everything about a song that its line does not say. Each fact has its place, so nothing moves from song to song. */
const SongFacts = ({ entry, song, availability, picture, wanted, openLibrary }: SongFactsProps) => {
  const { album, year, genre, charter, length } = song;
  const part = choosePart(song.parts, wanted);
  return (
    <section className="song-details" aria-label="The chosen song">
      <SongCover {...{ song, picture }}>
        {availability !== "open" && (
          <button type="button" className="notice" onClick={openLibrary}>
            {NOTICES[availability]}
          </button>
        )}
      </SongCover>
      <dl>
        <Fact name="Album" value={album} />
        <Fact name="Genre" value={genre} />
        <Fact name={entry.charts.length > 1 ? "Charts by" : "Chart by"} value={chartersOf(entry) || charter} />
        <Fact name="Year" value={year} />
        <Fact name="Length" value={lengthWords(length)} />
      </dl>
      <Instruments {...song} />
      {part && <BestScore {...part} />}
    </section>
  );
};

/** Instead of a song, while the line of a section is chosen. */
const SectionDetails = ({ section, songs }: SectionLine) => {
  return (
    <section className="song-details" aria-label="The chosen section">
      <div className="cover-place section-name">
        <h2>{section.name}</h2>
      </div>
      <p>{countWords(songs)}</p>
    </section>
  );
};

export type SongDetailsProps = {
  line: Line;
  wanted: Pick<SetlistChoice, "songId" | "instrument" | "difficulty">;
  availabilityOf: (song: Song) => Availability;
  pictures: SongPictures;
  openLibrary: () => void;
};

/** Beside the list: what belongs to the chosen line. */
export function SongDetails({ line, wanted, availabilityOf, pictures, openLibrary }: SongDetailsProps) {
  const entry = line.kind === "song" ? line.entry : null;
  const song = entry && (entry.charts.find(({ id }) => id === wanted.songId) ?? entry.charts[0] ?? entry.front);
  const availability = song ? availabilityOf(song) : "open";
  const picture = useSongPicture(song, availability === "open", pictures);
  return (
    <>
      <SongBackdrop address={picture.address} />
      {entry && song && <SongFacts {...{ entry, song, availability, picture, wanted, openLibrary }} />}
      {line.kind === "section" && <SectionDetails {...line} />}
    </>
  );
}
