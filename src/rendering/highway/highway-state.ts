// What of a song is visible at one moment (SPEC-005, F-1 to F-7). Nothing here needs a browser. Distances are in lanes,
// and 0 is the strikeline.
import { type Beat, FRETS, type Fret, type FrettedLength, type Note, type NoteType } from "../../chart/chart";
import { laneX } from "./lanes";

export const SPEED = 13; // Lanes in a second
export const FAR_END = 34;
export const NEAR_END = 5;

const BURST_POWER = 1.15; // Of the flames, right after a hit
const FADE_PER_SECOND = 5.5;
const OPEN_BURST = 0.65; // Of the power, on every fret
const LIFT_SECONDS = 0.13; // An open note lifts all frets for this long
const LANES = 6; // With the one of open notes

/** What stays the same during a song. */
export type HighwaySong = {
  /** In the order of time. */
  notes: readonly Note[];
  /** For each note, whether it belongs to a star power phrase. */
  stars: readonly boolean[];
  /** In the order of time. */
  beats: readonly Beat[];
  /**
   * For each note, the latest end of all notes up to it. It finds the first visible one without looking at the others.
   * While a sustain is in sight, that is the note where it began.
   */
  endsUntil: readonly number[];
  /** For Lefty Flip: green is on the right. */
  isMirrored: boolean;
  /** Nothing moves but what is needed to play (F-16). */
  isCalm: boolean;
};
export type HighwayMoment = {
  song: HighwaySong;
  /** The place of the song that is at the strikeline. */
  seconds: number;
  /** One for each judged note, from the first. */
  verdicts: readonly ("hit" | "missed")[];
  /** When each of them was first shown, on the scale of `seconds`. */
  shownAt: readonly number[];
  /**
   * For each note whose sustain was let go too early, the frets and when it was first shown. Minus infinity if that was
   * before a pause.
   */
  drops: ReadonlyMap<number, readonly { fret: Fret; shownAt: number }[]>;
  /** From green to orange. */
  held: readonly boolean[];
  /** After a pause: its place, and how many notes were judged before it. */
  continued: { seconds: number; judged: number } | null;
};

export type DrawnNote = {
  /** 0 for an open note, which lies over all lanes. */
  lane: Fret;
  type: NoteType;
  isStar: boolean;
  /** Of the middle of its lane. */
  x: number;
  /** Negative while the note is on its way. */
  z: number;
  /** Of its sustain. */
  length: number;
  /** Only the rest of its sustain is left, which begins at the strikeline while it is played. */
  isHit: boolean;
  /** Missed, let go, or judged before a pause. */
  isGray: boolean;
};
export type Flame = { power: number; isOpen: boolean };
export type HighwayState = {
  /** The nearest ones first. */
  notes: DrawnNote[];
  beats: { z: number; isBar: boolean }[];
  /** For each lane, the strength of its flames, and whether an open note lit them. */
  flames: Flame[];
  /** For each lane, whether a sustain is played there and its fret is still down. */
  burning: boolean[];
  /** An open note was just hit. */
  isLifted: boolean;
};

type SongParts = Pick<HighwaySong, "notes" | "stars" | "beats"> & Partial<Pick<HighwaySong, "isMirrored" | "isCalm">>;
export function toHighwaySong({ isMirrored = false, isCalm = false, ...parts }: SongParts): HighwaySong {
  let latest = Number.NEGATIVE_INFINITY;
  const endsUntil = parts.notes.map((note) => {
    for (const { end } of note.frets) latest = Math.max(latest, end.seconds);
    return latest;
  });
  return { ...parts, endsUntil, isMirrored, isCalm };
}

