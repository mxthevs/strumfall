import { describe, expect, test } from "vitest";
import type { Fret, Note, NoteType } from "../../src/chart/chart";
import { createTempoMap } from "../../src/chart/tempo-map";
import { createJudge, type Press } from "../../src/gameplay/judge";

/** A note at a time in milliseconds. Frets are digits, and 0 is open: "13" is a chord of green and yellow. */
const note = (ms: number, frets: string, type: NoteType = "strum"): Note => {
  const position = { tick: ms, seconds: ms / 1000 };
  return { ...position, type, frets: [...frets].map((fret) => ({ fret: Number(fret) as Fret, end: position })) };
};

/** "+2" presses red, "-2" releases it, "s" strums. */
function press(ms: number, what: string, needsNoStrum = false): Press {
  const seconds = ms / 1000;
  if (what === "s") return { kind: "strum", seconds };
  return {
    kind: what[0] === "+" ? "fret down" : "fret up",
    fret: Number(what[1]) as Exclude<Fret, 0>,
    seconds,
    needsNoStrum,
  };
}

type Script = [ms: number, ...what: string[]][];

function play(notes: Note[], script: Script, needsNoStrum = false) {
  const judge = createJudge(notes);
  for (const [ms, ...all] of script) for (const what of all) judge.press(press(ms, what, needsNoStrum));
  judge.finish();
  const { combo, wrongStrums } = judge.state;
  return `${judge.verdicts.map((verdict) => (verdict === "hit" ? "H" : "-")).join("")} wrong ${wrongStrums} combo ${combo}`;
}

const strum = "strum";
const hopo = "hopo";
const tap = "tap";
/** Hit at 1000 by a strum on green, so that a combo exists. The frets stay down. */
const first = note(1000, "1");
const start: Script[number] = [1000, "+1", "s"];

