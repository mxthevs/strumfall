import type { Ref } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Availability } from "../library/availability";
import type { Entry } from "../library/setlist";
import type { Song } from "../library/song";
import { SlidingTitle } from "./sliding-title";
import { lengthWords } from "./song-words";
import { useReducedMotion } from "./use-reduced-motion";

/** Rows above and below the chosen one that exist on the page. More than fit on the screen. */
const ROWS_AROUND = 8;
const GLIDE_MS = 62; // In this time, the list covers about two thirds of what is left
const WHEEL_STEP = 40; // Pixels. Touchpads send many small steps

/** Moves the list to the chosen row, and says which row is in the middle on the way. */
function useGlide(target: number, isStill: boolean, move: (position: number) => void) {
  const position = useRef(target);
  const [middle, setMiddle] = useState(target);
  useEffect(() => {
    const place = (next: number) => {
      position.current = next;
      move(next);
      setMiddle(Math.round(next));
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

export type SongRowsProps = {
  entries: readonly Entry[];
  chosen: number;
  availabilityOf: (song: Song) => Availability;
  onMove: (index: number) => void;
  onChoose: () => void;
  listRef: Ref<HTMLDivElement>;
};

const rowId = (index: number) => `song-row-${index}`;

/** The moving list. Only the rows near the chosen one are drawn, however long the list is (ADR-0003). */
export function SongRows({ entries, chosen, availabilityOf, onMove, onChoose, listRef }: SongRowsProps) {
  const rows = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const isStill = useReducedMotion();
  const middle = useGlide(chosen, isStill, (position) => {
    rows.current?.style.setProperty("--position", position.toFixed(4));
  });
  const first = Math.max(0, middle - ROWS_AROUND);
  const near = entries.slice(first, middle + ROWS_AROUND + 1);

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

  return (
    <div className="song-view" ref={view}>
      <div className="shelf" aria-hidden="true" />
      <div
        ref={listRef}
        className="song-rows"
        role="listbox"
        tabIndex={0}
        aria-label="Songs"
        aria-activedescendant={rowId(chosen)}
      >
        <div ref={rows} className="moving-rows" role="presentation">
          {near.map(({ front, charts }, i) => {
            const index = first + i;
            const isChosen = index === chosen;
            const isOpen = charts.some((song) => availabilityOf(song) === "open");
            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: The list itself reacts to the keyboard
              // biome-ignore lint/a11y/useFocusableInteractive: The focus stays on the list, which names the chosen row
              <div
                key={front.id}
                id={rowId(index)}
                className={`song-row${isOpen ? "" : " unavailable"}`}
                style={{ "--index": index }}
                role="option"
                aria-selected={isChosen}
                aria-posinset={index + 1}
                aria-setsize={entries.length}
                onClick={() => (isChosen ? onChoose() : onMove(index))}
              >
                <span className="words">
                  <SlidingTitle text={front.title} isSliding={isChosen && !isStill} />
                  <span className="artist" dir="auto">
                    {front.artist}
                  </span>
                </span>
                {charts.length > 1 && <span className="tag">{charts.length} charts</span>}
                {!isOpen && <span className="tag">Not open</span>}
                <span className="time">{lengthWords(front.length)}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="rail" aria-hidden="true">
        <i style={{ top: `${entries.length > 1 ? (chosen / (entries.length - 1)) * 88 : 0}%` }} />
      </div>
    </div>
  );
}
