// Each row of SPEC-009, F-11. The results are written by hand.
import { expect, test } from "vitest";
import type { Fret, LaneFret, Note, NoteType } from "../../src/chart/chart";
import { createJudge } from "../../src/gameplay/judge";

const at = (ms: number) => ({ tick: ms, seconds: ms / 1000 });
/** Frets with the end of each: { 1: 2000 }. An end at the note itself is no sustain. */
const note = (ms: number, frets: Partial<Record<Fret, number>>, type: NoteType = "strum"): Note => {
  const lengths = Object.entries(frets).map(([fret, end]) => ({ fret: Number(fret) as Fret, end: at(end) }));
  return { ...at(ms), type, frets: lengths };
};
type Script = [ms: number, ...what: string[]][];

/** Which frets of which notes were let go, and when: "0:1@1500" is the green fret of the first note. */
function dropsOf(notes: Note[], script: Script) {
  const judge = createJudge(notes);
  for (const [ms, ...all] of script) {
    for (const what of all) {
      const seconds = ms / 1000;
      if (what === "s") judge.press({ kind: "strum", seconds });
      else judge.press({ kind: what[0] === "+" ? "fret down" : "fret up", fret: Number(what[1]) as LaneFret, seconds });
    }
  }
  judge.finish();
  const drops = judge.drops.map(({ note: index, fret, seconds }) => `${index}:${fret}@${Math.round(seconds * 1000)}`);
  const verdicts = judge.verdicts.map((verdict) => (verdict === "hit" ? "H" : "-")).join("");
  return [verdicts, ...drops].join(" ");
}