// Each row of SPEC-001, F-23. The results are written by hand
const cases: [rule: string, notes: Note[], script: Script, result: string][] = [
  ["single: its fret alone", [note(1000, "3")], [[1000, "+3", "s"]], "H wrong 0 combo 1"],
  ["single: lower frets may be down", [note(1000, "3")], [[1000, "+1", "+2", "+3", "s"]], "H wrong 0 combo 1"],
  ["single: no higher fret", [note(1000, "3")], [[1000, "+3", "+4", "s"]], "- wrong 0 combo 0"],
  ["single: not only a lower fret", [note(1000, "3")], [[1000, "+2", "s"]], "- wrong 0 combo 0"],

  ["chord: exactly its frets", [note(1000, "13")], [[1000, "+1", "+3", "s"]], "H wrong 0 combo 1"],
  ["chord: no fret between", [note(1000, "13")], [[1000, "+1", "+2", "+3", "s"]], "- wrong 0 combo 0"],
  ["chord: no lower fret", [note(1000, "23")], [[1000, "+1", "+2", "+3", "s"]], "- wrong 0 combo 0"],
  ["chord: all of its frets", [note(1000, "13")], [[1000, "+3", "s"]], "- wrong 0 combo 0"],

  ["open: no fret", [note(1000, "0")], [[1000, "s"]], "H wrong 0 combo 1"],
  ["open: not with a fret", [note(1000, "0")], [[1000, "+1", "s"]], "- wrong 0 combo 0"],
  ["open in a chord: the other frets", [note(1000, "02")], [[1000, "+2", "s"]], "H wrong 0 combo 1"],
  ["open in a chord: no lower fret", [note(1000, "02", tap)], [[1000, "+1", "+2"]], "- wrong 0 combo 0"],

  ["HOPO: a new fret is enough", [first, note(1200, "2", hopo)], [start, [1200, "+2"]], "HH wrong 0 combo 2"],
  [
    "HOPO: letting go is enough",
    [note(1000, "2"), note(1200, "1", hopo)],
    [
      [1000, "+1", "+2", "s"],
      [1200, "-2"],
    ],
    "HH wrong 0 combo 2",
  ],
  ["HOPO: letting go for an open note", [first, note(1200, "0", hopo)], [start, [1200, "-1"]], "HH wrong 0 combo 2"],
  ["strum: a fret is not enough", [first, note(1200, "2")], [start, [1200, "+2"]], "H- wrong 0 combo 0"],
  ["HOPO: more than 70 ms early", [first, note(1200, "2", hopo)], [start, [1129, "+2"]], "H- wrong 0 combo 0"],
  ["HOPO: not without a combo", [first, note(1200, "2", hopo)], [[1200, "+2"]], "-- wrong 0 combo 0"],
  ["HOPO: as the first note", [note(1000, "2", hopo)], [[1000, "+2"]], "H wrong 0 combo 1"],
  ["HOPO: never a later note", [first, note(1050, "2", hopo)], [[1020, "+2"]], "-- wrong 0 combo 0"],
  ["tap: also without a combo", [first, note(1200, "2", tap)], [[1200, "+2"]], "-H wrong 0 combo 1"],
  [
    "HOPO: frets still down after a strum",
    [note(1000, "12"), note(1200, "2", hopo)],
    [[1000, "+1", "+2", "s"]],
    "HH wrong 0 combo 2",
  ],
  [
    "HOPO: frets down until just before it",
    [note(1000, "12"), note(1200, "2", hopo)],
    [
      [1000, "+1", "+2", "s"],
      [1150, "-2"],
    ],
    "HH wrong 0 combo 2",
  ],
  [
    "HOPO: frets still down, but a wrong strum ended the combo",
    [note(1000, "12"), note(2000, "2", hopo)],
    [
      [1000, "+1", "+2", "s"],
      [1500, "s"],
    ],
    "H- wrong 1 combo 0",
  ],
  [
    "tap: frets still down, also after a wrong strum",
    [note(1000, "12"), note(2000, "2", tap)],
    [
      [1000, "+1", "+2", "s"],
      [1500, "s"],
    ],
    "HH wrong 1 combo 1",
  ],
  [
    "HOPO: frets let go too early",
    [note(1000, "12"), note(1200, "2", hopo)],
    [
      [1000, "+1", "+2", "s"],
      [1100, "-2"],
    ],
    "H- wrong 0 combo 0",
  ],
  [
    "HOPO: frets still down after a HOPO do not count",
    [first, note(1200, "2", hopo), note(1400, "2", hopo)],
    [start, [1200, "+2"]],
    "HH- wrong 0 combo 0",
  ],
  [
    "tap: frets still down after a miss do not count",
    [first, note(1200, "3"), note(1400, "1", tap)],
    [start],
    "H-- wrong 0 combo 0",
  ],
  [
    "HOPO chord: lower frets may be down",
    [first, note(1200, "23", hopo)],
    [start, [1200, "+2", "+3"]],
    "HH wrong 0 combo 2",
  ],
  [
    "HOPO chord: no fret between",
    [first, note(1200, "24", hopo)],
    [start, [1200, "+3", "+2", "+4"]],
    "H- wrong 0 combo 0",
  ],

  ["HOPO with a strum", [first, note(1200, "2", hopo)], [start, [1100, "+2"], [1200, "s"]], "HH wrong 0 combo 2"],
  ["tap with a strum", [first, note(1200, "2", tap)], [start, [1100, "+2"], [1200, "s"]], "HH wrong 0 combo 2"],
  [
    "HOPO with a strum, without a combo",
    [first, note(1200, "2", hopo)],
    [
      [1100, "+2"],
      [1200, "s"],
    ],
    "-H wrong 0 combo 1",
  ],

  ["frets 50 ms after the strum", [first, note(1200, "2")], [start, [1190, "s"], [1240, "+2"]], "HH wrong 0 combo 2"],
  [
    "frets 50.1 ms after the strum",
    [first, note(1200, "2")],
    [start, [1190, "s"], [1240.1, "+2"]],
    "H- wrong 1 combo 0",
  ],
  [
    "before the window: frets after 25 ms",
    [first, note(1200, "2")],
    [start, [1110, "s"], [1135, "+2"]],
    "HH wrong 0 combo 2",
  ],
  [
    "before the window: frets after 25.1 ms",
    [first, note(1200, "2")],
    [start, [1110, "s"], [1135.1, "+2"]],
    "H- wrong 1 combo 0",
  ],
  [
    "a second strum makes the first wrong",
    [first, note(1200, "2")],
    [start, [1190, "s"], [1200, "+1", "s"], [1210, "+2"]],
    "HH wrong 1 combo 1",
  ],
  [
    "a strum that found its frets is over",
    [first, note(1200, "2"), note(2000, "2")],
    [start, [1190, "s"], [1200, "+2"], [2000, "s"]],
    "HHH wrong 0 combo 3",
  ],
  [
    "a fret that is already down is no new press",
    [first, note(1200, "2", hopo)],
    [start, [1100, "+2"], [1200, "+2"]],
    "H- wrong 0 combo 0",
  ],
  ["a strum far from every note", [first, note(2000, "1")], [start, [1500, "s"], [2000, "s"]], "HH wrong 1 combo 1"],

  [
    "80 ms after a HOPO: ignored",
    [first, note(1200, "2", hopo), note(2000, "2")],
    [start, [1200, "+2"], [1280, "s"], [2000, "s"]],
    "HHH wrong 0 combo 3",
  ],
  [
    "80.1 ms after a HOPO: wrong",
    [first, note(1200, "2", hopo), note(2000, "2")],
    [start, [1200, "+2"], [1280.1, "s"], [2000, "s"]],
    "HHH wrong 1 combo 1",
  ],
  [
    "ignored once",
    [first, note(1200, "2", hopo), note(2000, "2")],
    [start, [1200, "+2"], [1220, "s"], [1240, "s"], [2000, "s"]],
    "HHH wrong 1 combo 1",
  ],
  [
    "not ignored after a strummed HOPO",
    [first, note(1200, "2", hopo), note(2000, "2")],
    [start, [1100, "+2"], [1200, "s"], [1220, "s"], [2000, "s"]],
    "HHH wrong 1 combo 1",
  ],
  [
    "right after a HOPO, a strum still hits the next note",
    [first, note(1200, "2", hopo), note(1260, "3")],
    [start, [1200, "+2"], [1250, "+3"], [1260, "s"]],
    "HHH wrong 0 combo 3",
  ],
  [
    "a strum on a HOPO whose frets were still down",
    [note(1000, "12"), note(1200, "2", hopo), note(2000, "2")],
    [
      [1000, "+1", "+2", "s"],
      [1230, "s"],
      [2000, "s"],
    ],
    "HHH wrong 0 combo 3",
  ],

  ["combo: a chord counts once", [first, note(1200, "12")], [start, [1200, "+2", "s"]], "HH wrong 0 combo 2"],
  ["combo: zero after a miss", [first, note(1200, "2"), note(1400, "1")], [start, [1400, "s"]], "H-H wrong 0 combo 1"],
  ["wrong strum before the first note is judged", [first], [[500, "s"], [600, "s"], start], "H wrong 0 combo 1"],
  ["wrong strum after the last note", [first], [start, [1500, "s"], [1600, "s"]], "H wrong 0 combo 1"],

  [
    "with a combo: only the next note",
    [first, note(1200, "2"), note(1240, "3")],
    [start, [1220, "+3", "s"]],
    "H-- wrong 1 combo 0",
  ],
  ["without a combo: a strum may skip", [note(1000, "2"), note(1040, "3")], [[1020, "+3", "s"]], "-H wrong 0 combo 1"],
  ["without a combo: a tap may skip", [note(1000, "2"), note(1040, "3", tap)], [[1020, "+3"]], "-H wrong 0 combo 1"],
  [
    "with a combo: a tap may not skip",
    [first, note(1200, "2"), note(1240, "3", tap)],
    [start, [1220, "+3"]],
    "H-- wrong 0 combo 0",
  ],
  [
    "not to a note whose window is not open",
    [note(1000, "2"), note(1100, "3")],
    [[1020, "+3", "s"]],
    "-- wrong 0 combo 0",
  ],

  // SPEC-009, F-25
  [
    "wrong fret: the right one alone does not help any more",
    [first, note(1200, "2", hopo)],
    [start, [1180, "+4"], [1190, "-4"], [1200, "+2"]],
    "H- wrong 0 combo 0",
  ],
  [
    "wrong fret: also before a tap",
    [first, note(1200, "2", tap)],
    [start, [1180, "+4"], [1190, "-4"], [1200, "+2"]],
    "H- wrong 0 combo 0",
  ],
  [
    "wrong fret: a strum still hits",
    [first, note(1200, "2", hopo)],
    [start, [1180, "+4"], [1190, "-4"], [1200, "+2", "s"]],
    "HH wrong 0 combo 2",
  ],
  [
    "wrong fret: over with the note",
    [first, note(1200, "2", hopo), note(1400, "3", tap)],
    [start, [1180, "+4"], [1190, "-4"], [1200, "+2"], [1400, "+3"]],
    "H-H wrong 0 combo 1",
  ],
  [
    "wrong fret: not before the window",
    [first, note(1200, "2", hopo)],
    [start, [1129, "+4"], [1190, "-4"], [1200, "+2"]],
    "HH wrong 0 combo 2",
  ],
  [
    "wrong fret: not below the highest one that is down",
    [note(1000, "4"), note(1200, "2", hopo)],
    [
      [1000, "+4", "s"],
      [1180, "+1"],
      [1190, "-4"],
      [1200, "+2"],
    ],
    "HH wrong 0 combo 2",
  ],
  [
    "wrong fret: not while a fret of the note is down",
    [note(1000, "2"), note(1200, "2", hopo)],
    [
      [1000, "+2", "s"],
      [1140, "+4"],
      [1190, "-4"],
    ],
    "HH wrong 0 combo 2",
  ],
  [
    "wrong fret: not the first one after none was down",
    [note(1000, "0"), note(1200, "2", hopo)],
    [
      [1000, "s"],
      [1180, "+4"],
      [1190, "-4"],
      [1200, "+2"],
    ],
    "HH wrong 0 combo 2",
  ],
  [
    "wrong fret: not before the first note",
    [note(1000, "2", hopo)],
    [
      [900, "+1"],
      [980, "+4"],
      [990, "-4"],
      [1000, "+2"],
    ],
    "H wrong 0 combo 1",
  ],
  [
    "wrong fret: an open note needs its strum",
    [first, note(1200, "0", hopo)],
    [start, [1180, "+4"], [1190, "-4"], [1200, "-1"]],
    "H- wrong 0 combo 0",
  ],
];

