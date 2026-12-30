// One synthetic chart per documented feature and per case of SPEC-006, F-2 to F-5 (AC-1).
// Expected results are written by hand from the documentation in RES-003 and RES-013, never copied from the reader's output.
//
// notes:   "tick type frets", where 1 is green, 0 is open, "2+3" is a chord, and "1:96" is a sustain of 96 ticks
// phrases: "kind start-end" in ticks. The end is excluded
// tempos:  "tick bpm at seconds"
// times:   seconds of every note. Without it, notes must follow the plain 120 BPM, which is two beats in a second
// Without "tracks", the chart must hold the Expert lead part and nothing else.
import type { FormatCode, NoticeCode } from "../../src/formats/format-codes";
import {
  chart,
  exclusive,
  type Files,
  marker,
  midi,
  note,
  noteOff,
  noteOn,
  rawTrack,
  signature,
  tempo,
  track,
  utf8,
  words,
} from "./build-files";

export type Expected = {
  notes?: string;
  phrases?: string;
  tracks?: Record<string, string>;
  phraseTracks?: Record<string, string>;
  tempos?: string;
  times?: string;
  signs?: string;
  sections?: string;
  offset?: number;
  notices?: NoticeCode[];
  failure?: FormatCode;
};
export type Case = [feature: string, files: Files, expected: Expected];

const lead = (body: string, options?: Parameters<typeof chart>[1]) => {
  return {
    "notes.chart": chart({ ExpertSingle: body }, options),
  };
};
const guitar = (...events: ReturnType<typeof note>[]) => {
  return {
    "notes.mid": midi([track("PART GUITAR", ...events)]),
  };
};
const ini = (lines: string) => ({ "song.ini": `[song]\nname = Synthetic\nartist = Test Fixture\n${lines}\n` });
const letters = (text: string) => [...text].map((letter) => letter.charCodeAt(0));
const [G, R, Y, B, O] = [96, 97, 98, 99, 100];
const midiScale = [note(0, G), note(480, R), note(640, Y), note(801, B), note(963, O)]; // Distances 480, 160, 161, 162
const chartScale = "0 = N 0 0\n192 = N 1 0\n256 = N 2 0\n321 = N 3 0\n387 = N 4 0"; // Distances 192, 64, 65, 66

const laneVelocities: [velocity: number, levels: string][] = [
  [20, "expert"],
  [21, "easy medium hard expert"],
  [30, "easy medium hard expert"],
  [31, "medium hard expert"],
  [40, "medium hard expert"],
  [41, "hard expert"],
  [50, "hard expert"],
  [51, "expert"],
];
type Events = ReturnType<typeof note>;
const endingSong = (coda: number, a: Events = [], b: Events = [], keys = [120, 121, 122, 123, 124]) => {
  const ending = keys.map((key) => note(480, key, 960));
  return {
    "notes.mid": midi([
      track("PART GUITAR", ...ending, note(0, G), note(480, R), note(1440, Y), a, b),
      track("EVENTS", words(coda, "[coda]")),
    ]),
  };
};

