// Three proposals for the notes of the main preset (docs/vision/visual-direction.md, "Kinds of notes"). Each is a list
// of parts, and says for which notes a part is drawn. All shapes are our own.
import * as THREE from "three";
import { createNotes, createPart, type Notes, slab, starShape, starTurn } from "../../src/rendering/highway/notes";
import { laneX, lathe, missed, paintOf, star } from "../../src/rendering/highway/theme";
import type { DrawnNote } from "../../src/rendering/highway-state";
import { cap, dark, flat, flowing, glass, glinting, halo, lit, motion, ring, sector, white } from "./paints";

type Tint = "lane" | "plain" | "bright" | "star" | "glow" | "starGlow";
type Part = {
  shape: THREE.BufferGeometry;
  paint: THREE.Material;
  tint: Tint;
  isFor: (note: DrawnNote) => boolean;
  /** In turns per second. Stars always turn at their own speed. */
  turns?: number;
  order?: number;
};

const HALO = 2; // Order. After the notes, which hide what is below them, so that the light never covers their color
const CLEAR = 0.2; // Order. Behind the edges of the same note, which are solid

const isStrum = (note: DrawnNote) => note.needsStrum;
const isHopo = (note: DrawnNote) => !note.needsStrum && !note.isTap;
const isTap = (note: DrawnNote) => note.isTap;
const isSolid = (note: DrawnNote) => !note.isTap;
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
const across = (test = (_: DrawnNote) => true) => {
  return (note: DrawnNote) => {
    return note.lane === 0 && test(note);
  };
};
/** Missed notes give no light. */
const alive = (test: (note: DrawnNote) => boolean) => (note: DrawnNote) => !note.isGray && test(note);

const strongHalo = [
  [0, 0.9],
  [0.35, 0.75],
  [0.6, 0.25],
  [1, 0],
] as const;
/** Weak in the middle, so that the note itself stays clear. */
const outerHalo = [
  [0, 0],
  [0.45, 0.05],
  [0.68, 0.5],
  [1, 0],
] as const;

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

/** Star power, the same idea in all versions: a turning star whose outline glows. */
function stars(tapWall: number): Part[] {
  const glow = halo(1.5, 1.5, 0.02, outerHalo);
  return [
    { ...glow, tint: "starGlow", isFor: alive(starry()), order: HALO },
    { shape: flat(hollowStar(0.57, 0.33, 0.06), 0.06, 0.03), paint: lit(), tint: "star", isFor: starry() },
    {
      shape: flat(starShape(0.47, 0.25), 0.08, 0.1, 0.035),
      paint: glinting(0.8),
      tint: "lane",
      isFor: starry(isSolid),
    },
    {
      shape: flat(hollowStar(0.46, 0.26, tapWall), 0.07, 0.1),
      paint: glinting(0.8),
      tint: "lane",
      isFor: starry(isTap),
    },
    {
      shape: flat(starShape(0.4, 0.2), 0.01, 0.08),
      paint: glass(0.12),
      tint: "lane",
      isFor: starry(isTap),
      order: CLEAR,
    },
  ];
}

