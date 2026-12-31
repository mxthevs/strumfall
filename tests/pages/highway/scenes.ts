// What the page shows: every kind of note standing still, or a made-up song that mixes them.
import type { Fret, Note, NoteType } from "../../../src/chart/chart";
import { FRETS } from "../../../src/chart/chart";
import { type HighwayMoment, type HighwaySong, toHighwaySong } from "../../../src/rendering/highway/highway-state";

export type Content = "song" | "notes" | "stars" | "open";

const TYPES: readonly NoteType[] = ["strum", "hopo", "tap"];
const SONG_SECONDS = 600;

const note = (seconds: number, frets: readonly Fret[], type: NoteType, length = 0): Note => {
  return {
    tick: 0,
    seconds,
    type,
    frets: frets.map((fret) => ({ fret, end: { tick: 0, seconds: seconds + length } })),
  };
};
const empty = { verdicts: [], shownAt: [], held: [], drops: new Map(), continued: null };

/** Rows of one kind each, which never come closer. The farther half was missed. */
function standing(content: Exclude<Content, "song">, seconds: number): HighwayMoment {
  const isOpen = content === "open";
  const kinds = isOpen ? [...TYPES, ...TYPES] : TYPES;
  const row = (type: NoteType, place: number) => {
    return note(seconds + 0.09 + place * 0.13, isOpen ? [0] : FRETS, type);
  };
  const isStar = (_: NoteType, i: number) => content === "stars" || (isOpen && i >= TYPES.length);
  return {
    ...empty,
    seconds,
    verdicts: kinds.map(() => "missed"),
    song: toHighwaySong({
      notes: [...kinds.map((type, i) => row(type, kinds.length + i)), ...kinds.map(row)],
      beats: [],
      stars: [...kinds.map(isStar), ...kinds.map(isStar)],
    }),
  };
}

/** Eight notes in a second. Each bar has a kind of its own, then they mix, as in a solo. */
function makeSong() {
  const notes: Note[] = [];
  const stars: boolean[] = [];
  for (let i = 0; i < SONG_SECONDS * 8; i++) {
    const bar = Math.floor(i / 16);
    const place = i % 16;
    const isMixed = bar % 4 === 3;
    const type = place === 0 ? "strum" : (TYPES[(isMixed ? i : bar) % 3] ?? "strum");
    const low = ([0, 1, 2, 3, 2, 1][i % 6] ?? 0) + 1;
    const isSustain = place === 12;
    if (place > 12) continue; // Below the sustain
    const isOpen = place === 6;
    const isChord = place % 4 === 0;
    const frets = isOpen ? [0] : isChord ? [low, low + 1] : [low];
    notes.push(note(1.5 + i / 8, frets as Fret[], type, isSustain ? 0.4 : 0));
    stars.push(bar % 6 >= 4);
  }
  const beats = Array.from({ length: SONG_SECONDS * 2 }, (_, i) => ({ seconds: 1.5 + i / 2, isBar: i % 4 === 0 }));
  return toHighwaySong({ notes, stars, beats });
}
const song = makeSong();
const shownAt = song.notes.map(({ seconds }) => seconds);

const isMissed = (_: Note, i: number) => i % 23 === 22;
/** All other notes are hit exactly when they arrive. */
function playing(seconds: number): HighwayMoment {
  const now = seconds % SONG_SECONDS;
  const next = song.notes.findIndex((each) => each.seconds > now);
  const verdicts = song.notes.slice(0, Math.max(0, next)).map((each, i) => (isMissed(each, i) ? "missed" : "hit"));
  const current = song.notes[next - 1];
  const held = FRETS.map((lane) => {
    return (
      current?.frets.some(({ fret, end }) => fret === lane && now < Math.max(end.seconds, current.seconds + 0.06)) ??
      false
    );
  });
  return { ...empty, song, seconds: now, verdicts, shownAt, held };
}

type Choices = Pick<HighwaySong, "isCalm" | "isMirrored">;
/** What is shown at a time, with these choices. */
export const createScenes = (choices: Choices) => {
  return (content: Content, seconds: number) => {
    const moment = content === "song" ? playing(seconds) : standing(content, seconds);
    return { ...moment, song: { ...moment.song, ...choices } };
  };
};
