// The notes of the main preset as the owner chose them (docs/vision/visual-direction.md, "Kinds of notes"), beside those
// that the highway draws today. They are a list of parts, which says for which notes each is drawn. All shapes are ours.
import * as THREE from "three";
import type { DrawnNote } from "../../src/rendering/highway/highway-state";
import { createInstancedPart } from "../../src/rendering/highway/instanced-part";
import { createNotes, type Notes, starTurn } from "../../src/rendering/highway/notes";
import { lathe, starShape } from "../../src/rendering/highway/shapes";
import { laneX, MISSED, paintOf, STAR } from "../../src/rendering/highway/theme";
import { cap, dark, flat, glass, glinting, lamp, lit, ring, starEdge, white } from "./paints";

type Tint = "lane" | "plain" | "star" | "starGlow";
type Part = {
  shape: THREE.BufferGeometry;
  paint: THREE.Material;
  tint: Tint;
  isFor: (note: DrawnNote) => boolean;
  order?: number;
};

const HALO = 2; // Order. After the notes, which hide what is below them, so that the light never covers their color
const CLEAR = 0.2; // Order. Behind the edges of the same note, which are solid

const isStrum = (note: DrawnNote) => note.type === "strum";
const isHopo = (note: DrawnNote) => note.type === "hopo";
const isTap = (note: DrawnNote) => note.type === "tap";
const isSolid = (note: DrawnNote) => note.type !== "tap";
const round = (test = (_: DrawnNote) => true) => {
  return (note: DrawnNote) => {
    return note.lane !== 0 && !note.isStar && test(note);
  };
};
const starry = (test = (_: DrawnNote) => true) => {
  return (note: DrawnNote) => {
    return note.lane !== 0 && note.isStar && test(note);
  };
};
const lanes = (test = (_: DrawnNote) => true) => {
  return (note: DrawnNote) => {
    return note.lane !== 0 && test(note);
  };
};
/** Missed notes give no light. */
const alive = (test: (note: DrawnNote) => boolean) => (note: DrawnNote) => !note.isGray && test(note);

const dome = () => {
  return lathe([
    [0.43, 0.09],
    [0.42, 0.13],
    [0.36, 0.19],
    [0.27, 0.23],
    [0.24, 0.23],
  ]);
};
const base = () => {
  return lathe([
    [0, 0],
    [0.45, 0],
    [0.475, 0.04],
    [0.46, 0.09],
    [0.42, 0.1],
  ]);
};
const collar = () => {
  return lathe([
    [0.25, 0.2],
    [0.24, 0.245],
    [0.17, 0.25],
    [0.16, 0.2],
  ]);
};
const button = (radius: number, bottom = 0.22) => {
  return lathe([
    [radius, bottom],
    [radius - 0.005, bottom + 0.07],
    [radius - 0.05, bottom + 0.105],
    [0, bottom + 0.115],
  ]);
};
function hollowStar(outer: number, inner: number, wall: number) {
  const shape = starShape(outer, inner);
  shape.holes.push(starShape(outer - wall * 1.6, inner - wall * 0.8));
  return shape;
}

/** Star power: the outline shines only at its edge, and a tap is a thin outline around the usual middle. */
function starParts(): Part[] {
  const isLitHopo = alive(starry(isHopo));
  const tapHole = hollowStar(0.48, 0.28, 0.028);
  return [
    { ...starEdge(0.58, 0.34, 0.07, 0.02), tint: "starGlow", isFor: alive(starry()), order: HALO },
    { shape: flat(hollowStar(0.57, 0.33, 0.06), 0.06, 0.03), paint: lit(), tint: "star", isFor: starry() },
    {
      shape: flat(starShape(0.47, 0.25), 0.08, 0.1, 0.035),
      paint: glinting(0.8),
      tint: "lane",
      isFor: starry((note) => isSolid(note) && !isLitHopo(note)),
    },
    { shape: flat(starShape(0.47, 0.25), 0.08, 0.1, 0.035), paint: glinting(0.8, 0.5), tint: "lane", isFor: isLitHopo },
    { shape: flat(tapHole, 0.09, 0.03), paint: glinting(0.8), tint: "lane", isFor: starry(isTap) },
    { shape: collar().translate(0, -0.07, 0), paint: dark(), tint: "plain", isFor: starry(isTap) },
    { shape: button(0.16, 0.15), paint: cap(), tint: "plain", isFor: starry(isTap) },
  ];
}

