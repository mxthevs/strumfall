// Round icons with a close view of a headstock (SPEC-008, F-25). All of them are our own drawings.
import { HIGHEST_INTENSITY } from "../library/list-facts";
import type { Part } from "../library/song";
import { INSTRUMENT_NAMES } from "./song-words";

type Tuner = { x: number; y: number };
const onBothSides = (tuners: readonly Tuner[]) => {
  return tuners.flatMap(({ x, y }) => {
    return [
      { x, y },
      { x: -x, y },
    ];
  });
};

type HeadProps = { shape: string; nut: string; tuners: readonly Tuner[]; posts: readonly Tuner[]; isThick?: boolean };

/** Pegs behind the wood, and posts on it. */
const Head = ({ shape, nut, tuners, posts, isThick = false }: HeadProps) => {
  return (
    <>
      {tuners.map(({ x, y }) => {
        return (
          <g key={`${x} ${y}`}>
            <path className={isThick ? "metal thick" : "metal"} d={`M0 ${y}H${x}`} />
            <ellipse className="peg" cx={x} cy={y} rx={isThick ? 3.8 : 3.4} ry={isThick ? 3.4 : 3.1} />
          </g>
        );
      })}
      <path className="wood" d={shape} />
      {posts.map(({ x, y }) => {
        return <circle key={`${x} ${y}`} className="post" cx={x} cy={y} r={isThick ? 2.4 : 1.9} />;
      })}
      <path className="nut" d={nut} />
    </>
  );
};

/** Like an arrow, with three tuners along each edge. */
const LEAD: HeadProps = {
  shape: "M-4.2 25V17L-13 10Q-14.4 8.6 -13.4 6.4L-2.4 -21.6Q0 -25 2.4 -21.6L13.4 6.4Q14.4 8.6 13 10L4.2 17V25Z",
  nut: "M-5.2 17.6H5.2",
  tuners: onBothSides([7, -2.5, -12].map((y) => ({ x: 17.4 - (7 - y) * 0.39, y }))),
  posts: onBothSides([7, -2.5, -12].map((y) => ({ x: 8.4 - (7 - y) * 0.29, y }))),
};
/** Wide, with an open book at its end, and three tuners on each side. */
const OTHER_GUITAR: HeadProps = {
  shape: "M-4.5 25V18L-9 11.5L-10.4 -19Q-5 -16.5 0 -22.5Q5 -16.5 10.4 -19L9 11.5L4.5 18V25Z",
  nut: "M-5.5 18H5.5",
  tuners: onBothSides([-13.5, -3.5, 6.5].map((y) => ({ x: 16, y }))),
  posts: onBothSides([-13.5, -3.5, 6.5].map((y) => ({ x: 5.6, y }))),
};
/** Four large tuners in a row, and a slim, rounded end. */
const BASS: HeadProps = {
  shape:
    "M-4.6 25V19Q-4.8 15.5 -8.4 13.5L-6.6 -17.5Q-5.6 -22.6 -0.4 -22.6Q6.6 -22.4 7 -17.2Q7 -13.4 3.6 -11.4Q2 -10 2.6 -6.5Q5 6 4.6 19V25Z",
  nut: "M-5.6 19H5.6",
  tuners: [-15, -6.4, 2.2, 10.8].map((y) => ({ x: -14.6 - (y + 15) * 0.06, y })),
  posts: [-15, -6.4, 2.2, 10.8].map((y) => ({ x: -2.4 - (y + 15) * 0.05, y })),
  isThick: true,
};
const HEADS: Readonly<Record<Part["instrument"], HeadProps>> = {
  lead: LEAD,
  rhythm: OTHER_GUITAR,
  coop: OTHER_GUITAR,
  bass: BASS,
};

/** Sets the other guitars apart from each other. */
const MARKS: Readonly<Partial<Record<Part["instrument"], string>>> = { rhythm: "R", coop: "C" };

export function InstrumentIcon({ instrument }: Pick<Part, "instrument">) {
  const mark = MARKS[instrument];
  return (
    <svg className="instrument-icon" viewBox="-32 -32 64 64" role="img" aria-label={INSTRUMENT_NAMES[instrument]}>
      <circle className="plate" r="27" />
      <g transform="rotate(28)">
        <Head {...HEADS[instrument]} />
      </g>
      {mark && (
        <g className="mark">
          <circle cx="19" cy="19" r="10" />
          <text x="19" y="24">
            {mark}
          </text>
        </g>
      )}
    </svg>
  );
}

const SEGMENTS = [1, 2, 3, 4, 5];
const RADIUS = 29.5;
const HALF_GAP = 5; // Degrees

const pointAt = (degrees: number) => {
  const angle = (degrees * Math.PI) / 180;
  return `${(RADIUS * Math.sin(angle)).toFixed(2)} ${(-RADIUS * Math.cos(angle)).toFixed(2)}`;
};
/** Clockwise from the top. */
const segmentPath = (segment: number) => {
  const width = 360 / SEGMENTS.length;
  const start = (segment - 1) * width;
  return `M${pointAt(start + HALF_GAP)}A${RADIUS} ${RADIUS} 0 0 1 ${pointAt(start + width - HALF_GAP)}`;
};

/** Around the icon, one more part is bright for each level. At the highest level, all of them are red (SPEC-008, F-9). */
export function IntensityRing({ level }: { level: number }) {
  return (
    <svg
      className={`intensity${level === HIGHEST_INTENSITY ? " highest" : ""}`}
      viewBox="-32 -32 64 64"
      role="img"
      aria-label={`Intensity ${level} of ${HIGHEST_INTENSITY}`}
    >
      {SEGMENTS.map((segment) => {
        return <path key={segment} className={segment <= level ? "on" : ""} d={segmentPath(segment)} />;
      })}
    </svg>
  );
}
