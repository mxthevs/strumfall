import { useRef, useState } from "preact/hooks";

const HANDLE = 0.12; // Of the height of the rail

export type ScrollRailProps = {
  /** From 0 to 1. */
  position: number;
  /** Where the list is, such as "A". Shown while the handle is dragged. */
  label: string | null;
  onMove: (position: number) => void;
};

/** The scroll bar of a list that moves by itself. Only for the mouse: the keyboard moves the list. */
export function ScrollRail({ position, label, onMove }: ScrollRailProps) {
  const rail = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const follow = ({ clientY }: PointerEvent) => {
    const { top = 0, height = 1 } = rail.current?.getBoundingClientRect() ?? {};
    const place = ((clientY - top) / height - HANDLE / 2) / (1 - HANDLE);
    onMove(Math.max(0, Math.min(place, 1)));
  };
  return (
    <div
      ref={rail}
      className={`rail${isDragging ? " dragging" : ""}`}
      aria-hidden="true"
      onMouseDown={(event) => event.preventDefault()} // Otherwise, the browser would select text and move the focus
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setIsDragging(true);
        follow(event);
      }}
      onPointerMove={(event) => isDragging && follow(event)}
      onLostPointerCapture={() => setIsDragging(false)}
    >
      <i style={{ top: `${position * (1 - HANDLE) * 100}%`, height: `${HANDLE * 100}%` }}>
        {isDragging && label && <span className="rail-label">{label}</span>}
      </i>
    </div>
  );
}