/** Open notes, the same in all versions, because they are bars and not discs. */
function bars(): Part[] {
  const outline = slab(4.62, 0.05, 0.25, 0.12).translate(0, 0.06, 0);
  const glow = halo(5.6, 1, 0.02, strongHalo);
  const edge = (z: number) => new THREE.BoxGeometry(4.5, 0.07, 0.045).translate(0, 0.09, z);
  const star = (test: (note: DrawnNote) => boolean) => across((note) => note.isStar && !note.isGray && test(note));
  const usual = (test: (note: DrawnNote) => boolean) => across((note) => !(note.isStar && !note.isGray) && test(note));
  const whiteBase = () => slab(4.74, 0.03, 0.38, 0.18);
  return [
    { shape: whiteBase(), paint: white(), tint: "plain", isFor: usual(isSolid) },
    { shape: whiteBase(), paint: lit(), tint: "star", isFor: star(isSolid) },
    { shape: slab(4.66, 0.03, 0.3, 0.14).translate(0, 0.045, 0), paint: dark(), tint: "plain", isFor: across(isStrum) },
    { shape: outline, paint: glinting(0), tint: "lane", isFor: usual(isSolid) },
    {
      shape: slab(4.62, 0.05, 0.25, 0.12).translate(0, 0.06, 0),
      paint: flowing(),
      tint: "plain",
      isFor: star(isSolid),
    },
    {
      shape: slab(4.4, 0.02, 0.07, 0.03).translate(0, 0.14, 0),
      paint: lit(),
      tint: "bright",
      isFor: alive(across(isHopo)),
    },
    { ...glow, tint: "glow", isFor: alive(across(isHopo)), order: HALO },
    {
      shape: slab(4.5, 0.01, 0.3, 0.14).translate(0, 0.03, 0),
      paint: glass(0.15),
      tint: "lane",
      isFor: across(isTap),
      order: CLEAR,
    },
    ...[-0.17, 0.17].flatMap((z): Part[] => {
      return [
        { shape: edge(z), paint: lit(), tint: "lane", isFor: usual(isTap) },
        { shape: edge(z), paint: flowing(), tint: "plain", isFor: star(isTap) },
      ];
    }),
  ];
}

/** A: metal. The notes of today, with moving reflections, a glow around the cap of a HOPO, and a hollow tap. */
function metal(): Part[] {
  return [
    { shape: base(), paint: white(), tint: "plain", isFor: round(isSolid) },
    { shape: dome(), paint: glinting(0.8), tint: "lane", isFor: round(isSolid) },
    { shape: collar(), paint: dark(), tint: "plain", isFor: lanes((note) => !isHopo(note)) },
    { shape: button(0.18), paint: cap(), tint: "plain", isFor: lanes(isSolid) },
    { shape: button(0.21, 0.225), paint: lit(), tint: "bright", isFor: alive(lanes(isHopo)) },
    { ...halo(0.8, 0.8, 0.35, strongHalo), tint: "glow", isFor: alive(lanes(isHopo)), order: HALO },
    { shape: ring(0.44, 0.475, 0, 0.09), paint: white(), tint: "plain", isFor: round(isTap) },
    { shape: ring(0.35, 0.44, 0.02, 0.16), paint: glinting(0.8), tint: "lane", isFor: round(isTap) },
    { shape: ring(0.2, 0.35, 0.04, 0.05), paint: glass(0.12), tint: "lane", isFor: round(isTap), order: CLEAR },
    { shape: button(0.16), paint: cap(), tint: "plain", isFor: lanes(isTap) },
    ...stars(0.07),
  ];
}

/** B: light. The kind is told by where the note shines: nowhere, in a white ring around it, or only in its edge. */
function light(): Part[] {
  const disc = lathe([
    [0.42, 0.02],
    [0.43, 0.1],
    [0.38, 0.17],
    [0.2, 0.2],
    [0, 0.2],
  ]);
  return [
    { shape: ring(0.42, 0.475, 0, 0.1), paint: white(), tint: "plain", isFor: round(isStrum) },
    { shape: disc, paint: glinting(0.6), tint: "lane", isFor: round(isSolid) },
    { shape: collar(), paint: dark(), tint: "plain", isFor: lanes(isStrum) },
    { shape: button(0.18), paint: cap(), tint: "plain", isFor: lanes(isStrum) },
    { shape: ring(0.42, 0.485, 0, 0.13), paint: lit(), tint: "bright", isFor: alive(round(isHopo)) },
    { ...halo(1.4, 1.4, 0.02, outerHalo), tint: "glow", isFor: alive(round(isHopo)), order: HALO },
    { shape: button(0.2, 0.17), paint: lit(), tint: "bright", isFor: alive(lanes(isHopo)) },
    { shape: ring(0.41, 0.475, 0.01, 0.12), paint: lit(), tint: "lane", isFor: round(isTap) },
    { shape: ring(0.0, 0.41, 0.03, 0.04), paint: glass(0.08), tint: "lane", isFor: round(isTap), order: CLEAR },
    { shape: ring(0.13, 0.19, 0.05, 0.12), paint: lit(), tint: "plain", isFor: lanes(isTap) },
    ...stars(0.05),
  ];
}