export const chartCases: Case[] = [
  [
    "five frets and open",
    lead("0 = N 0 0\n192 = N 1 0\n384 = N 2 0\n576 = N 3 0\n768 = N 4 0\n960 = N 7 0"),
    { notes: "0 strum 1; 192 strum 2; 384 strum 3; 576 strum 4; 768 strum 5; 960 strum 0" },
  ],
  [
    "natural hammer-ons, 65 of 192 ticks",
    lead(chartScale),
    { notes: "0 strum 1; 192 strum 2; 256 hopo 3; 321 hopo 4; 387 strum 5" },
  ],
  [
    "hammer-on distance at 480 ticks, 162",
    lead("0 = N 0 0\n162 = N 1 0\n325 = N 2 0", { song: "Resolution = 480" }),
    { notes: "0 strum 1; 162 hopo 2; 325 strum 3" },
  ],
  [
    "same fret and chords are strummed",
    lead("0 = N 0 0\n48 = N 0 0\n96 = N 1 0\n96 = N 2 0\n144 = N 3 0"),
    { notes: "0 strum 1; 48 strum 1; 96 strum 2+3; 144 hopo 4" },
  ],
  ["note after a chord that has it", lead("0 = N 0 0\n0 = N 1 0\n48 = N 1 0"), { notes: "0 strum 1+2; 48 hopo 2" }],
  [
    "force flips strum and hammer-on, chords too",
    lead("0 = N 0 0\n192 = N 1 0\n192 = N 5 0\n240 = N 2 0\n240 = N 5 0\n432 = N 2 0\n432 = N 3 0\n432 = N 5 0"),
    { notes: "0 strum 1; 192 hopo 2; 240 strum 3; 432 hopo 3+4" },
  ],
  [
    "tap wins over force",
    lead("0 = N 0 0\n192 = N 1 0\n192 = N 6 0\n384 = N 2 0\n384 = N 5 0\n384 = N 6 0"),
    { notes: "0 strum 1; 192 tap 2; 384 tap 3" },
  ],
  [
    "open hammer-on and open in a chord",
    lead("0 = N 0 0\n48 = N 7 0\n240 = N 7 0\n240 = N 2 0"),
    { notes: "0 strum 1; 48 hopo 0; 240 strum 0+3" },
  ],
  [
    "short sustains stay, frets differ in length",
    lead("0 = N 0 10\n192 = N 1 96\n192 = N 2 48\n288 = N 3 0"),
    { notes: "0 strum 1:10; 192 strum 2:96+3:48; 288 strum 4" },
  ],
  ["extended sustain", lead("0 = N 0 384\n192 = N 1 96"), { notes: "0 strum 1:384; 192 strum 2:96" }],
  [
    "star power, end excluded",
    lead("0 = S 2 192\n0 = N 0 0\n96 = N 1 0\n192 = N 2 0"),
    { notes: "0 strum 1; 96 strum 2; 192 strum 3", phrases: "star power 0-192" },
  ],
  [
    "solo, end included",
    lead("0 = E solo\n0 = N 0 0\n192 = N 1 0\n192 = E soloend\n384 = N 2 0"),
    { notes: "0 strum 1; 192 strum 2; 384 strum 3", phrases: "solo 0-193" },
  ],
  [
    "face-off and battle phrases",
    lead("0 = S 0 96\n0 = S 1 96\n0 = S 3 96\n0 = S 4 96\n0 = S 5 96\n0 = N 0 0"),
    { notes: "0 strum 1", notices: ["face-off-phrases"] },
  ],
  [
    "all four instruments and difficulties",
    {
      "notes.chart": chart({
        EasySingle: "0 = N 0 0",
        MediumDoubleBass: "0 = N 1 0",
        HardDoubleRhythm: "0 = N 2 0",
        ExpertDoubleGuitar: "0 = N 3 0",
      }),
    },
    {
      tracks: {
        "lead easy": "0 strum 1",
        "bass medium": "0 strum 2",
        "rhythm hard": "0 strum 3",
        "coop expert": "0 strum 4",
      },
    },
  ],
  [
    "other instruments are reported",
    {
      "notes.chart": chart({
        ExpertSingle: "0 = N 0 0",
        ExpertDrums: "0 = N 0 0",
        ExpertKeyboard: "0 = N 0 0",
        ExpertGHLGuitar: "0 = N 0 0",
        ExpertSingleBass: "0 = N 0 0",
        ExpertVocals: "0 = N 0 0",
      }),
    },
    { notes: "0 strum 1", notices: ["drums", "keys", "other-tracks", "six-frets", "vocals"] },
  ],
  [
    "tempo, time signature, and anchor",
    lead("0 = N 0 0", {
      sync: "0 = TS 4\n0 = B 120000\n768 = TS 7 4\n768 = A 2000000\n768 = B 60000\n1104 = TS 3 3\n1104 = B 150325",
    }),
    { notes: "0 strum 1", tempos: "0 120 at 0; 768 60 at 2; 1104 150.325 at 3.75", signs: "0 4/4; 768 7/16; 1104 3/8" },
  ],
  [
    "missing tempo and time signature",
    lead("0 = N 0 0", { sync: "" }),
    { notes: "0 strum 1", tempos: "0 120 at 0", signs: "0 4/4" },
  ],
  [
    "sections in both spellings, end, and lyrics",
    lead("0 = N 0 0", {
      events:
        '0 = E "section Start"\n192 = E "prc_Middle"\n384 = E "[section Third Part]"\n480 = E "lyric la"\n576 = E "end"',
    }),
    { notes: "0 strum 1", sections: "0 Start; 192 Middle; 384 Third Part", notices: ["end-markers", "lyrics"] },
  ],
  [
    "hand positions and unknown events",
    lead("0 = N 0 0\n0 = E wail_on", { events: '0 = H 3 96\n0 = E "something"' }),
    { notes: "0 strum 1", notices: ["animations", "other-events"] },
  ],
  [
    "quotation marks and brackets inside text",
    lead("0 = N 0 0", { events: '0 = E "section The "Big" {Part}"' }),
    { notes: "0 strum 1", sections: '0 The "Big" {Part}' },
  ],
  [
    "Offset in seconds",
    lead("0 = N 0 0", { song: "Resolution = 192\nOffset = 0.56" }),
    { notes: "0 strum 1", offset: 560 },
  ],
  [
    "old HoPo value",
    lead("0 = N 0 0", { song: "Resolution = 192\nHoPo = 2.00" }),
    { notes: "0 strum 1", notices: ["old-hopo-setting"] },
  ],
  [
    "byte order mark and Windows line ends",
    { "notes.chart": `\ufeff${chart({ ExpertSingle: "0 = N 0 0" })}`.replaceAll("\n", "\r\n") },
    { notes: "0 strum 1" },
  ],
  [
    "UTF-16",
    {
      "notes.chart": Uint8Array.from([
        0xff,
        0xfe,
        ...letters(chart({ ExpertSingle: "0 = N 0 0" })).flatMap((letter) => [letter & 255, letter >> 8]),
      ]),
    },
    { notes: "0 strum 1" },
  ],
  [
    "several files, [Y] before [N]",
    {
      "Synthetic [N].chart": chart({ ExpertSingle: "0 = N 0 0" }),
      "Synthetic [Y].chart": chart({ ExpertSingle: "0 = N 1 0" }),
    },
    { notes: "0 strum 2" },
  ],
  [
    "notes.chart before other names",
    {
      "Synthetic [Y].chart": chart({ ExpertSingle: "0 = N 0 0" }),
      "notes.chart": chart({ ExpertSingle: "0 = N 1 0" }),
    },
    { notes: "0 strum 2" },
  ],
  [
    "a solo and its end out of order",
    lead("192 = E soloend\n0 = E solo\n0 = N 0 0"),
    { notes: "0 strum 1", phrases: "solo 0-193" },
  ],
  ["events out of order", lead("192 = N 1 0\n0 = N 0 0"), { notes: "0 strum 1; 192 strum 2" }],
  [
    "no resolution",
    lead("0 = N 0 0", { song: 'Name = "Synthetic"' }),
    { notes: "0 strum 1", notices: ["guessed-resolution"] },
  ],
  ["damaged: no playable notes", { "notes.chart": chart({}) }, { failure: "no-guitar-or-bass" }],
  [
    "times across tempo changes, also between two of them",
    lead("0 = N 0 0\n768 = N 1 0\n864 = N 2 0\n960 = N 3 192", { sync: "0 = B 120000\n768 = B 60000\n960 = B 240000" }),
    {
      notes: "0 strum 1; 768 strum 2; 864 strum 3; 960 strum 4:192",
      tempos: "0 120 at 0; 768 60 at 2; 960 240 at 3",
      times: "0 2 2.5 3",
    },
  ],
  [
    "two tempos at one tick, the last counts",
    lead("192 = N 0 0", { sync: "0 = B 240000\n0 = B 60000" }),
    { notes: "192 strum 1", tempos: "0 60 at 0", times: "1" },
  ],
  [
    "a section that is written twice",
    { "notes.chart": chart({ ExpertSingle: "0 = N 0 0" }) + chart({ ExpertSingle: "192 = N 1 0" }) },
    { notes: "0 strum 1; 192 strum 2" },
  ],
  ["the same note twice, the first length counts", lead("0 = N 0 96\n0 = N 0 0"), { notes: "0 strum 1:96" }],
  ["a solo that never ends", lead("0 = E solo\n0 = N 0 0"), { notes: "0 strum 1", notices: ["never-ends"] }],
  [
    "damaged lines are left out",
    lead("0 = N 0 0\nsomething\n192 = N x 0\n192 = N 1\n99999999999 = N 1 0\n384 = N 2 99999999999", {
      sync: "0 = B 0\n0 = TS 4 40",
    }),
    { notes: "0 strum 1; 192 strum 2", tempos: "0 120 at 0", signs: "0 4/4", notices: ["damaged-parts"] },
  ],
  [
    "an anchor after 71 minutes, and a tempo with more behind it",
    lead("0 = N 0 0", { sync: "0 = A 4300000000\n0 = B 90000 x" }),
    { notes: "0 strum 1", tempos: "0 90 at 0" },
  ],
  [
    "damaged: cut off inside a section",
    { "notes.chart": chart({ ExpertSingle: "0 = N 0 0" }).slice(0, -3) },
    { failure: "cut-off" },
  ],
  [
    "damaged: cut off after the name of a section",
    { "notes.chart": `${chart({ ExpertSingle: "0 = N 0 0" })}[HardSingle]\n` },
    { failure: "cut-off" },
  ],
  ["damaged: empty", { "notes.chart": "" }, { failure: "not-a-chart-file" }],
  [
    "Offset that is not a number",
    lead("0 = N 0 0", { song: "Resolution = 192\nOffset = 0,56" }),
    { notes: "0 strum 1", notices: ["unusable-offset"] },
  ],
  [
    "damaged: resolution that is not a number",
    lead("0 = N 0 0", { song: 'Resolution = "480"' }),
    { failure: "no-usable-resolution" },
  ],
  ["damaged: resolution of zero", lead("0 = N 0 0", { song: "Resolution = 0" }), { failure: "no-usable-resolution" }],
];

