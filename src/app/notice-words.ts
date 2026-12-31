import type { SongNotice } from "../library/song";

const plural = new Intl.ListFormat("en");

/** What the song has besides guitar and bass. */
const OTHER_PARTS: Partial<Record<SongNotice, string>> = {
  drums: "drums",
  keys: "keys",
  vocals: "vocals",
  "six-frets": "guitar with six frets",
  "pro-instruments": "Pro instruments",
  "other-tracks": "other tracks",
};

/** What the chart holds, and what changes nothing in this game. */
const WITHOUT_EFFECT: Partial<Record<SongNotice, string>> = {
  animations: "animations",
  "big-endings": "big endings",
  "end-events-setting": "a setting about its end",
  "end-markers": "a mark at its end",
  "face-off-phrases": "phrases for two players",
  lanes: "trill and tremolo lanes",
  lyrics: "lyrics",
  "old-hopo-setting": "an old setting for hammer-ons",
  "other-events": "other events",
  "other-star-power": "a second kind of star power",
};

/** What may be wrong with the song. */
const DOUBTS: Partial<Record<SongNotice, string>> = {
  "damaged-parts": "A part of the chart is damaged and was left out.",
  "guessed-resolution": "The chart does not say how long a beat is, so the game took the usual length.",
  "nearly-together": "Some notes are almost at the same time, but not quite. They may be meant as chords.",
  "never-ends": "Something in the chart begins and never ends.",
  "other-audio": "The song has more audio files, which the game does not play.",
  "several-tracks-for-one-part": "The chart has several tracks for one instrument. The game uses the first.",
  "unusable-offset": "The chart has an offset that makes no sense, so the game does without it.",
  "unusable-setting": "A setting of the song makes no sense, so the game does without it.",
};

const named = (notices: readonly SongNotice[], names: Partial<Record<SongNotice, string>>) => {
  return notices.map((notice) => names[notice]).filter((name) => name !== undefined);
};

/** What the player reads about a chart that can be played, but not with everything it holds (SPEC-008, F-24). */
export function noticeWords(notices: readonly SongNotice[]): string[] {
  const parts = named(notices, OTHER_PARTS);
  const unused = named(notices, WITHOUT_EFFECT);
  return [
    ...named(notices, DOUBTS),
    ...(parts.length ? [`It also has parts that cannot be played here: ${plural.format(parts)}.`] : []),
    ...(unused.length ? [`The chart holds things that have no effect yet: ${plural.format(unused)}.`] : []),
  ];
}
