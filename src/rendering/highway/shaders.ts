// Pieces that several of our shaders share.
import { FAR_END } from "./highway-state";

/**
 * Values that many shaders read. They are set once for each frame. `motion` is the time for all that moves only for its
 * looks, in seconds. With reduced motion, it and `beat` stay at 0.
 */
export const frameValues = { motion: { value: 0 }, travel: { value: 0 }, beat: { value: 0 } };

export const NOISE = `
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
    f.y
  );
}`;

/** For flat shapes: the place on the shape, from 0 to 1. */
export const FLAT_VERTEX = `
varying vec2 p;
void main() {
  p = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** The neck and everything on it appear out of the dark. In a shader, z is the place on the neck. */
export const FADE_IN = `smoothstep(${(-FAR_END).toFixed(1)}, ${(13 - FAR_END).toFixed(1)}, z)`;
