// The notes that are on their way (docs/vision/visual-direction.md, "The chosen notes"). Each kind is a list of parts,
// and each part is drawn in one go for all notes that have it.
import * as THREE from "three";
import type { DrawnNote } from "./highway-state";
import { createInstancedPart } from "./instanced-part";
import { glass, glinting, glintingAroundLamp, lamp, starEdge } from "./note-paints";
import { cap, collar, discBase, dome, hollowStar, ring } from "./note-shapes";
import { black, flowing, glossy, silver, unlit, white } from "./paints";
import { slab, starShape, thicken } from "./shapes";
import { laneX, MISSED, paintOf, STAR } from "./theme";

type NoteTest = (note: DrawnNote) => boolean;
type Part = {
  shape: THREE.BufferGeometry;
  paint: THREE.Material;
  /** White leaves the color of the paint. */
  color: (note: DrawnNote) => THREE.Color;
  isFor: NoteTest;
  order?: number;
};

const CLEAR_ORDER = 0.2; // Behind the edges of the same note, which are solid
const LIGHT_ORDER = 2; // After the notes, so that its light never covers their color

const WHITE = new THREE.Color("#ffffff");
const BRIGHT = new THREE.Color(1.7, 1.7, 1.7); // Enough to glow
const DARK = new THREE.Color("#101212");
const STAR_COLOR = new THREE.Color(STAR);
const STAR_LIGHT = new THREE.Color(STAR).lerp(new THREE.Color("#000000"), 0.5);
const MISSED_COLOR = new THREE.Color(MISSED);

const plainColor = () => WHITE;
const laneColor = ({ lane, isGray }: DrawnNote) => (isGray ? MISSED_COLOR : paintOf(lane));
const starColor = ({ isGray }: DrawnNote) => (isGray ? MISSED_COLOR : STAR_COLOR);

const always = () => true;
const isStrum: NoteTest = ({ type }) => type === "strum";
const isTap: NoteTest = ({ type }) => type === "tap";
const isSolid: NoteTest = ({ type }) => type !== "tap";
const isAlive: NoteTest = ({ isGray }) => !isGray;
/** Missed notes give no light. */
const hasLamp: NoteTest = ({ type, isGray }) => type === "hopo" && !isGray;
const hasCap: NoteTest = (note) => isSolid(note) && !hasLamp(note);

/** Clockwise, seen from above, once in four seconds. */
export const starTurn = (seconds: number) => -seconds * (Math.PI / 2);

/** A bar over all lanes: a black line if it needs a strum, otherwise a bright one, or a dark one for a tap. */
function openParts(): Part[] {
  const isFlowing: NoteTest = ({ isStar, isGray }) => isStar && !isGray;
  const top = () => slab({ width: 4.56, depth: 0.05, across: 0.19, radius: 0.09, bottom: 0.065 });
  return [
    {
      shape: slab({ width: 4.74, depth: 0.03, across: 0.38, radius: 0.18 }),
      paint: white(),
      color: (note) => (isFlowing(note) ? STAR_COLOR : WHITE),
      isFor: always,
    },
    {
      shape: slab({ width: 4.66, depth: 0.03, across: 0.3, radius: 0.14, bottom: 0.045 }),
      paint: black(),
      color: plainColor,
      isFor: isStrum,
    },
    { shape: top(), paint: glossy(), color: laneColor, isFor: (note) => !isFlowing(note) },
    { shape: top(), paint: flowing(), color: plainColor, isFor: isFlowing },
    {
      shape: slab({ width: 4.4, depth: 0.01, across: 0.03, radius: 0.014, bottom: 0.135 }),
      paint: unlit(),
      color: (note) => (isTap(note) ? DARK : BRIGHT),
      isFor: (note) => !isStrum(note) && isAlive(note),
    },
  ];
}