test.each(cases)("%s", (_, notes, script, result) => {
  expect(play(notes, script)).toBe(result);
});

describe("the timing window (AC-4)", () => {
  test.each([60, 240])("70 ms hit and 70.1 ms do not, at %i BPM", (bpm) => {
    const map = createTempoMap(480, [{ tick: 0, bpm }]);
    // Far into a song, and on many places, because seconds are not exact there
    const notes = Array.from({ length: 400 }, (_, i): Note => {
      const position = map.at(4000 * 480 + i * 480);
      return { ...position, type: strum, frets: [{ fret: 1, end: position }] };
    });
    // A clock that did not start at zero, as in the browser, adds rounding errors
    const at = (ms: number) => (1234.567 + ms - 1234.567) / 1000;
    const verdictsAt = (errorMs: number) => {
      const judge = createJudge(notes);
      judge.press({ kind: "fret down", fret: 1, seconds: 0 });
      for (const { seconds } of notes) judge.press({ kind: "strum", seconds: at(seconds * 1000 + errorMs) });
      judge.finish();
      return new Set(judge.verdicts);
    };
    expect(verdictsAt(-70)).toEqual(new Set(["hit"]));
    expect(verdictsAt(70)).toEqual(new Set(["hit"]));
    expect(verdictsAt(-70.1)).toEqual(new Set(["missed"]));
    expect(verdictsAt(70.1)).toEqual(new Set(["missed"]));
  });
});

