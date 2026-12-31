import type { Availability } from "../library/availability";
import { HIGHEST_INTENSITY } from "../library/list-facts";
import { choosePart, type Entry } from "../library/setlist";
import { INSTRUMENTS, type Part, type Song } from "../library/song";
import { ACCESS_WORDS } from "./folder-list";
import { InstrumentIcon } from "./instrument-icon";
import { type LoadPicture, SongCover } from "./song-cover";
import { DIFFICULTY_NAMES, INSTRUMENT_NAMES, lengthWords } from "./song-words";

const LEVELS = Array.from({ length: HIGHEST_INTENSITY }, (_, i) => i + 1);

/** Nothing for a song that does not say how hard it is. */
function Intensity({ level }: { level: number | undefined }) {
  if (level === undefined) return null;
  return (
    <span className="intensity" role="img" aria-label={`Intensity ${level} of ${HIGHEST_INTENSITY}`}>
      {LEVELS.map((each) => {
        return <i key={each} className={each <= level ? "on" : ""} />;
      })}
    </span>
  );
}

const Instruments = ({ parts, intensities }: Song) => {
  const present = INSTRUMENTS.filter((instrument) => parts.some((part) => part.instrument === instrument));
  return (
    <ul className="instruments" aria-label="Instruments">
      {present.map((instrument) => {
        return (
          <li key={instrument}>
            <InstrumentIcon instrument={instrument} />
            <Intensity level={intensities?.[instrument]} />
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

export type SongDetailsProps = {
  entry: Entry;
  wanted: Pick<Part, "instrument" | "difficulty">;
  availabilityOf: (song: Song) => Availability;
  loadPicture: LoadPicture;
};

/** Everything about the chosen song. What the song does not say is left out. */
export function SongDetails({ entry, wanted, availabilityOf, loadPicture }: SongDetailsProps) {
  const [shown = entry.front] = entry.charts;
  const { title, artist, album, year, genre, charter, length } = shown;
  const availability = availabilityOf(shown);
  const part = choosePart(shown.parts, wanted);
  const facts = [
    { name: "Album", value: [album, year].filter(Boolean).join(", ") },
    { name: "Genre", value: genre },
    { name: entry.charts.length > 1 ? "Charts by" : "Chart by", value: chartersOf(entry) || charter },
    { name: "Length", value: lengthWords(length) },
  ];
  return (
    <section className="song-details" aria-label="The chosen song">
      <SongCover song={shown} isOpen={availability === "open"} load={loadPicture} />
      <h2 dir="auto">{title}</h2>
      <p className="artist" dir="auto">
        {artist}
      </p>
      <dl>
        {facts
          .filter(({ value }) => value)
          .map(({ name, value }) => {
            return (
              <div key={name}>
                <dt>{name}</dt>
                <dd dir="auto">{value}</dd>
              </div>
            );
          })}
      </dl>
      <Instruments {...shown} />
      {part && <BestScore {...part} />}
      {availability !== "open" && <p className="notice">{ACCESS_WORDS[availability]}</p>}
    </section>
  );
}

const chartersOf = ({ charts }: Entry) => {
  return [...new Set(charts.map(({ charter }) => charter).filter(Boolean))].join(", ");
};
