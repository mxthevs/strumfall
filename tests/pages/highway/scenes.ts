// What the catalog shows: every kind of note standing still, or a made-up song that mixes them.
import type { Fret, Note, NoteType } from "../../../src/chart/chart";
import { type HighwayMoment, toHighwaySong } from "../../../src/rendering/highway/highway-state";

export type Content = "song" | "notes" | "stars" | "open";

const TYPES: readonly NoteType[] = ["strum", "hopo", "tap"];
const SONG_SECONDS = 600;
const ALL_FRETS: readonly Fret[] = [1, 2, 3, 4, 5];

const note = (seconds: number, frets: readonly Fret[], type: NoteType, length = 0): Note => {
  return {
    tick: 0,
    seconds,
    type,
    frets: frets.map((fret) => ({ fret, end: { tick: 0, seconds: seconds + length } })),
  };
};
const empty = { verdicts: [], shownAt: [], held: [], continued: null };

/** Rows of one kind each, which never come closer. The farthest one was missed. */
function standing(content: Exclude<Content, "song">, seconds: number): HighwayMoment {
  const isOpen = content === "open";
  const kinds = isOpen ? [...TYPES, ...TYPES] : TYPES;
  const rows = kinds.map((type, i) => note(seconds + 0.09 + i * 0.13, isOpen ? [0] : ALL_FRETS, type));
  const missed = note(seconds + 0.09 + kinds.length * 0.13, isOpen ? [0] : ALL_FRETS, "strum");
  return {
    ...empty,
    seconds,
    verdicts: ["missed"],
    song: toHighwaySong({
      notes: [missed, ...rows],
      beats: [],
      stars: [content === "stars", ...rows.map((_, i) => content === "stars" || (isOpen && i >= TYPES.length))],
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

/** Every note is hit exactly when it arrives. */
function playing(seconds: number): HighwayMoment {
  const now = seconds % SONG_SECONDS;
  const next = song.notes.findIndex((each) => each.seconds > now);
  const verdicts = song.notes.slice(0, Math.max(0, next)).map(() => "hit" as const);
  const current = song.notes[next - 1];
  const held = ALL_FRETS.map((lane) => {
    return (
      current?.frets.some(({ fret, end }) => fret === lane && now < Math.max(end.seconds, current.seconds + 0.06)) ??
      false
    );
  });
  return { ...empty, song, seconds: now, verdicts, shownAt, held };
}

export const sceneAt = (content: Content, seconds: number) => {
  return content === "song" ? playing(seconds) : standing(content, seconds);
};
