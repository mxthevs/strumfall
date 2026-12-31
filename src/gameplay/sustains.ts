// Which sustains are still played, and which were let go (SPEC-009, F-11). Times are those of the judge.
import type { Fret, FrettedLength, Note } from "../chart/chart";
import { bitsOf, fretsFit } from "./frets";
import { ROUNDING, SUSTAIN_WAIT, WINDOW } from "./timing";

/** From here on, this fret of the note is not played any more, although its sustain goes on. */
export type Drop = { note: number; fret: Fret; seconds: number };

/** One or several frets that are held and let go together. */
type Sustain = {
  note: number;
  frets: readonly FrettedLength[];
  /** How it was hit, if other frets can end it. Null if it needs only its own. */
  whole: Note | null;
  /** Another note begins before it ends, so other frets must be free for that. */
  isUnderNext: boolean;
  end: number;
  /** Since when its frets are wrong. */
  wrongSince: number | null;
};

function sustainsOf(notes: readonly Note[], index: number): Sustain[] {
  const note = notes[index];
  if (!note) return [];
  const next = notes[index + 1]?.seconds ?? Number.POSITIVE_INFINITY;
  const ends = new Set(note.frets.map(({ end }) => end.seconds));
  const groups = ends.size === 1 ? [note.frets] : note.frets.map((fretted) => [fretted]);
  return groups.flatMap((frets): Sustain[] => {
    const end = frets[0]?.end.seconds ?? note.seconds;
    if (end <= note.seconds) return [];
    const isUnderNext = next < end;
    return [
      { note: index, frets, whole: isUnderNext || ends.size > 1 ? null : note, isUnderNext, end, wrongSince: null },
    ];
  });
}

function isKept({ whole, frets }: Sustain, held: number) {
  if (whole) return fretsFit(whole, held);
  const own = bitsOf(frets);
  return (held & own) === own;
}

export function createSustains(notes: readonly Note[]) {
  let active: Sustain[] = [];
  const drops: Drop[] = [];

  function drop({ note, frets, end }: Sustain, seconds: number) {
    if (seconds >= end - WINDOW - ROUNDING) return; // It counts as held to the end
    for (const { fret } of frets) drops.push({ note, fret, seconds });
  }

  /** Whether it is still played at this time. One that is over by then leaves. */
  function isGoingOn(sustain: Sustain, seconds: number) {
    const { end, wrongSince } = sustain;
    const isLost = wrongSince !== null && wrongSince + SUSTAIN_WAIT + ROUNDING < seconds;
    if (isLost) drop(sustain, wrongSince);
    return !isLost && end > seconds;
  }
  function settle(seconds: number) {
    active = active.filter((sustain) => isGoingOn(sustain, seconds));
  }

  return {
    /** Everything that has happened by itself before this time. */
    settle,

    /** The note was hit. */
    begin(index: number, seconds: number) {
      const frets = new Set(notes[index]?.frets.map(({ fret }) => fret));
      active = active.filter((sustain) => {
        const isReplaced = sustain.frets.some(({ fret }) => frets.has(fret));
        if (isReplaced) drop(sustain, seconds);
        return !isReplaced;
      });
      active.push(...sustainsOf(notes, index));
    },

    /** These frets are down from this time on. */
    hold(held: number, seconds: number) {
      settle(seconds);
      for (const sustain of active) {
        if (isKept(sustain, held)) sustain.wrongSince = null;
        else sustain.wrongSince ??= seconds;
      }
    },

    /** A wrong strum ends all of them. */
    dropAll(seconds: number) {
      settle(seconds);
      for (const sustain of active) drop(sustain, seconds);
      active = [];
    },

    get isPlaying() {
      return active.length > 0;
    },
    /** Frets that stay down for a sustain while other notes are played. */
    get fretsUnderNext() {
      return active.reduce((bits, { frets, isUnderNext }) => bits | (isUnderNext ? bitsOf(frets) : 0), 0);
    },
    /** In the order in which they were found. */
    drops: drops as readonly Drop[],
  };
}