describe("presses that arrive late (AC-6)", () => {
  const judgeAt = (songMs: number) => {
    const judge = createJudge([first]);
    judge.press(press(0, "+1"));
    judge.update(songMs / 1000);
    return judge;
  };

  test.each([930, 1000, 1070])("a press at %i ms that arrives 50 ms later is judged by its own time", (ms) => {
    const judge = judgeAt(ms + 50);
    judge.press(press(ms, "s"));
    expect(judge.state).toEqual({ combo: 1, hits: 1, misses: 0, wrongStrums: 0 });
    expect(judge.timing()?.averageSeconds).toBeCloseTo((ms - 1000) / 1000, 9);
  });

  test("the note is missed when no press can arrive any more", () => {
    expect(judgeAt(1120).state.misses).toBe(0);
    expect(judgeAt(1121).state.misses).toBe(1);
  });
});

test("average and scatter count hits with a press only (F-25)", () => {
  const judge = createJudge([note(1000, "12"), note(2000, "2", hopo), note(3000, "2"), note(4000, "2")]);
  expect(judge.timing()).toBeNull();
  for (const [ms, what] of [
    [900, "+1"],
    [900, "+2"],
    [1010, "s"],
    [2500, "-1"],
    [3030, "s"],
  ] as const) {
    judge.press(press(ms, what));
  }
  judge.finish();
  expect(judge.state).toEqual({ combo: 0, hits: 3, misses: 1, wrongStrums: 0 });
  expect(judge.timing()?.averageSeconds).toBeCloseTo(0.02, 9);
  expect(judge.timing()?.scatterSeconds).toBeCloseTo(0.01, 9);
});

