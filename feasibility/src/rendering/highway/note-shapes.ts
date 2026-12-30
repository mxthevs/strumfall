// The shapes of notes on a fret. All of them are ours, and lie around the middle of their lane.
import { lathe, starShape } from "./shapes";

/** The white edge of a round note. */
export const discBase = () => {
  return lathe([
    [0, 0],
    [0.45, 0],
    [0.475, 0.04],
    [0.46, 0.09],
    [0.42, 0.1],
  ]);
};
/** The colored top of a round note. */
export const dome = () => {
  return lathe([
    [0.43, 0.09],
    [0.42, 0.13],
    [0.36, 0.19],
    [0.27, 0.23],
    [0.24, 0.23],
  ]);
};
/** The black ring around the cap. */
export const collar = () => {
  return lathe([
    [0.25, 0.2],
    [0.24, 0.245],
    [0.17, 0.25],
    [0.16, 0.2],
  ]);
};
export const cap = (radius: number, bottom: number) => {
  return lathe([
    [radius, bottom],
    [radius - 0.005, bottom + 0.07],
    [radius - 0.05, bottom + 0.105],
    [0, bottom + 0.115],
  ]);
};
/** A round band between two radii, with soft edges. */
export function ring(inner: number, outer: number, bottom: number, top: number) {
  const soft = Math.min(0.02, (outer - inner) / 3);
  return lathe([
    [inner, bottom],
    [outer, bottom],
    [outer, top - soft],
    [outer - soft, top],
    [inner + soft, top],
    [inner, top - soft],
    [inner, bottom],
  ]);
}
export function hollowStar(outer: number, inner: number, wall: number) {
  const shape = starShape(outer, inner);
  shape.holes.push(starShape(outer - wall * 1.6, inner - wall * 0.8));
  return shape;
}
