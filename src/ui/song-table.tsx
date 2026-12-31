import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { INSTRUMENTS, type Part, type Song } from "../library/song";
import type { Line } from "../library/song-lines";
import { InstrumentIcon } from "./instrument-icon";
import { SongButton } from "./song-button";
import { countWords, DIFFICULTY_NAMES, lengthWords } from "./song-words";

const ROW_HEIGHT = 2.5; // Of the size of the text
const ROWS_BEYOND = 12; // Drawn above and below what can be seen

type Seen = { first: number; count: number; row: number };

/** Which rows can be seen in the box that scrolls. Thousands of rows on the page would make every step slow. */
function useSeenRows() {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState<Seen>({ first: 0, count: 0, row: 40 });
  const look = () => {
    if (!box.current) return;
    const row = Math.round(Number.parseFloat(getComputedStyle(box.current).fontSize) * ROW_HEIGHT);
    const first = Math.floor(box.current.scrollTop / row);
    const count = Math.ceil(box.current.clientHeight / row);
    setSeen((before) => {
      return before.first === first && before.count === count && before.row === row ? before : { first, count, row };
    });
  };
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(look);
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  return { box, seen, look };
}

const LEVELS = Object.keys(DIFFICULTY_NAMES) as Part["difficulty"][];
const LETTERS: Readonly<Record<Part["difficulty"], string>> = { easy: "E", medium: "M", hard: "H", expert: "X" };

/** Each difficulty has its own place, so that the same ones are below each other. */
const Levels = ({ parts, instrument }: { parts: readonly Part[]; instrument: Part["instrument"] }) => {
  const present = LEVELS.filter((level) => {
    return parts.some((part) => part.instrument === instrument && part.difficulty === level);
  });
  if (!present.length) return null;
  return (
    <span className="levels" role="img" aria-label={present.map((level) => DIFFICULTY_NAMES[level]).join(", ")}>
      {LEVELS.map((level) => {
        return <i key={level}>{present.includes(level) ? LETTERS[level] : "\u00b7"}</i>;
      })}
    </span>
  );
};

const Space = ({ height }: { height: number }) => {
  return (
    <tr style={{ height: `${height}px` }}>
      <td />
    </tr>
  );
};

export type SongTableProps = {
  lines: readonly Line[];
  label: string;
  onPress: (songId: string) => void;
  toggle: (section: string) => void;
};

/** Songs in columns, with a line above each section. */
export function SongTable({ lines, label, onPress, toggle }: SongTableProps) {
  const { box, seen, look } = useSeenRows();
  const songs = useMemo(() => {
    return lines.flatMap((line) => (line.kind === "song" ? line.entry.charts.slice(0, 1) : []));
  }, [lines]);
  const instruments = useMemo(() => {
    return INSTRUMENTS.filter((instrument) => {
      return songs.some(({ parts }) => parts.some((part) => part.instrument === instrument));
    });
  }, [songs]);
  // The last rows can be gone after a search
  const first = Math.max(0, Math.min(seen.first, lines.length - seen.count) - ROWS_BEYOND);
  const end = Math.min(lines.length, first + seen.count + 2 * ROWS_BEYOND);
  const columns = 4 + instruments.length;
  const songRow = (song: Song, index: number) => {
    return (
      <tr key={song.id} aria-rowindex={index + 2} style={{ height: `${seen.row}px` }}>
        <td className="name" dir="auto" title={song.title}>
          {song.title}
        </td>
        <td dir="auto" title={song.artist}>
          {song.isMissing ? "Its files are not where they were." : song.artist}
        </td>
        <td className="time">{lengthWords(song.length, "~")}</td>
        {instruments.map((instrument) => {
          return (
            <td key={instrument}>
              <Levels parts={song.parts} instrument={instrument} />
            </td>
          );
        })}
        <td className="action">
          <SongButton song={song} label={label} onPress={onPress} />
        </td>
      </tr>
    );
  };
  return (
    <div className="song-table" ref={box} onScroll={look}>
      <table aria-rowcount={lines.length + 1}>
        <colgroup>
          <col className="wide" />
          <col />
          <col className="time" />
          {instruments.map((instrument) => {
            return <col key={instrument} className="part" />;
          })}
          <col className="action" />
        </colgroup>
        <thead>
          <tr aria-rowindex={1}>
            <th scope="col">Title</th>
            <th scope="col">Artist</th>
            <th scope="col" className="time">
              Length
            </th>
            {instruments.map((instrument) => {
              return (
                <th key={instrument} scope="col">
                  <InstrumentIcon instrument={instrument} />
                </th>
              );
            })}
            <th scope="col" aria-label="Action" />
          </tr>
        </thead>
        <tbody>
          <Space height={first * seen.row} />
          {lines.slice(first, end).map((line, i) => {
            const index = first + i;
            if (line.kind === "song") return line.entry.charts[0] && songRow(line.entry.charts[0], index);
            const { section, songs: count, isClosed } = line;
            return (
              <tr key={section.key} className="section" aria-rowindex={index + 2} style={{ height: `${seen.row}px` }}>
                <th scope="rowgroup" colSpan={columns}>
                  <button type="button" aria-expanded={!isClosed} onClick={() => toggle(section.key)}>
                    <span className="fold" aria-hidden="true">
                      {isClosed ? "+" : "\u2212"}
                    </span>
                    {section.name} <span className="count">{countWords(count)}</span>
                  </button>
                </th>
              </tr>
            );
          })}
          <Space height={(lines.length - end) * seen.row} />
        </tbody>
      </table>
    </div>
  );
}