// Optional Strumming (F-39). The results are written by hand
const alone: [rule: string, notes: Note[], script: Script, result: string][] = [
  [
    "a fret is enough",
    [first, note(1200, "2")],
    [
      [1000, "+1"],
      [1200, "+2"],
    ],
    "HH wrong 0 combo 2",
  ],
  [
    "the same fret again",
    [first, note(1200, "1")],
    [
      [1000, "+1"],
      [1100, "-1"],
      [1200, "+1"],
    ],
    "HH wrong 0 combo 2",
  ],
  ["a fret that stays down is not enough", [first, note(1200, "1")], [[1000, "+1"]], "H- wrong 0 combo 0"],
  [
    "letting go is not enough",
    [note(1000, "2"), note(1200, "1")],
    [
      [1000, "+1", "+2"],
      [1200, "-2"],
    ],
    "H- wrong 0 combo 0",
  ],
  [
    "a chord needs all of its frets",
    [note(1000, "13")],
    [
      [990, "+1"],
      [1010, "+3"],
    ],
    "H wrong 0 combo 1",
  ],
  [
    "the first fret of a chord does not hit a later note",
    [note(1000, "13"), note(1060, "1")],
    [
      [995, "+1"],
      [1005, "+3"],
    ],
    "H- wrong 0 combo 0",
  ],
  ["part of a chord is not enough", [note(1000, "13")], [[1000, "+1"]], "- wrong 0 combo 0"],
  ["more than 70 ms early", [note(1000, "1")], [[929, "+1"]], "- wrong 0 combo 0"],
  [
    "strumming still works",
    [first, note(1200, "1")],
    [
      [900, "+1"],
      [1000, "s"],
      [1200, "s"],
    ],
    "HH wrong 0 combo 2",
  ],
  ["an open note needs its strum", [note(1000, "0"), note(1200, "0")], [[1000, "s"]], "H- wrong 0 combo 0"],
  [
    "the strum after the fret is not wrong",
    [first, note(2000, "2")],
    [
      [950, "+1"],
      [1060, "s"],
    ],
    "H- wrong 0 combo 0",
  ],
  [
    "only one such strum",
    [first, note(2000, "2")],
    [
      [950, "+1"],
      [1000, "s"],
      [1060, "s"],
    ],
    "H- wrong 1 combo 0",
  ],
  [
    "not after the window",
    [first, note(2000, "2")],
    [
      [950, "+1"],
      [1080, "s"],
    ],
    "H- wrong 1 combo 0",
  ],
  [
    "the strum does not take the next note",
    [first, note(1100, "1")],
    [
      [990, "+1"],
      [1040, "s"],
      [1100, "s"],
    ],
    "HH wrong 0 combo 2",
  ],
  [
    "a strum nearer to the next note hits it",
    [first, note(1060, "1")],
    [
      [990, "+1"],
      [1050, "s"],
    ],
    "HH wrong 0 combo 2",
  ],
  [
    "HOPO: frets still down after a fret alone",
    [note(1000, "12"), note(1200, "2", hopo)],
    [[1000, "+1", "+2"]],
    "HH wrong 0 combo 2",
  ],
];
test.each(alone)("Optional Strumming: %s", (_, notes, script, result) => {
  expect(play(notes, script, true)).toBe(result);
});

describe("a missed sustain is lost (F-23)", () => {
  const sustain: Note = { ...note(1000, "1"), frets: [{ fret: 1, end: { tick: 3000, seconds: 3 } }] };

  test.each<[string, Script[number], boolean, string]>([
    ["its fret alone, with Optional Strumming", [2000, "+1"], true, "-H wrong 0 combo 1"],
    ["its fret and a strum", [2000, "+1", "s"], false, "-H wrong 1 combo 1"],
  ])("%s in the middle does not bring it back", (_, press, needsNoStrum, result) => {
    expect(play([sustain, note(4000, "2")], [press, [2100, "-1"], [4000, "+2", "s"]], needsNoStrum)).toBe(result);
  });
});
