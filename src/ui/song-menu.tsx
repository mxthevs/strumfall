// What songs and those of the calibration share: the picture, and the menus over it.
import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { type KeyHint, KeyList } from "./key-hints";
import { useFocusMoves } from "./use-focus-moves";

export type Explanation = { what: string; action: string };

export const MOVE = [
  { keys: "↑ ↓", does: "Move" },
  { keys: "Enter", does: "Choose" },
];
export const LEAVE = { keys: "Esc", does: "Leave" };

export function SongPicture({ canvas }: { canvas: HTMLCanvasElement }) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => place.current?.replaceChildren(canvas), [canvas]);
  return <div ref={place} className="picture" role="img" aria-label="Notes that move down to the frets" />;
}

export const Why = ({ what, action }: Explanation) => {
  return (
    <div role="alert">
      <p>
        <strong>{what}</strong>
      </p>
      <p>{action}</p>
    </div>
  );
};

type SongMenuProps = {
  label: string;
  hints: readonly KeyHint[];
  /** What Escape does. */
  back?: () => void;
  children: ComponentChildren;
};
export function SongMenu({ label, hints, back, children }: SongMenuProps) {
  const menu = useRef<HTMLElement>(null);
  useFocusMoves(menu, back && { back });
  return (
    <section ref={menu} className="song-menu frosted" aria-label={label}>
      {children}
      <KeyList hints={hints} />
    </section>
  );
}
