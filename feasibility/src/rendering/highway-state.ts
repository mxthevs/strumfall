// What the highway shows at one moment, from the same state as the plain view (SPEC-001, AC-23). Nothing here needs a
// browser. Lanes are 0 for an open note and 1 to 5 for the frets. Distances are in lanes, and 0 is the strikeline.
import type { Beat } from "../chart/beats";
import type { Fret } from "../chart/chart";
import type { PlainScene } from "./plain-view";

export type HighwayScene = PlainScene & {
  /** For each note, whether it belongs to a star power phrase. */
  stars: readonly boolean[];
  /** In the order of time. */
  beats: readonly Beat[];
  /** After a pause: where the song goes on, and how many notes were judged before it. */
  continued: { seconds: number; judged: number } | null;
};

export const speed = 13; // Lanes in a second, as in SPK-017
export const farEnd = 34;
export const nearEnd = 5;
const burstPower = 1.15; // Of the flames, right after a hit
const fadePerSecond = 5.5;
const liftSeconds = 0.13; // An open note lifts all frets for this long

export type DrawnNote = {
  lane: Fret;
  /** Negative while the note is on its way. */
  z: number;
  /** Of its sustain. */
  length: number;
  /** A sustain that is played keeps only its rest, which begins at the strikeline. */
  isHit: boolean;
  isMissed: boolean;
  needsStrum: boolean;
  isTap: boolean;
  isStar: boolean;
};
export type HighwayState = {
  notes: DrawnNote[];
  beats: { z: number; isBar: boolean }[];
  /** For each lane, the strength of its flames, and whether an open note lit them. */
  flames: { power: number; isOpen: boolean }[];
  /** For each lane, whether a sustain is played there and its fret is still down. */
  burning: boolean[];
  /** An open note was just hit. */
  isLifted: boolean;
};

export function highwayState(scene: HighwayScene): HighwayState {
  const { seconds, notes, verdicts, shownAt, held, stars, beats, continued } = scene;
  const far = seconds + farEnd / speed;
  const near = seconds - nearEnd / speed;
  const zOf = (time: number) => (seconds - time) * speed;
  const drawn: DrawnNote[] = [];
  const flames = Array.from({ length: 6 }, () => ({ power: 0, isOpen: false }));
  const burning = Array.from({ length: 6 }, () => false);
  let isLifted = false;
  const light = (lane: Fret, power: number, isOpen: boolean) => {
    const flame = flames[lane];
    if (flame && power > flame.power) Object.assign(flame, { power, isOpen });
  };

  for (const [i, note] of notes.entries()) {
    if (note.seconds > far) break;
    const isHit = verdicts[i] === "hit";
    // In the countdown after a pause, the notes before it come back into sight, but they are over (F-16)
    if (continued && i < continued.judged && !isHit) continue;
    const since = seconds - (shownAt[i] ?? Number.POSITIVE_INFINITY); // Negative in the countdown after a pause
    if (isHit && since >= 0) {
      const power = burstPower - since * fadePerSecond;
      for (const { fret } of note.frets) {
        light(fret, power, fret === 0);
        if (fret !== 0) continue;
        for (const lane of [1, 2, 3, 4, 5] as const) light(lane, power * 0.65, true);
        isLifted ||= since < liftSeconds;
      }
    }
    for (const { fret, end } of note.frets) {
      const isSustain = end.seconds > note.seconds;
      if (isHit ? !isSustain || end.seconds <= seconds : end.seconds < near) continue;
      const from = isHit ? Math.max(note.seconds, seconds, continued?.seconds ?? seconds) : note.seconds;
      drawn.push({
        lane: fret,
        z: zOf(from),
        length: (end.seconds - from) * speed,
        isHit,
        isMissed: verdicts[i] === "missed",
        needsStrum: note.type === "strum",
        isTap: note.type === "tap",
        isStar: stars[i] ?? false,
      });
      if (isHit && from <= seconds && (fret === 0 || held[fret - 1])) burning[fret] = true;
    }
  }
  const lines = beats.filter((beat) => beat.seconds >= near && beat.seconds <= far);
  return {
    notes: drawn,
    beats: lines.map((beat) => ({ z: zOf(beat.seconds), isBar: beat.isBar })),
    flames,
    burning,
    isLifted,
  };
}
