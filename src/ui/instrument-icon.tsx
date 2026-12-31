// Round icons with a close view of a headstock (SPEC-008, F-25). All of them are our own drawings.
import type { Part } from "../library/song";
import { INSTRUMENT_NAMES } from "./song-words";

/** The guitar has three tuners on each side. */
const GUITAR_TUNERS = [-15, -4, 7].flatMap((y) => {
  return [
    { side: -1, y },
    { side: 1, y },
  ];
});
/** The bass has four large ones in a row. */
const BASS_TUNERS = [-18, -8, 2, 12];

const Guitar = () => {
  return (
    <>
      {GUITAR_TUNERS.map(({ side, y }) => {
        return (
          <g key={`${side} ${y}`}>
            <path className="metal" d={`M0 ${y}H${side * 15}`} />
            <ellipse className="peg" cx={side * 17} cy={y} rx="3.6" ry="3.4" />
          </g>
        );
      })}
      <path className="wood" d="M-4.5 29V20L-9.5 13L-11 -21Q-5 -18 0 -25Q5 -18 11 -21L9.5 13L4.5 20V29Z" />
      <path className="strings" d="M-3 29V20L-6 7M-1.2 29V20L-6 -15M1.2 29V20L6 -15M3 29V20L6 7" />
      {GUITAR_TUNERS.map(({ side, y }) => {
        return <circle key={`${side} ${y}`} className="post" cx={side * 6} cy={y} r="2" />;
      })}
      <path className="nut" d="M-5.5 20H5.5" />
    </>
  );
};
const Bass = () => {
  return (
    <>
      {BASS_TUNERS.map((y) => {
        return (
          <g key={y}>
            <path className="metal thick" d={`M0 ${y}H-16`} />
            <ellipse className="peg" cx="-19" cy={y} rx="4.6" ry="3.8" />
          </g>
        );
      })}
      <path className="wood" d="M-5 29V22L-10 16L-9 -20Q-6 -27 3 -27Q15 -26 14 -17Q12 -10 7 -8Q8 8 5 22V29Z" />
      <path className="strings thick" d="M-2.8 29V22L-4 12M-1 29V22L-4 2M1 29V22L-3 -8M2.8 29V22L-3 -18" />
      {BASS_TUNERS.map((y) => {
        return <circle key={y} className="post" cx="-3.5" cy={y} r="2.8" />;
      })}
      <path className="nut" d="M-6 22H6" />
    </>
  );
};

/** Sets the other guitars apart from the lead guitar. */
const MARKS: Readonly<Partial<Record<Part["instrument"], string>>> = { rhythm: "R", coop: "C" };

export function InstrumentIcon({ instrument }: Pick<Part, "instrument">) {
  const mark = MARKS[instrument];
  return (
    <svg className="instrument-icon" viewBox="-32 -32 64 64" role="img" aria-label={INSTRUMENT_NAMES[instrument]}>
      <circle className="plate" r="30" />
      <g transform="rotate(28)">{instrument === "bass" ? <Bass /> : <Guitar />}</g>
      <circle className="rim" r="30" />
      {mark && (
        <g className="mark">
          <circle cx="20" cy="20" r="11" />
          <text x="20" y="25">
            {mark}
          </text>
        </g>
      )}
    </svg>
  );
}
