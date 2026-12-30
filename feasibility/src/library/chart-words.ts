// What this application says for each code of the readers. The game has its own words
import type { FormatCode, NoticeCode } from "../../../src/formats/format-codes";

export const failureWords: Readonly<Record<FormatCode, string>> = {
  "not-a-chart-file": "This is not a .chart file.",
  "not-a-midi-file": "This is not a MIDI file.",
  "not-an-sng-file": "This is not an .sng file.",
  "unknown-sng-version": "This .sng file has a version that the game does not know.",
  "cut-off": "The chart file is cut off.",
  damaged: "The chart file is damaged.",
  "no-usable-resolution": "The chart's number of ticks in a beat cannot be read.",
  "counts-video-frames": "This MIDI file counts time in video frames instead of beats, which the game cannot play.",
  "independent-patterns": "This MIDI file holds separate patterns instead of one song, which the game cannot play.",
  "no-guitar-or-bass": "This chart has no guitar or bass notes that the game can play.",
};

export const noticeWords: Readonly<Record<NoticeCode, string>> = {
  animations: "animations and other markers",
  "big-endings": "big endings",
  "damaged-parts": "damaged lines or events",
  drums: "drums",
  "end-events-setting": "whether songs end at the marker (end_events)",
  "end-markers": "end markers",
  "face-off-phrases": "battle and face-off phrases",
  "guessed-resolution": "no resolution, so 192 was used",
  keys: "keys",
  lanes: "lanes",
  lyrics: "lyrics",
  "nearly-together": "notes that nearly meet",
  "never-ends": "notes or phrases that never end",
  "old-hopo-setting": "an old setting for hammer-ons (HoPo)",
  "other-events": "other events",
  "other-star-power": "star power markers that others replace",
  "other-tracks": "other tracks",
  "pro-instruments": "pro guitar and pro keys",
  "several-tracks-for-one-part": "several tracks for one part",
  "six-frets": "six-fret guitar",
  "unusable-offset": "an unusable Offset",
  "unusable-setting": "an unusable value in song.ini",
  vocals: "vocals",
};
