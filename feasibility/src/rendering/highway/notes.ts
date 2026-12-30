// The notes that are on their way: one instanced mesh for each of their parts.
import * as THREE from "three";
import type { DrawnNote } from "./highway-state";
import { createInstancedPart } from "./instanced-part";
import { black, flowing, glossy, silver, unlit, white } from "./paints";
import { lathe, slab, starShape, thicken } from "./shapes";
import { laneX, MISSED, paintOf, STAR } from "./theme";

/** Clockwise, seen from above, once in four seconds (docs/vision/visual-direction.md). */
export const starTurn = (seconds: number) => -seconds * (Math.PI / 2);

export type Notes = { draw(notes: readonly DrawnNote[], seconds: number): void };
export function createNotes(scene: THREE.Scene): Notes {
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    return createInstancedPart(scene, geometry, material);
  };
  const border = { depth: 0.05, bottom: 0.03, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 2 };
  const body = { depth: 0.07, bottom: 0.1, bevelSize: 0.03, bevelThickness: 0.06, bevelSegments: 3 };
  const parts = {
    base: part(
      lathe([
        [0, 0],
        [0.45, 0],
        [0.475, 0.04],
        [0.46, 0.09],
        [0.42, 0.1],
      ]),
      white(),
    ),
    dome: part(
      lathe([
        [0.43, 0.09],
        [0.42, 0.13],
        [0.36, 0.19],
        [0.27, 0.23],
        [0.24, 0.23],
      ]),
      glossy(),
    ),
    collar: part(
      lathe([
        [0.25, 0.22],
        [0.24, 0.245],
        [0.17, 0.25],
        [0.16, 0.22],
      ]),
      black(),
    ),
    cap: part(
      lathe([
        [0.18, 0.22],
        [0.175, 0.29],
        [0.13, 0.325],
        [0, 0.335],
      ]),
      silver(),
    ),
    star: part(thicken(starShape(0.47, 0.25), body), glossy()),
    border: part(thicken(starShape(0.56, 0.32), border), unlit()),
    // Open notes: a white base, a black line if they need a strum, the colored top, and a bright line if not
    barBase: part(slab({ width: 4.74, depth: 0.03, across: 0.38, radius: 0.18 }), white()),
    barLine: part(slab({ width: 4.66, depth: 0.03, across: 0.3, radius: 0.14, bottom: 0.045 }), black()),
    barTop: part(slab({ width: 4.56, depth: 0.05, across: 0.19, radius: 0.09, bottom: 0.065 }), glossy()),
    barFlow: part(slab({ width: 4.56, depth: 0.05, across: 0.19, radius: 0.09, bottom: 0.065 }), flowing()),
    barCore: part(slab({ width: 4.4, depth: 0.01, across: 0.03, radius: 0.014, bottom: 0.135 }), unlit()),
  };
  const plain = new THREE.Color("#ffffff");
  const bright = new THREE.Color(1.7, 1.7, 1.7);
  const starColor = new THREE.Color(STAR);
  const missedColor = new THREE.Color(MISSED);
  const tapColor = new THREE.Color("#101212");

  function putOpen({ z, type, isGray, isStar }: DrawnNote) {
    const isFlowing = isStar && !isGray;
    parts.barBase.put(0, z, isFlowing ? starColor : plain);
    if (type === "strum") parts.barLine.put(0, z, plain);
    if (isFlowing) parts.barFlow.put(0, z, plain);
    else parts.barTop.put(0, z, isGray ? missedColor : paintOf(0));
    if (type !== "strum" && !isGray) parts.barCore.put(0, z, type === "tap" ? tapColor : bright);
  }
  function put(note: DrawnNote, seconds: number) {
    const { lane, z, type, isGray, isStar } = note;
    const x = laneX(lane);
    const color = isGray ? missedColor : paintOf(lane);
    if (isStar) {
      const turn = starTurn(seconds);
      parts.border.put(x, z, isGray ? missedColor : starColor, turn);
      parts.star.put(x, z, color, turn);
    } else {
      parts.base.put(x, z, plain);
      parts.dome.put(x, z, color);
    }
    if (type === "strum") parts.collar.put(x, z, plain);
    parts.cap.put(x, z, type === "tap" ? tapColor : type === "strum" || isGray ? plain : bright);
  }

  return {
    draw(notes: readonly DrawnNote[], seconds: number) {
      for (const each of Object.values(parts)) each.clear();
      for (const note of notes) {
        if (note.isHit) continue; // Only its sustain is left
        if (note.lane === 0) putOpen(note);
        else put(note, seconds);
      }
      for (const each of Object.values(parts)) each.finish();
    },
  };
}