const green = note(1000, { 1: 3000 });
const cases: [rule: string, notes: Note[], script: Script, result: string][] = [
  ["held to its end", [green], [[1000, "+1", "s"]], "H"],
  [
    "let go",
    [green],
    [
      [1000, "+1", "s"],
      [1500, "-1"],
    ],
    "H 0:1@1500",
  ],
  [
    "let go for 25 ms",
    [green],
    [
      [1000, "+1", "s"],
      [1500, "-1"],
      [1525, "+1"],
    ],
    "H",
  ],
  [
    "let go for 25.1 ms",
    [green],
    [
      [1000, "+1", "s"],
      [1500, "-1"],
      [1525.1, "+1"],
    ],
    "H 0:1@1500",
  ],
  [
    "let go 70 ms before its end",
    [green],
    [
      [1000, "+1", "s"],
      [2930, "-1"],
    ],
    "H",
  ],
  [
    "let go 71 ms before its end",
    [green],
    [
      [1000, "+1", "s"],
      [2929, "-1"],
    ],
    "H 0:1@2929",
  ],
  [
    "a missed one never begins",
    [green],
    [
      [1500, "+1"],
      [1600, "-1"],
    ],
    "-",
  ],
  [
    "a lower fret may be down",
    [note(1000, { 2: 3000 })],
    [
      [1000, "+2", "s"],
      [1500, "+1"],
    ],
    "H",
  ],
  [
    "a higher fret ends it",
    [green],
    [
      [1000, "+1", "s"],
      [1500, "+2"],
    ],
    "H 0:1@1500",
  ],

  [
    "chord: all frets",
    [note(1000, { 1: 3000, 3: 3000 })],
    [
      [1000, "+1", "+3", "s"],
      [1500, "-1"],
    ],
    "H 0:1@1500 0:3@1500",
  ],
  [
    "chord: another fret ends it",
    [note(1000, { 1: 3000, 3: 3000 })],
    [
      [1000, "+1", "+3", "s"],
      [1500, "+2"],
    ],
    "H 0:1@1500 0:3@1500",
  ],
  [
    "different lengths: each by itself",
    [note(1000, { 1: 3000, 3: 2000 })],
    [
      [1000, "+1", "+3", "s"],
      [1500, "-1"],
    ],
    "H 0:1@1500",
  ],
  [
    "different lengths: the short one is over",
    [note(1000, { 1: 3000, 3: 2000 })],
    [
      [1000, "+1", "+3", "s"],
      [2100, "-3"],
    ],
    "H",
  ],
  [
    "different lengths: one without a sustain",
    [note(1000, { 1: 3000, 3: 1000 })],
    [
      [1000, "+1", "+3", "s"],
      [1500, "-3"],
    ],
    "H",
  ],

  [
    "open: no fret",
    [note(1000, { 0: 3000 })],
    [
      [1000, "s"],
      [1500, "+1"],
    ],
    "H 0:0@1500",
  ],
  [
    "open, under another note: any fret",
    [note(1000, { 0: 3000 }), note(2000, { 2: 2000 })],
    [
      [1000, "s"],
      [1500, "+2"],
      [2000, "s"],
    ],
    "HH",
  ],

  [
    "under a higher note",
    [green, note(2000, { 3: 2000 })],
    [
      [1000, "+1", "s"],
      [1900, "+3"],
      [2000, "s"],
    ],
    "HH",
  ],
  [
    "under a lower note",
    [note(1000, { 4: 3000 }), note(2000, { 2: 2000 })],
    [
      [1000, "+4", "s"],
      [1900, "+2"],
      [2000, "s"],
    ],
    "HH",
  ],
  [
    "under a chord",
    [green, note(2000, { 2: 2000, 3: 2000 })],
    [
      [1000, "+1", "s"],
      [1900, "+2", "+3"],
      [2000, "s"],
    ],
    "HH",
  ],
  [
    "under an open note",
    [green, note(2000, { 0: 2000 })],
    [
      [1000, "+1", "s"],
      [2000, "s"],
    ],
    "HH",
  ],
  [
    "under another note, and let go",
    [green, note(2000, { 3: 2000 })],
    [
      [1000, "+1", "s"],
      [1900, "+3"],
      [2000, "s"],
      [2100, "-1"],
    ],
    "HH 0:1@2100",
  ],
  [
    "the new note has the same fret",
    [green, note(2000, { 1: 2500 })],
    [
      [1000, "+1", "s"],
      [2000, "s"],
    ],
    "HH 0:1@2000",
  ],
  ["another note is missed", [green, note(2000, { 3: 2000 })], [[1000, "+1", "s"]], "H-"],
  [
    "a wrong strum",
    [green, note(4000, { 3: 4000 })],
    [
      [1000, "+1", "s"],
      [1500, "s"],
    ],
    "H- 0:1@1525",
  ],
  [
    "a wrong strum after the last note",
    [green],
    [
      [1000, "+1", "s"],
      [1500, "s"],
    ],
    "H 0:1@1525",
  ],
];
test.each(cases)("%s", (_, notes, script, result) => {
  expect(dropsOf(notes, script)).toBe(result);
});

test("the wrong strum under the last sustain ends the combo, and the longest one stays", () => {
  const judge = createJudge([note(500, { 1: 500 }), green]);
  judge.press({ kind: "fret down", fret: 1, seconds: 0 });
  for (const seconds of [0.5, 1, 1.5]) judge.press({ kind: "strum", seconds });
  judge.finish();
  expect(judge.state).toMatchObject({ combo: 0, wrongStrums: 1 });
  expect(judge.longestCombo).toBe(2);
});

test("the work for one press does not grow with the song (AC-15)", () => {
  const lookedAt = (count: number) => {
    let looks = 0;
    const watched = (frets: Note["frets"]) => {
      return new Proxy(frets, {
        get(target, key) {
          looks++;
          return Reflect.get(target, key);
        },
      });
    };
    const notes = Array.from({ length: count }, (_, i) => {
      const each = note(1000 + i * 200, { 1: 1100 + i * 200 });
      return { ...each, frets: watched(each.frets) };
    });
    const judge = createJudge(notes);
    judge.press({ kind: "fret down", fret: 1, seconds: 0 });
    judge.press({ kind: "strum", seconds: 1 });
    looks = 0;
    judge.press({ kind: "strum", seconds: 1.2 });
    judge.update(1.3);
    return looks;
  };
  expect(lookedAt(1000)).toBeGreaterThan(0);
  expect(lookedAt(100_000)).toBe(lookedAt(1000));
});
