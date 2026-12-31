import { useEffect, useRef, useState } from "preact/hooks";

const WAIT_MS = 500; // Before a long title begins to move
const REST_MS = 1200; // At each end
const SPEED = 0.11; // Pixels in a millisecond, for a screen that is 1280 pixels wide
const HIDDEN = 2; // Pixels. Less than this is rounding

type SlidingTitleProps = { text: string; isChosen: boolean; isStill: boolean };

/** While its song is chosen, a title that is too long for its line slides to its end and back. With reduced motion, it
 * gets two lines instead (SPEC-008, F-10). */
export function SlidingTitle({ text, isChosen, isStill }: SlidingTitleProps) {
  const [isLong, setIsLong] = useState(false);
  const line = useRef<HTMLSpanElement>(null);
  const words = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!isChosen || !line.current || !words.current) return;
    const extra = line.current.scrollWidth - line.current.clientWidth;
    if (extra <= HIDDEN) return;
    if (isStill) {
      setIsLong(true);
      return () => setIsLong(false);
    }
    const isBackwards = getComputedStyle(line.current).direction === "rtl";
    const end = `translateX(${isBackwards ? extra : -extra}px)`;
    const slideMs = extra / ((SPEED * innerWidth) / 1280);
    const duration = 2 * (slideMs + REST_MS);
    const sliding = words.current.animate(
      [
        { transform: "none", offset: 0 },
        { transform: end, offset: slideMs / duration },
        { transform: end, offset: (slideMs + REST_MS) / duration },
        { transform: "none", offset: (2 * slideMs + REST_MS) / duration },
        { transform: "none", offset: 1 },
      ],
      { duration, delay: WAIT_MS, iterations: Number.POSITIVE_INFINITY },
    );
    return () => sliding.cancel();
  }, [isChosen, isStill, text]);
  return (
    <span className={isLong ? "title long" : "title"} ref={line} dir="auto">
      <span ref={words}>{text}</span>
    </span>
  );
}