/** The notes of today, with moving reflections, light from the cap of a HOPO on the note, and a hollow tap. */
function discParts(): Part[] {
  const isLitHopo = alive(isHopo);
  return [
    { shape: base(), paint: white(), tint: "plain", isFor: round(isSolid) },
    { shape: dome(), paint: glinting(0.8), tint: "lane", isFor: round((note) => isSolid(note) && !isLitHopo(note)) },
    { shape: dome(), paint: glinting(0.8, 0.5), tint: "lane", isFor: round(isLitHopo) },
    { shape: collar(), paint: dark(), tint: "plain", isFor: lanes(isStrum) },
    { shape: collar(), paint: dark(), tint: "plain", isFor: round(isTap) },
    { shape: button(0.18), paint: cap(), tint: "plain", isFor: lanes((note) => isSolid(note) && !isLitHopo(note)) },
    { shape: button(0.21, 0.2), paint: lamp(), tint: "plain", isFor: lanes(isLitHopo) },
    { shape: ring(0.44, 0.475, 0, 0.09), paint: white(), tint: "plain", isFor: round(isTap) },
    { shape: ring(0.35, 0.44, 0.02, 0.16), paint: glinting(0.8), tint: "lane", isFor: round(isTap) },
    { shape: ring(0.2, 0.35, 0.04, 0.05), paint: glass(0.12), tint: "lane", isFor: round(isTap), order: CLEAR },
    { shape: button(0.16), paint: cap(), tint: "plain", isFor: round(isTap) },
    ...starParts(),
  ];
}

const missedColor = new THREE.Color(MISSED);
const starColor = new THREE.Color(STAR);
const colors = {
  plain: new THREE.Color("#ffffff"),
  star: starColor,
  starGlow: new THREE.Color(STAR).lerp(new THREE.Color("#000000"), 0.5),
};
function colorOf(tint: Tint, note: DrawnNote) {
  if (note.isGray && (tint === "lane" || tint === "star")) return missedColor;
  return tint === "lane" ? paintOf(note.lane) : colors[tint];
}

/** Open notes stay as they are today (the owner's choice), beside the new version of all others. */
function withOpenOfToday(createOthers: typeof createNotes) {
  return (scene: THREE.Scene): Notes => {
    const open = createNotes(scene);
    const others = createOthers(scene);
    return {
      draw(notes, seconds) {
        open.draw(
          notes.filter(({ lane }) => lane === 0),
          seconds,
        );
        others.draw(
          notes.filter(({ lane }) => lane !== 0),
          seconds,
        );
      },
    };
  };
}

function createVersion(makeParts: () => Part[]) {
  return (scene: THREE.Scene): Notes => {
    const parts = makeParts().map(({ shape, paint, order, ...part }) => {
      return { ...part, mesh: createInstancedPart(scene, shape, paint, order) };
    });
    return {
      draw(notes, seconds) {
        for (const { mesh } of parts) mesh.clear();
        for (const note of notes) {
          if (note.isHit) continue; // Only its sustain is left
          for (const { mesh, isFor, tint } of parts) {
            if (!isFor(note)) continue;
            const turn = note.isStar ? starTurn(isCalm.value ? 0 : seconds) : 0;
            mesh.put(laneX(note.lane), note.z, colorOf(tint, note), turn);
          }
        }
        for (const { mesh } of parts) mesh.finish();
      },
    };
  };
}

export const isCalm = { value: false };
export const versions = {
  today: { name: "Today", createNotes },
  chosen: { name: "Chosen", createNotes: withOpenOfToday(createVersion(discParts)) },
};
export type VersionName = keyof typeof versions;