export const midiCases: Case[] = [
  [
    "five frets",
    guitar(note(0, G), note(480, R), note(960, Y), note(1440, B), note(1920, O)),
    { notes: "0 strum 1; 480 strum 2; 960 strum 3; 1440 strum 4; 1920 strum 5" },
  ],
  [
    "natural hammer-ons, a third of a beat plus one",
    guitar(...midiScale),
    { notes: "0 strum 1; 480 strum 2; 640 hopo 3; 801 hopo 4; 963 strum 5" },
  ],
  [
    "note after a chord that has it",
    guitar(note(0, G), note(0, R), note(120, R), note(240, Y)),
    { notes: "0 strum 1+2; 120 strum 2; 240 hopo 3" },
  ],
  [
    "force hammer-on and strum",
    guitar(
      note(0, G),
      note(480, R),
      note(480, 101, 10),
      note(600, Y),
      note(600, 102, 10),
      note(1080, G),
      note(1080, R),
      note(1080, 101, 10),
    ),
    { notes: "0 strum 1; 480 hopo 2; 600 strum 3; 1080 hopo 1+2" },
  ],
  [
    "tap by note 104, end excluded",
    guitar(note(0, 104, 480), note(0, G), note(240, R), note(480, Y)),
    { notes: "0 tap 1; 240 tap 2; 480 strum 3" },
  ],
  [
    "tap by SysEx, end included",
    guitar(marker(0, 3, 4, true), note(0, G), note(240, R), note(480, Y), marker(480, 3, 4, false), note(960, B)),
    { notes: "0 tap 1; 240 tap 2; 480 tap 3; 960 strum 4" },
  ],
  [
    "tap by SysEx for all difficulties",
    guitar(marker(0, 255, 4, true), note(0, G), note(0, 84), marker(240, 255, 4, false)),
    { tracks: { "lead expert": "0 tap 1", "lead hard": "0 tap 1" } },
  ],
  [
    "open by SysEx, end excluded",
    guitar(marker(0, 3, 1, true), note(0, G), marker(480, 3, 1, false), note(480, G)),
    { notes: "0 strum 0; 480 strum 1" },
  ],
  [
    "open by note 95 with ENHANCED_OPENS",
    guitar(words(0, "[ENHANCED_OPENS]"), note(0, 95), note(480, 95), note(480, Y)),
    { notes: "0 strum 0; 480 strum 0+3" },
  ],
  ["note 95 without ENHANCED_OPENS", guitar(note(0, 95), note(0, G)), { notes: "0 strum 1", notices: ["animations"] }],
  [
    "sustain cutoff at a third of a beat",
    guitar(note(0, G, 159), note(480, R, 160), note(960, Y, 480), note(960, B, 240)),
    { notes: "0 strum 1; 480 strum 2:160; 960 strum 3:480+4:240" },
  ],
  [
    "star power 116 and solo 103",
    guitar(note(0, 116, 480), note(480, 103, 480), note(0, G), note(480, R), note(960, Y)),
    { notes: "0 strum 1; 480 strum 2; 960 strum 3", phrases: "star power 0-480; solo 480-960" },
  ],
  [
    "103 without 116 is star power",
    guitar(note(0, 103, 480), note(0, G), note(480, R)),
    { notes: "0 strum 1; 480 strum 2", phrases: "star power 0-480" },
  ],
  [
    "star power for each difficulty",
    guitar(note(0, 103, 480), note(480, 91, 480), note(0, G), note(480, R), note(0, 84), note(480, 85)),
    {
      tracks: { "lead expert": "0 strum 1; 480 strum 2", "lead hard": "0 strum 1; 480 strum 2" },
      phraseTracks: { "lead expert": "star power 0-480", "lead hard": "star power 480-960" },
    },
  ],
  [
    "116 wins over the marker of a difficulty",
    guitar(note(0, 116, 480), note(480, 91, 480), note(0, 84), note(480, 85)),
    {
      tracks: { "lead hard": "0 strum 1; 480 strum 2" },
      phraseTracks: { "lead hard": "star power 0-480" },
      notices: ["other-star-power"],
    },
  ],
  [
    "trill and tremolo lanes, Expert only",
    guitar(note(0, 127, 480), note(480, 126, 480), note(0, G), note(480, R), note(0, 84), note(480, 85)),
    {
      tracks: { "lead expert": "0 strum 1; 480 strum 2", "lead hard": "0 strum 1; 480 strum 2" },
      phraseTracks: { "lead expert": "trill lane 0-480; tremolo lane 480-960" },
      notices: ["lanes"],
    },
  ],
  ...laneVelocities.map(([velocity, levels]): Case => {
    const greens = { easy: 60, medium: 72, hard: 84, expert: 96 };
    return [
      `a lane with velocity ${velocity}`,
      guitar(note(0, 127, 480, velocity), ...Object.values(greens).map((key) => note(0, key))),
      {
        tracks: Object.fromEntries(Object.keys(greens).map((level) => [`lead ${level}`, "0 strum 1"])),
        phraseTracks: Object.fromEntries(levels.split(" ").map((level) => [`lead ${level}`, "trill lane 0-480"])),
        notices: ["lanes"],
      },
    ];
  }),
  [
    "big ending with coda, for every difficulty",
    endingSong(480, note(0, 84), note(1440, 84)),
    {
      tracks: { "lead expert": "0 strum 1; 480 strum 2; 1440 strum 3", "lead hard": "0 strum 1; 1440 strum 1" },
      phraseTracks: { "lead expert": "big ending 480-1440", "lead hard": "big ending 480-1440" },
      notices: ["big-endings"],
    },
  ],
  [
    "big ending before the coda",
    endingSong(481),
    { notes: "0 strum 1; 480 strum 2; 1440 strum 3", notices: ["big-endings"] },
  ],
  [
    "big ending with four of its five notes",
    endingSong(480, [], [], [120, 121, 122, 124]),
    { notes: "0 strum 1; 480 strum 2; 1440 strum 3", notices: ["big-endings"] },
  ],
  [
    "FoFiX's own names for lead guitar",
    { "notes.mid": midi([track("Click", note(0, G)), track("PART BASS", note(0, R))]) },
    { tracks: { "bass expert": "0 strum 2", "lead expert": "0 strum 1" } },
  ],
  ["another one of them", { "notes.mid": midi([track("Midi Out", note(0, G))]) }, { notes: "0 strum 1" }],
  ["the lead part of FoFiX", { "notes.mid": midi([track("PART LEAD", note(0, G))]) }, { notes: "0 strum 1" }],
  [
    "a lead part of FoFiX before the usual one",
    { "notes.mid": midi([track("PART LEAD", note(0, R)), track("PART GUITAR", note(0, G))]) },
    { notes: "0 strum 1", notices: ["several-tracks-for-one-part"] },
  ],
  [
    "a marker for another instrument, and an unknown exclusive event",
    { "notes.mid": midi([track("PART GUITAR", note(0, G), marker(0, 3, 9, true)), track("PART BASS", note(0, G))]) },
    { tracks: { "lead expert": "0 strum 1", "bass expert": "0 strum 1" }, notices: ["other-events"] },
  ],
  [
    "an exclusive event of another maker",
    guitar(note(0, G), exclusive(0, 0x41, 1, 2)),
    { notes: "0 strum 1", notices: ["other-events"] },
  ],
  [
    "a tempo outside the first track",
    guitar(note(0, G), tempo(480, 60), note(960, R)),
    { notes: "0 strum 1; 960 strum 2", tempos: "0 120 at 0", notices: ["other-events"] },
  ],
  [
    "practice sounds on the track of events",
    { "notes.mid": midi([track("PART GUITAR", note(0, G)), track("EVENTS", note(0, 24))]) },
    { notes: "0 strum 1", notices: ["animations"] },
  ],
  [
    "a track that holds only text",
    {
      "notes.mid": midi([
        track("PART GUITAR", note(0, G)),
        track("VENUE", words(0, "[lighting (flare)]")),
        track("Empty"),
      ]),
    },
    { notes: "0 strum 1", notices: ["other-tracks"] },
  ],
  [
    "damaged: format 2, whose tracks follow each other",
    { "notes.mid": midi([track("PART GUITAR", note(0, G))], { format: 2 }) },
    { failure: "independent-patterns" },
  ],
  [
    "big ending without coda",
    guitar(...[120, 121, 122, 123, 124].map((key) => note(480, key, 960)), note(0, G)),
    { notes: "0 strum 1", notices: ["big-endings"] },
  ],
  [
    "face-off phrases, general and per difficulty",
    guitar(note(0, 105, 480), note(0, 106, 480), note(0, 93, 480), note(0, 94, 480), note(0, G)),
    { notes: "0 strum 1", notices: ["face-off-phrases"] },
  ],
  [
    "big note and animation notes",
    guitar(note(0, 110, 10), note(0, 45, 10), note(0, 108, 10), note(0, G)),
    { notes: "0 strum 1", notices: ["animations"] },
  ],
  [
    "Guitar Hero 1 track",
    { "notes.mid": midi([track("T1 GEMS", note(0, G), note(480, R))]) },
    { notes: "0 strum 1; 480 strum 2" },
  ],
  [
    "co-op, bass, and rhythm tracks",
    {
      "notes.mid": midi([
        track("PART GUITAR COOP", note(0, G)),
        track("PART BASS", note(0, R)),
        track("PART RHYTHM", note(0, Y)),
      ]),
    },
    { tracks: { "coop expert": "0 strum 1", "bass expert": "0 strum 2", "rhythm expert": "0 strum 3" } },
  ],
  [
    "other instruments are reported",
    {
      "notes.mid": midi([
        track("PART GUITAR", note(0, G)),
        track("PART DRUMS", note(0, 96)),
        track("PART VOCALS", note(0, 60)),
        track("PART KEYS", note(0, 96)),
        track("PART REAL_GUITAR", note(0, 96)),
      ]),
    },
    { notes: "0 strum 1", notices: ["drums", "keys", "pro-instruments", "vocals"] },
  ],
  [
    "notes almost together stay apart",
    guitar(note(0, G), note(0, R), note(5, Y)),
    { notes: "0 strum 1+2; 5 hopo 3", notices: ["nearly-together"] },
  ],
  [
    "tempo and time signature",
    {
      "notes.mid": midi([track("PART GUITAR", note(0, G))], {
        sync: [...tempo(0, 120), ...signature(0, 4, 2), ...tempo(1920, 60), ...signature(1920, 7, 4)],
      }),
    },
    { notes: "0 strum 1", tempos: "0 120 at 0; 1920 60 at 2", signs: "0 4/4; 1920 7/16" },
  ],
  [
    "missing tempo and time signature",
    { "notes.mid": midi([track("PART GUITAR", note(0, G))], { sync: [] }) },
    { notes: "0 strum 1", tempos: "0 120 at 0", signs: "0 4/4" },
  ],
  [
    "sections, end, and coda",
    {
      "notes.mid": midi([
        track("PART GUITAR", note(0, G)),
        track("EVENTS", words(0, "[section Start]"), words(480, "[prc_middle]"), words(960, "[end]")),
      ]),
    },
    { notes: "0 strum 1", sections: "0 Start; 480 middle", notices: ["end-markers"] },
  ],
  [
    "resolution other than 480",
    { "notes.mid": midi([track("PART GUITAR", note(0, G, 32), note(33, R, 31), note(67, Y))], { resolution: 96 }) },
    { notes: "0 strum 1:32; 33 hopo 2; 67 strum 3" },
  ],
  [
    "running status, also after a text event",
    {
      "notes.mid": midi([
        rawTrack([
          0,
          0xff,
          3,
          11,
          ...letters("PART GUITAR"),
          0,
          0x90,
          96,
          100,
          60,
          96,
          0,
          0,
          0xff,
          1,
          1,
          65,
          0x83,
          0x24,
          97,
          100,
          60,
          97,
          0,
          0,
          0xff,
          0x2f,
          0,
        ]),
      ]),
    },
    { notes: "0 strum 1; 480 strum 2", notices: ["other-events"] },
  ],
  [
    "format 0, everything in one track",
    { "notes.mid": midi([track("PART GUITAR", tempo(0, 90), signature(0, 3, 2), note(0, G))], { format: 0 }) },
    { notes: "0 strum 1", tempos: "0 90 at 0", signs: "0 3/4" },
  ],
  [
    "note started again before it ends",
    guitar([noteOn(0, G), noteOn(240, G), noteOff(480, G), noteOff(720, G)]),
    { notes: "0 strum 1:480; 240 strum 1:480" },
  ],
  [
    "damaged: time code resolution",
    { "notes.mid": midi([track("PART GUITAR", note(0, G))], { resolution: 0xe728 }) },
    { failure: "counts-video-frames" },
  ],
  [
    "damaged: cut off",
    { "notes.mid": midi([track("PART GUITAR", note(0, G), note(480, R))]).slice(0, -12) },
    { failure: "cut-off" },
  ],
  ["damaged: not a MIDI file", { "notes.mid": "Synthetic text that is not MIDI" }, { failure: "not-a-midi-file" }],
  [
    "times across tempo changes",
    {
      "notes.mid": midi([track("PART GUITAR", note(0, G), note(1920, R), note(2160, Y))], {
        sync: [...tempo(0, 120), ...tempo(1920, 60)],
      }),
    },
    { notes: "0 strum 1; 1920 strum 2; 2160 strum 3", tempos: "0 120 at 0; 1920 60 at 2", times: "0 2 2.5" },
  ],
  ["a note that never ends", guitar(note(0, G), [noteOn(480, R)]), { notes: "0 strum 1", notices: ["never-ends"] }],
  [
    "two tracks for one part",
    { "notes.mid": midi([track("PART GUITAR", note(0, G)), track("PART GUITAR", note(0, R))]) },
    { notes: "0 strum 1", notices: ["several-tracks-for-one-part"] },
  ],
  [
    "damaged tempo",
    {
      "notes.mid": midi([track("PART GUITAR", note(0, G))], {
        sync: [{ tick: 0, rank: 0, bytes: [0xff, 0x51, 3, 0, 0, 0] }],
      }),
    },
    { notes: "0 strum 1", tempos: "0 120 at 0", notices: ["damaged-parts"] },
  ],
  [
    "damaged: cut off between two tracks",
    { "notes.mid": midi([track("PART GUITAR", note(0, G))], { count: 3 }) },
    { failure: "cut-off" },
  ],
  ["damaged: cut off in the header", { "notes.mid": utf8("MThd") }, { failure: "cut-off" }],
  ["damaged: event without a status", { "notes.mid": midi([rawTrack([0, 60, 100])]) }, { failure: "damaged" }],
  ["damaged: empty", { "notes.mid": "" }, { failure: "not-a-midi-file" }],
  [
    "header that counts too few tracks",
    { "notes.mid": midi([track("PART DRUMS", note(0, 96)), track("PART GUITAR", note(0, G))], { count: 2 }) },
    { notes: "0 strum 1", notices: ["drums"] },
  ],
  [
    "other bytes after the last track",
    { "notes.mid": Uint8Array.from([...midi([track("PART GUITAR", note(0, G))]), 0, 0, 0]) },
    { notes: "0 strum 1" },
  ],
  [
    "damaged: cut off in a track that the header does not count",
    {
      "notes.mid": midi([track("PART GUITAR", note(0, G)), track("PART BASS", note(0, G))], { count: 2 }).slice(0, -4),
    },
    { failure: "cut-off" },
  ],
];

