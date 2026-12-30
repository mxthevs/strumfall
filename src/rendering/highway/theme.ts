// Black and silver, the owner's choice (docs/vision/visual-direction.md). Fret colors never change, because players rely
// on them.
import * as THREE from "three";
import type { Fret } from "../../chart/chart";

/** The color of open notes belongs to none of the frets. */
export const OPEN = "#b12cff";
export const STAR = "#4fc8ff";
export const MISSED = "#3a3f3f";
export const LAMPS = ["#ffffff", "#aebbc2"] as const;
/** By lane: open notes, and then green to orange. */
const LANE_COLORS = [OPEN, "#1fc04f", "#e5302d", "#f4cd1a", "#2d7bf0", "#ff8518"];
const LANE_PAINTS = LANE_COLORS.map((color) => new THREE.Color(color));
const OPEN_PAINT = new THREE.Color(OPEN);

export const paintOf = (lane: Fret) => LANE_PAINTS[lane] ?? OPEN_PAINT;
