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
            <path className={isThick ? "metal thick" : "metal"} d={`M${x / 2} ${y}H${x}`} />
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

/** Like a V, with three tuners along each arm. */
const LEAD_ROWS = [6, -3, -12];
const LEAD: HeadProps = {
  shape:
    "M-4.2 25V17.5L-9.4 11.5L-13.8 -18.2Q-13.8 -20.8 -11.6 -19.8L0 -3.5L11.6 -19.8Q13.8 -20.8 13.8 -18.2L9.4 11.5L4.2 17.5V25Z",
  nut: "M-5.2 17.6H5.2",
  tuners: onBothSides(LEAD_ROWS.map((y) => ({ x: 16.6 - y * 0.15, y }))),
  posts: onBothSides(LEAD_ROWS.map((y) => ({ x: 7.2 - y * 0.2, y }))),
};
/** Wide, with an open book at its end, and three tuners on each side. */
const OTHER_GUITAR: HeadProps = {
  shape: "M-4.5 25V18L-9 11.5L-10.4 -19Q-5 -16.5 0 -22.5Q5 -16.5 10.4 -19L9 11.5L4.5 18V25Z",
  nut: "M-5.5 18H5.5",
  tuners: onBothSides([-13.5, -3.5, 6.5].map((y) => ({ x: 16, y }))),
  posts: onBothSides([-13.5, -3.5, 6.5].map((y) => ({ x: 5.6, y }))),
};
/** Four large tuners in a row along a straight edge. The other edge swings out, in, and into a round end. */
const BASS_ROWS = [-14.5, -5.8, 2.9, 11.6];
const BASS: HeadProps = {
  shape:
    "M-4.8 25V20Q-5.4 17 -9 15.4L-8 -17Q-7 -22.4 -1 -22.6Q7.4 -22.4 8.2 -16.4Q8.4 -12 5.4 -10.4Q4 -9.4 5 -6.6L9.4 6.4Q11 12.4 7.8 15.6Q5.4 17.6 4.8 20V25Z",
  nut: "M-5.8 20H5.8",
  tuners: BASS_ROWS.map((y) => ({ x: -16, y })),
  posts: BASS_ROWS.map((y) => ({ x: -2.8, y })),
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
function IntensityRing({ level }: { level: number }) {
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

type InstrumentIconProps = Pick<Part, "instrument"> & { intensity?: number | undefined };

export function InstrumentIcon({ instrument, intensity }: InstrumentIconProps) {
  const mark = MARKS[instrument];
  return (
    <span className="instrument-icon">
      <svg viewBox="-32 -32 64 64" role="img" aria-label={INSTRUMENT_NAMES[instrument]}>
        <circle className="plate" r="27" />
        <g transform="rotate(28)">
          <Head {...HEADS[instrument]} />
        </g>
      </svg>
      {intensity !== undefined && <IntensityRing level={intensity} />}
      {mark && (
        // Last, so that the ring never covers it
        <svg className="mark" viewBox="-32 -32 64 64" aria-hidden="true">
          <circle cx="19.5" cy="19.5" r="10.5" />
          <text x="19.5" y="24.9">
            {mark}
          </text>
        </svg>
      )}
    </span>
  );
}