const hopoSteps = [80, 120, 160, 240, 320, 480]; // 1/24, 1/16, 1/12, 1/8, 1/6, and 1/4 of a whole note
export const iniCases: Case[] = [
  [
    "delay in milliseconds, wins over Offset",
    { ...lead("0 = N 0 0", { song: "Resolution = 192\nOffset = 1" }), ...ini("delay = -250") },
    { notes: "0 strum 1", offset: -250 },
  ],
  [
    "hopo_frequency, .chart",
    { ...lead(chartScale), ...ini("hopo_frequency = 66") },
    { notes: "0 strum 1; 192 strum 2; 256 hopo 3; 321 hopo 4; 387 hopo 5" },
  ],
  [
    "hopo_frequency, MIDI",
    { ...guitar(...midiScale), ...ini("hopo_frequency = 170") },
    { notes: "0 strum 1; 480 strum 2; 640 hopo 3; 801 hopo 4; 963 hopo 5" },
  ],
  [
    "eighthnote_hopo, MIDI",
    { ...guitar(note(0, G), note(240, R), note(482, Y)), ...ini("eighthnote_hopo = 1") },
    { notes: "0 strum 1; 240 hopo 2; 482 strum 3" },
  ],
  [
    "eighthnote_hopo, .chart",
    { ...lead("0 = N 0 0\n96 = N 1 0\n194 = N 2 0"), ...ini("eighthnote_hopo = True") },
    { notes: "0 strum 1; 96 hopo 2; 194 strum 3" },
  ],
  [
    "eighthnote_hopo, .chart, one tick too far",
    { ...lead("0 = N 0 0\n97 = N 1 0"), ...ini("eighthnote_hopo = True") },
    { notes: "0 strum 1; 97 strum 2" },
  ],
  ...hopoSteps.map((ticks, value): Case => {
    return [
      `hopofreq ${value}, ${ticks} of 480 ticks`,
      { ...guitar(note(0, G), note(ticks, R), note(2 * ticks + 2, Y)), ...ini(`hopofreq = ${value}`) },
      { notes: `0 strum 1; ${ticks} hopo 2; ${2 * ticks + 2} strum 3` },
    ];
  }),
  [
    "sustain_cutoff_threshold, MIDI",
    { ...guitar(note(0, G, 40), note(480, R, 39)), ...ini("sustain_cutoff_threshold = 40") },
    { notes: "0 strum 1:40; 480 strum 2" },
  ],
  [
    "sustain_cutoff_threshold, .chart",
    { ...lead("0 = N 0 40\n192 = N 1 39"), ...ini("sustain_cutoff_threshold = 40") },
    { notes: "0 strum 1:40; 192 strum 2" },
  ],
  [
    "multiplier_note 103 beside 116",
    { ...guitar(note(0, 103, 480), note(480, 116, 480), note(0, G), note(480, R)), ...ini("multiplier_note = 103") },
    { notes: "0 strum 1; 480 strum 2", phrases: "star power 0-480", notices: ["other-star-power"] },
  ],
  [
    "star_power_note 116 without 116",
    { ...guitar(note(0, 103, 480), note(0, G)), ...ini("star_power_note = 116") },
    { notes: "0 strum 1", phrases: "solo 0-480" },
  ],
  [
    "comments, spaces, case, and old encoding",
    {
      ...lead(chartScale),
      "song.ini": Uint8Array.from([
        ...letters("; made by a tool\r\n[Song]\r\nname=Synth"),
        0xe9,
        ...letters("tique\r\n  Hopo_Frequency   =   66 ; note\r\n"),
      ]),
    },
    { notes: "0 strum 1; 192 strum 2; 256 hopo 3; 321 hopo 4; 387 hopo 5" },
  ],
  [
    "end_events is reported",
    { ...lead("0 = N 0 0"), ...ini("end_events = 0") },
    { notes: "0 strum 1", notices: ["end-events-setting"] },
  ],
  [
    "eighthnote_hopo switched off, .chart",
    { ...lead("0 = N 0 0\n65 = N 1 0"), ...ini("eighthnote_hopo = False") },
    { notes: "0 strum 1; 65 hopo 2" },
  ],
  [
    "-1 for values that are not set",
    {
      ...guitar(note(0, 103, 480), note(0, G, 159), note(160, R)),
      ...ini(
        "hopo_frequency = -1\nhopofreq = -1\nsustain_cutoff_threshold = -1\nmultiplier_note = -1\nstar_power_note = 116",
      ),
    },
    { notes: "0 strum 1; 160 hopo 2", phrases: "solo 0-480" },
  ],
  [
    "a star power note that no game has",
    { ...guitar(note(0, 103, 480), note(0, G)), ...ini("multiplier_note = 50") },
    { notes: "0 strum 1", phrases: "star power 0-480", notices: ["unusable-setting"] },
  ],
  [
    "values that are not numbers",
    { ...lead("0 = N 0 0"), ...ini("delay = later\nhopofreq = 9") },
    { notes: "0 strum 1", notices: ["unusable-setting"] },
  ],
  [
    "empty values",
    { ...lead("0 = N 0 0", { song: "Resolution = 192\nOffset = 1" }), ...ini("delay =") },
    { notes: "0 strum 1", offset: 1000 },
  ],
  [
    "empty eighthnote_hopo",
    { ...lead("0 = N 0 0\n65 = N 1 0"), ...ini("eighthnote_hopo =") },
    { notes: "0 strum 1; 65 hopo 2" },
  ],
];