/** The first index from which on `isReached` holds, or `count`. */
function firstIndex(count: number, isReached: (index: number) => boolean) {
  let low = 0;
  let high = count;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (isReached(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}

function light(state: HighwayState, lane: Fret, power: number, isOpen: boolean) {
  const flame = state.flames[lane];
  if (flame && power > flame.power) Object.assign(flame, { power, isOpen });
}
function lightHit(state: HighwayState, { frets }: Note, since: number) {
  if (since < 0) return;
  const power = BURST_POWER - since * FADE_PER_SECOND;
  for (const { fret } of frets) {
    light(state, fret, power, fret === 0);
    if (fret !== 0) continue;
    for (const lane of FRETS) light(state, lane, power * OPEN_BURST, true);
    state.isLifted ||= since < LIFT_SECONDS;
  }
}

/**
 * From the latest hit back, as long as their flames burn. A calibration with large corrections shows a hit when its note
 * has already left the picture, so this does not depend on what is in sight.
 */
function lightHits(state: HighwayState, { song, seconds, verdicts, shownAt }: HighwayMoment) {
  for (let i = verdicts.length - 1; i >= 0; i--) {
    const since = seconds - (shownAt[i] ?? Number.POSITIVE_INFINITY);
    if (since > BURST_POWER / FADE_PER_SECOND) return;
    const note = song.notes[i];
    if (note && verdicts[i] === "hit") lightHit(state, note, since);
  }
}

type Seen = Pick<DrawnNote, "type" | "isStar"> & { start: number; verdict: "hit" | "missed" | undefined };
/** When the sustain was let go, or null. */
type Dropped = { dropped: number | null };

/** A note that was hit before a pause comes into sight again, up to the place of the pause (F-7). */
function addPlayedBefore(
  { notes }: HighwayState,
  { song, seconds, continued }: HighwayMoment,
  { type, isStar, start, dropped }: Seen & Dropped,
  { fret, end }: FrettedLength,
) {
  const isLost = dropped === Number.NEGATIVE_INFINITY;
  const until = isLost ? end.seconds : Math.min(end.seconds, Math.max(start, continued?.seconds ?? start));
  if (until < seconds - NEAR_END / SPEED) return;
  const length = (until - start) * SPEED;
  notes.push({
    lane: fret,
    type,
    isStar,
    x: laneX(fret, song.isMirrored),
    z: (seconds - start) * SPEED,
    length,
    isHit: false,
    isGray: true,
  });
}
/** Of a hit note, only the rest of its sustain is left (F-5, F-6). */
function addRest(
  state: HighwayState,
  { song, seconds, continued, held }: HighwayMoment,
  { type, isStar, start }: Seen,
  { fret, end }: FrettedLength,
) {
  if (end.seconds <= start || end.seconds <= seconds) return;
  const from = Math.max(start, seconds, continued?.seconds ?? seconds);
  const length = (end.seconds - from) * SPEED;
  state.notes.push({
    lane: fret,
    type,
    isStar,
    x: laneX(fret, song.isMirrored),
    z: (seconds - from) * SPEED,
    length,
    isHit: true,
    isGray: false,
  });
  if (from <= seconds && (fret === 0 || held[fret - 1])) state.burning[fret] = true;
}
/** A sustain that was let go passes the strikeline, from where it was at that moment (SPEC-009, F-14). */
function addLost(
  { notes }: HighwayState,
  { song, seconds }: HighwayMoment,
  { type, isStar, start, dropped }: Seen & { dropped: number },
  { fret, end }: FrettedLength,
) {
  const from = Math.max(start, dropped);
  if (dropped === Number.NEGATIVE_INFINITY || end.seconds <= from) return;
  if (end.seconds < seconds - NEAR_END / SPEED) return;
  notes.push({
    lane: fret,
    type,
    isStar,
    x: laneX(fret, song.isMirrored),
    z: (seconds - from) * SPEED,
    length: (end.seconds - from) * SPEED,
    isHit: true,
    isGray: true,
  });
}
function addComing(
  { notes }: HighwayState,
  { song, seconds }: HighwayMoment,
  { type, isStar, start, verdict }: Seen,
  { fret, end }: FrettedLength,
) {
  if (end.seconds < seconds - NEAR_END / SPEED) return;
  const length = (end.seconds - start) * SPEED;
  const isGray = verdict === "missed";
  notes.push({
    lane: fret,
    type,
    isStar,
    x: laneX(fret, song.isMirrored),
    z: (seconds - start) * SPEED,
    length,
    isHit: false,
    isGray,
  });
}

/** The note at this place of the song, or what is left of it. */
function addNote(state: HighwayState, moment: HighwayMoment, i: number) {
  const { song, verdicts, continued, drops } = moment;
  const note = song.notes[i];
  if (!note) return;
  const verdict = verdicts[i];
  const isOver = continued !== null && i < continued.judged;
  if (isOver && verdict !== "hit") return; // Missed before the pause
  const seen = { type: note.type, isStar: song.stars[i] ?? false, start: note.seconds, verdict };
  for (const fretted of note.frets) {
    const dropped = drops.get(i)?.find(({ fret }) => fret === fretted.fret)?.shownAt ?? null;
    if (isOver) addPlayedBefore(state, moment, { ...seen, dropped }, fretted);
    if (dropped !== null) addLost(state, moment, { ...seen, dropped }, fretted);
    else if (verdict === "hit") addRest(state, moment, seen, fretted);
    else addComing(state, moment, seen, fretted);
  }
}

export function highwayState(moment: HighwayMoment): HighwayState {
  const { song, seconds } = moment;
  const { notes, beats, endsUntil } = song;
  const near = seconds - NEAR_END / SPEED;
  const far = seconds + FAR_END / SPEED;
  const state: HighwayState = {
    notes: [],
    beats: [],
    flames: Array.from({ length: LANES }, () => ({ power: 0, isOpen: false })),
    burning: Array.from({ length: LANES }, () => false),
    isLifted: false,
  };
  const isPastFar = (each: { seconds: number } | undefined) => !each || each.seconds > far;
  lightHits(state, moment);
  const firstNote = firstIndex(notes.length, (i) => (endsUntil[i] ?? 0) >= near);
  for (let i = firstNote; !isPastFar(notes[i]); i++) addNote(state, moment, i);
  const firstBeat = firstIndex(beats.length, (i) => (beats[i]?.seconds ?? 0) >= near);
  for (let i = firstBeat; !isPastFar(beats[i]); i++) {
    const beat = beats[i];
    if (beat) state.beats.push({ z: (seconds - beat.seconds) * SPEED, isBar: beat.isBar });
  }
  return state;
}
