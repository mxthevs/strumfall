// Black and silver, the owner's choice (docs/vision/visual-direction.md). Fret colors never change, because players rely
// on them.
import * as THREE from "three";
import type { Fret } from "../../../../src/chart/chart";

/** The color of open notes belongs to none of the frets. */
export const open = "#b12cff";
/** By lane: open notes, and then green to orange. */
export const laneColors = [open, "#1fc04f", "#e5302d", "#f4cd1a", "#2d7bf0", "#ff8518"];
export const lamps = ["#ffffff", "#aebbc2"] as const;
export const star = "#4fc8ff";
export const missed = "#3a3f3f";

export const frets = [1, 2, 3, 4, 5] as const;
/** The middle of a lane. Open notes lie over all of them. */
export const laneX = (lane: Fret) => (lane === 0 ? 0 : lane - 3);

const paints = laneColors.map((color) => new THREE.Color(color));
const openPaint = new THREE.Color(open);
export const paintOf = (lane: Fret) => paints[lane] ?? openPaint;

/** A round shape from its outline, as pairs of radius and height. */
export function lathe(points: readonly (readonly [number, number])[], segments = 40) {
  return new THREE.LatheGeometry(
    points.map(([radius, height]) => new THREE.Vector2(radius, height)),
    segments,
  );
}