/** C: machined. The outlines differ, so that the kinds stay apart without any light: whole, small in a ring, or broken. */
function machined(): Part[] {
  const third = (Math.PI * 2) / 3;
  const arcs = [0, 1, 2].map((i) => sector(0.33, 0.46, i * third + 0.16, (i + 1) * third - 0.16));
  const teeth = Array.from({ length: 6 }, (_, i) => sector(0.27, 0.4, (i * third) / 2, (i * third) / 2 + 0.3));
  const body = (radius: number) => {
    return lathe([
      [radius, 0.02],
      [radius, 0.14],
      [radius - 0.03, 0.18],
      [0.2, 0.18],
    ]);
  };
  return [
    { shape: base(), paint: white(), tint: "plain", isFor: round(isStrum) },
    { shape: body(0.43), paint: glinting(0.5), tint: "lane", isFor: round(isStrum) },
    { shape: flat(teeth, 0.03, 0.17), paint: dark(), tint: "plain", isFor: round(isStrum), turns: 0.25 },
    { shape: collar(), paint: dark(), tint: "plain", isFor: lanes(isStrum) },
    { shape: button(0.18), paint: cap(), tint: "plain", isFor: lanes(isStrum) },
    { shape: body(0.34), paint: glinting(0.5), tint: "lane", isFor: round(isHopo) },
    { shape: ring(0.39, 0.475, 0, 0.06), paint: white(), tint: "plain", isFor: round(isHopo) },
    { shape: button(0.23, 0.16), paint: lit(), tint: "bright", isFor: alive(lanes(isHopo)) },
    { ...halo(0.8, 0.8, 0.29, strongHalo), tint: "glow", isFor: alive(lanes(isHopo)), order: HALO },
    { shape: flat(arcs, 0.1, 0.03), paint: glinting(0.5), tint: "lane", isFor: round(isTap), turns: 0.25 },
    { shape: ring(0.0, 0.33, 0.03, 0.04), paint: glass(0.08), tint: "lane", isFor: round(isTap), order: CLEAR },
    { shape: button(0.14, 0.05), paint: cap(), tint: "plain", isFor: lanes(isTap) },
    ...stars(0.09),
  ];
}

const missedColor = new THREE.Color(missed);
const starColor = new THREE.Color(star);
const colors = {
  plain: new THREE.Color("#ffffff"),
  bright: new THREE.Color(1.6, 1.6, 1.6),
  star: starColor,
  glow: new THREE.Color(0.5, 0.52, 0.54),
  starGlow: new THREE.Color(star).lerp(new THREE.Color("#000000"), 0.5),
};
function colorOf(tint: Tint, note: DrawnNote) {
  if (note.isGray && (tint === "lane" || tint === "star")) return missedColor;
  return tint === "lane" ? paintOf(note.lane) : colors[tint];
}

function createVersion(makeParts: () => Part[]) {
  return (scene: THREE.Scene): Notes => {
    const parts = [...makeParts(), ...bars()].map(({ shape, paint, order, ...part }) => {
      return { ...part, mesh: createPart(scene, shape, paint, order) };
    });
    return {
      draw(notes, seconds) {
        motion.value = isCalm.value ? 0 : seconds;
        for (const { mesh } of parts) mesh.clear();
        for (const note of notes) {
          if (note.isHit) continue; // Only its sustain is left
          for (const { mesh, isFor, tint, turns = 0 } of parts) {
            if (!isFor(note)) continue;
            const turn = note.isStar && note.lane !== 0 ? starTurn(motion.value) : -motion.value * turns * Math.PI * 2;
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
  metal: { name: "A: metal", createNotes: createVersion(metal) },
  light: { name: "B: light", createNotes: createVersion(light) },
  machined: { name: "C: machined", createNotes: createVersion(machined) },
};
export type VersionName = keyof typeof versions;
