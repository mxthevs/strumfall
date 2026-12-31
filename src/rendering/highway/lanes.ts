// Where the lanes are. One lane is 1 unit wide, and 0 is the middle of the neck. Everything on the neck is placed by it.
import type { Fret } from "../../chart/chart";

/** The middle of a lane. Mirrored, green is on the right (SPEC-005, F-17). An open note lies over all of them. */
export function laneX(lane: Fret, isMirrored: boolean) {
  if (lane === 0) return 0;
  return isMirrored ? 3 - lane : lane - 3;
}
