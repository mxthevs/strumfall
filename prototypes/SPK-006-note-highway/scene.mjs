// What every renderer draws. Shaders use GLSL ES 1.00, which all three accept unchanged.
export let width = 1920;
export let height = 1080;
export function setSize(newWidth, newHeight) { width = newWidth; height = newHeight; }
export const laneColors = [[0.1, 0.9, 0.25], [0.95, 0.12, 0.12], [0.95, 0.85, 0.1], [0.15, 0.4, 1], [1, 0.5, 0.08]];
export const camera = { fov: 50, near: 0.1, far: 100, position: [0, 3.4, 4.2], target: [0, 0, -7] };
export const length = 40;
const speed = 12;

// Fills positions (x, y, z per note) for a moment of the song, as a game would on every frame
export function placeNotes(positions, time) {
  const count = positions.length / 3;
  const spacing = (length * 5) / count;
  const scroll = (time * speed) % spacing;
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (i % 5) - 2;
    positions[i * 3 + 1] = 0.15;
    positions[i * 3 + 2] = scroll - Math.floor(i / 5) * spacing;
  }
}
export function particleSeeds(count) {
  const seeds = new Float32Array(count * 3);
  let state = 1;
  for (let i = 0; i < seeds.length; i += 1) { state = (state * 48271) % 2147483647; seeds[i] = state / 2147483647; }
  return seeds;
}
export const highwayVertex = `
precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
varying vec2 place;
void main() { place = position.xz; gl_Position = viewProjection * vec4(position, 1.0); }`;
export const highwayFragment = `
precision highp float;
varying vec2 place;
uniform float time;
void main() {
  float lane = abs(fract(place.x) - 0.5);
  float string = smoothstep(0.03, 0.0, lane - 0.0);
  float beat = smoothstep(0.06, 0.0, abs(fract((place.y - time * ${speed.toFixed(1)}) / 6.0) - 0.5) * 6.0);
  float strike = exp(-abs(place.y) * 3.0);
  float haze = 0.5 + 0.5 * sin(place.x * 2.0 + place.y * 0.6 - time * 3.0) * sin(place.y * 0.9 + time);
  vec3 color = vec3(0.015, 0.02, 0.05) + vec3(0.05, 0.02, 0.12) * haze;
  color += vec3(0.25) * string + vec3(0.3, 0.35, 0.5) * beat + vec3(0.3, 0.8, 2.0) * strike;
  color *= smoothstep(-${length.toFixed(1)}, -10.0, place.y);
  gl_FragColor = vec4(color, 1.0);
}`;
export const particleVertex = `
precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
uniform float time;
varying float life;
varying float hue;
void main() {
  life = fract(position.x + time * (0.6 + position.y));
  hue = position.z;
  float angle = position.y * 6.2832;
  float lane = floor(position.z * 5.0) - 2.0;
  float reach = life * (0.4 + position.x);
  vec3 at = vec3(lane + cos(angle) * reach, 2.6 * life - 2.4 * life * life + 0.1, sin(angle) * reach);
  gl_Position = viewProjection * vec4(at, 1.0);
  gl_PointSize = 60.0 * (1.0 - life) / gl_Position.w;
}`;
export const particleFragment = `
precision highp float;
varying float life;
varying float hue;
void main() {
  float edge = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0);
  gl_FragColor = vec4(mix(vec3(2.0, 0.7, 0.15), vec3(0.4, 0.9, 2.0), hue) * edge * edge * (1.0 - life), 1.0);
}`;