function discParts(): Part[] {
  return [
    { shape: discBase(), paint: white(), color: plainColor, isFor: isSolid },
    { shape: dome(), paint: glinting(), color: laneColor, isFor: hasCap },
    { shape: dome(), paint: glintingAroundLamp(), color: laneColor, isFor: hasLamp },
    { shape: collar(), paint: black(), color: plainColor, isFor: isTap },
    { shape: ring(0.44, 0.475, 0, 0.09), paint: white(), color: plainColor, isFor: isTap },
    { shape: ring(0.35, 0.44, 0.02, 0.16), paint: glinting(), color: laneColor, isFor: isTap },
    { shape: ring(0.2, 0.35, 0.04, 0.05), paint: glass(), color: laneColor, isFor: isTap, order: CLEAR_ORDER },
    { shape: cap(0.16, 0.22), paint: silver(), color: plainColor, isFor: isTap },
  ];
}

/** In star power. A tap is only a thin outline around its middle. */
function starParts(): Part[] {
  const flat = { bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 };
  const body = () => {
    const bevel = { bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2 };
    return thicken(starShape(0.47, 0.25), { depth: 0.08, bottom: 0.1, ...bevel });
  };
  return [
    {
      ...starEdge({ outer: 0.58, inner: 0.34, bottom: 0.02, reach: 0.07 }),
      color: () => STAR_LIGHT,
      isFor: isAlive,
      order: LIGHT_ORDER,
    },
    {
      shape: thicken(hollowStar(0.57, 0.33, 0.06), { depth: 0.06, bottom: 0.03, ...flat }),
      paint: unlit(),
      color: starColor,
      isFor: always,
    },
    { shape: body(), paint: glinting(), color: laneColor, isFor: hasCap },
    { shape: body(), paint: glintingAroundLamp(), color: laneColor, isFor: hasLamp },
    {
      shape: thicken(hollowStar(0.48, 0.28, 0.028), { depth: 0.09, bottom: 0.03, ...flat }),
      paint: glinting(),
      color: laneColor,
      isFor: isTap,
    },
    // This star is lower than the others
    { shape: collar().translate(0, -0.07, 0), paint: black(), color: plainColor, isFor: isTap },
    { shape: cap(0.16, 0.15), paint: silver(), color: plainColor, isFor: isTap },
  ];
}

/** The middle says how to play a note on a fret. Round notes and stars have the same one, except for taps. */
function middleParts(): Part[] {
  return [
    { shape: collar(), paint: black(), color: plainColor, isFor: isStrum },
    { shape: cap(0.18, 0.22), paint: silver(), color: plainColor, isFor: hasCap },
    { shape: cap(0.21, 0.2), paint: lamp(), color: plainColor, isFor: hasLamp },
  ];
}

export function createNotes(scene: THREE.Scene) {
  const add = (parts: Part[]) => {
    return parts.map(({ shape, paint, order, ...part }) => {
      return { ...part, mesh: createInstancedPart(scene, shape, paint, order) };
    });
  };
  const open = add(openParts());
  const disc = add(discParts());
  const middle = add(middleParts());
  const star = add(starParts());
  const all = [...open, ...disc, ...middle, ...star];

  function put(note: DrawnNote, parts: typeof all, turn = 0) {
    for (const { mesh, isFor, color } of parts) {
      if (isFor(note)) mesh.put(laneX(note.lane), note.z, color(note), turn);
    }
  }
  function putAll(note: DrawnNote, turn: number) {
    if (note.lane === 0) return put(note, open);
    if (note.isStar) put(note, star, turn);
    else put(note, disc);
    put(note, middle);
  }
  return {
    draw(notes: readonly DrawnNote[], seconds: number) {
      for (const { mesh } of all) mesh.clear();
      // Of a hit note, only the sustain is left
      for (const note of notes) if (!note.isHit) putAll(note, starTurn(seconds));
      for (const { mesh } of all) mesh.finish();
    },
  };
}
