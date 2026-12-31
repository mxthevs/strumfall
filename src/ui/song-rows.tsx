import type { Ref } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Availability } from "../library/availability";
import type { Song } from "../library/song";
import { type Line, type SectionLine, type SongLine, sectionOfLine } from "../library/song-lines";
import { ScrollRail } from "./scroll-rail";
import { SlidingTitle } from "./sliding-title";
import { countWords, lengthWords } from "./song-words";
import { useReducedMotion } from "./use-reduced-motion";

/** Lines above and below the chosen one that exist on the page. More than fit on the screen. */
const ROWS_AROUND = 12;
const GLIDE_MS = 62; // In this time, the list covers about two thirds of what is left
const WHEEL_STEP = 40; // Pixels. Touchpads send many small steps

/** Moves the list to the chosen row, and says roughly where it is on the way. */
function useGlide(target: number, isStill: boolean, move: (position: number) => void) {
  const position = useRef(target);
  const [middle, setMiddle] = useState(Math.floor(target));
  useEffect(() => {
    const place = (next: number) => {
      position.current = next;
      move(next);
      setMiddle(Math.floor(next)); // Often enough to draw the lines that come near
    };
    // From far away, only the last rows glide by, because thousands would take too long to draw
    const nearest = Math.min(target + ROWS_AROUND, Math.max(target - ROWS_AROUND, position.current));
    let before = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const left = target - position.current;
      if (Math.abs(left) < 0.002) {
        place(target);
        return;
      }
      place(target - left * Math.exp(-Math.min(50, now - before) / GLIDE_MS));
      before = now;
      frame = requestAnimationFrame(step);
    };
    place(isStill ? target : nearest);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, isStill]);
  return middle;
}

const SECTION_HEIGHT = 0.62; // Of a row with a song

/** Where each line begins, in rows. */
function placesOf(lines: readonly Line[]) {
  let end = 0;
  return lines.map(({ kind }) => {
    const top = end;
    const height = kind === "section" ? SECTION_HEIGHT : 1;
    end += height;
    return { top, height };
  });
}
type Place = ReturnType<typeof placesOf>[number];
const START: Place = { top: 0, height: 1 };

/** The number of lines that begin at this position or above it. */
function countAbove(places: readonly Place[], position: number) {
  let [low, high] = [0, places.length];
  while (low < high) {
    const half = (low + high) >> 1;
    if ((places[half]?.top ?? 0) <= position) low = half + 1;
    else high = half;
  }
  return low;
}

export type SongRowsProps = {
  lines: readonly Line[];
  chosen: number;
  /** Also those in closed sections. */
  songs: number;
  availabilityOf: (song: Song) => Availability;
  onMove: (index: number) => void;
  /** With the scroll bar. */
  onScroll: (index: number) => void;
  onChoose: (index: number) => void;
  listRef: Ref<HTMLDivElement>;
};

const rowId = (index: number) => `song-row-${index}`;

type SongTextProps = { line: SongLine; isSliding: boolean; isOpen: boolean };
const SongText = ({ line, isSliding, isOpen }: SongTextProps) => {
  const { front, charts } = line.entry;
  return (
    <>
      <span className="words">
        <SlidingTitle text={front.title} isSliding={isSliding} />
        <span className="artist" dir="auto">
          {front.artist}
        </span>
      </span>
      {charts.length > 1 && <span className="tag">{charts.length} charts</span>}
      {!isOpen && <span className="tag">Not open</span>}
      <span className="time">{lengthWords(front.length)}</span>
    </>
  );
};

const SectionText = ({ section, songs, isClosed }: SectionLine) => {
  return (
    <>
      <span className="fold" role="img" aria-label={isClosed ? "Closed" : "Open"}>
        {isClosed ? "+" : "\u2212"}
      </span>
      <span className="name">{section.name}</span>
      <span className="count">{countWords(songs)}</span>
    </>
  );
};

/** The moving list. Only the lines near the chosen one are drawn, however long the list is (ADR-0003). */
export function SongRows(props: SongRowsProps) {
  const { lines, chosen, songs, availabilityOf, onMove, onScroll, onChoose, listRef } = props;
  const rows = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const isStill = useReducedMotion();
  const places = useMemo(() => placesOf(lines), [lines]);
  const { top, height } = places[chosen] ?? START;
  // The middle of the chosen line, so that lines of each height stop in the middle of the list
  const middle = useGlide(top + height / 2, isStill, (position) => {
    rows.current?.style.setProperty("--position", position.toFixed(4));
  });
  const first = Math.max(0, countAbove(places, middle) - ROWS_AROUND);
  const near = lines.slice(first, first + 2 * ROWS_AROUND);

  const onWheel = useRef((_: number) => {});
  onWheel.current = (by) => onMove(chosen + by);
  useEffect(() => {
    let rolled = 0;
    const roll = (event: WheelEvent) => {
      if (event.ctrlKey) return; // The browser enlarges the page
      event.preventDefault();
      rolled += event.deltaY;
      if (Math.abs(rolled) < WHEEL_STEP) return;
      onWheel.current(Math.sign(rolled));
      rolled = 0;
    };
    view.current?.addEventListener("wheel", roll, { passive: false });
    return () => view.current?.removeEventListener("wheel", roll);
  }, []);

  const rowOf = (line: Line, index: number) => {
    const { top: begin, height: size } = places[index] ?? START;
    const isChosen = index === chosen;
    const isSection = line.kind === "section";
    const isOpen = isSection || line.entry.charts.some((song) => availabilityOf(song) === "open");
    return (
      // biome-ignore lint/a11y/useKeyWithClickEvents: The list itself reacts to the keyboard
      // biome-ignore lint/a11y/useFocusableInteractive: The focus stays on the list, which names the chosen line
      <div
        key={isSection ? line.section.key : line.entry.front.id}
        id={rowId(index)}
        className={`song-row${isSection ? " section" : ""}${isOpen ? "" : " unavailable"}`}
        style={{ "--top": begin, "--height": size }}
        role="option"
        aria-selected={isChosen}
        aria-posinset={isSection ? undefined : line.number}
        aria-setsize={isSection ? undefined : songs}
        onClick={() => (isSection || isChosen ? onChoose(index) : onMove(index))}
      >
        {isSection ? (
          <SectionText {...line} />
        ) : (
          <SongText line={line} isSliding={isChosen && !isStill} isOpen={isOpen} />
        )}
      </div>
    );
  };

  const line = lines[chosen];
  const last = Math.max(1, lines.length - 1);
  return (
    <div className="song-view" ref={view}>
      <div className="shelf" style={{ "--height": height }} aria-hidden="true" />
      <div
        ref={listRef}
        className="song-rows"
        role="listbox"
        tabIndex={0}
        aria-label="Songs"
        aria-activedescendant={rowId(chosen)}
      >
        <div ref={rows} className="moving-rows" role="presentation">
          {near.map((each, i) => rowOf(each, first + i))}
        </div>
      </div>
      <ScrollRail
        position={chosen / last}
        label={line ? sectionOfLine(line).name : null}
        onMove={(position) => onScroll(Math.round(position * last))}
      />
    </div>
  );
}
