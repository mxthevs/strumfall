// The neck with its pattern, the strings, the rails, the strikeline, and the lines of beats and bars.
import * as THREE from "three";
import { FAR_END, type HighwayState, NEAR_END } from "./highway-state";
import { plain } from "./paints";
import { FADE_IN, frameValues, NOISE } from "./shaders";

const MOST_BEATS = 64;
const LENGTH = FAR_END + NEAR_END;
const MIDDLE = (NEAR_END - FAR_END) / 2;

const VERTEX = `
varying vec2 p;
void main() {
  p = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FRAGMENT = `
varying vec2 p;
uniform float travel;
float aa;
${NOISE}
float line(float d, float w) {
  float f = fwidth(d);
  return smoothstep(w + f, w - f * 0.2, abs(d));
}
float cut(float d, float w) {
  return smoothstep(w + aa, w - aa, abs(d));
}
float blade(vec2 q, vec2 c, float r, float from, float span, float w) {
  vec2 v = q - c;
  float t = mod(atan(v.y, v.x) - from, 6.2832) / span;
  if (t >= 1.0) return 0.0;
  return cut(length(v) - r, w * sin(3.1416 * t) + 0.004) * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.88, t);
}
// 1 inside of a groove of the pattern, and 0 outside
float groove(vec2 g) {
  vec2 q = vec2(abs(g.x), mod(g.y, 7.0) - 3.5);
  float m = blade(q, vec2(2.0, 0.9), 1.7, 2.1, 2.1, 0.1);
  m = max(m, blade(q, vec2(2.3, -1.1), 1.35, 1.8, 2.2, 0.085));
  m = max(m, blade(q, vec2(-0.35, 2.1), 1.5, -0.9, 2.0, 0.09));
  m = max(m, blade(q, vec2(0.2, -2.5), 1.25, -0.3, 2.1, 0.08));
  m = max(m, blade(q, vec2(1.5, 2.6), 0.62, 0.6, 3.6, 0.06));
  m = max(m, blade(q, vec2(1.45, -0.35), 0.5, 3.4, 3.4, 0.05));
  return max(m, cut(q.x, max(0.0, 0.11 * (1.0 - abs(q.y) / 2.2))) * step(abs(q.y), 2.2));
}
void main() {
  vec2 g = vec2(p.x, p.y - travel);
  float z = p.y;
  aa = max(0.006, fwidth(p.y) * 0.6);
  float grain = 0.88 + 0.24 * noise(vec2(p.x * 22.0, g.y * 1.3));
  vec3 c = mix(vec3(0.011), vec3(0.026), smoothstep(2.6, 0.0, abs(p.x))) * grain;
  // Notched: the groove is gray, one edge catches the light, and the other is in shadow
  float near = smoothstep(0.22, 0.05, aa);
  float edge = groove(g + vec2(0.022, 0.03)) - groove(g - vec2(0.022, 0.03));
  c = mix(c, vec3(0.036) * grain, groove(g) * near);
  c = max(c + vec3(0.055) * edge * near, vec3(0.003));
  for (int i = 0; i < 5; i++) c += vec3(0.15) * line(p.x - float(i) + 2.0, 0.016);
  gl_FragColor = vec4(c, ${FADE_IN} * smoothstep(2.56, 2.53, abs(p.x)));
}`;

function createBoard() {
  const flat = new THREE.PlaneGeometry(5.1, LENGTH).rotateX(-Math.PI / 2).translate(0, 0, MIDDLE);
  const paint = new THREE.ShaderMaterial({
    uniforms: frameValues,
    transparent: true,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  const board = new THREE.Mesh(flat, paint);
  board.renderOrder = -1; // Below everything else that is transparent
  return board;
}
function createRails() {
  const steel = plain(new THREE.MeshStandardMaterial({ color: "#cdd3d2", metalness: 1, roughness: 0.28 }));
  return [-1, 1].map((side) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, LENGTH), steel);
    rail.position.set(side * 2.6, 0.04, MIDDLE);
    return rail;
  });
}
/** Its middle is at 0, exactly below the frets. */
function createStrikeline() {
  const metal = new THREE.MeshStandardMaterial({ color: "#9aa3a1", metalness: 1, roughness: 0.38 });
  const strikeline = new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.05, 0.4), metal);
  strikeline.position.y = 0.02;
  return strikeline;
}

export function createNeck(scene: THREE.Scene) {
  scene.add(createBoard(), ...createRails(), createStrikeline());

  const bar = new THREE.PlaneGeometry(5.05, 0.09).rotateX(-Math.PI / 2);
  const lines = new THREE.InstancedMesh(bar, plain(new THREE.MeshBasicMaterial({ depthWrite: false })), MOST_BEATS);
  lines.frustumCulled = false;
  lines.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const matrix = new THREE.Matrix4();
  const barColor = new THREE.Color(0.34, 0.34, 0.34);
  const beatColor = new THREE.Color(0.1, 0.1, 0.1);
  lines.setColorAt(0, barColor);
  scene.add(lines);

  return {
    draw(beats: HighwayState["beats"]) {
      lines.count = Math.min(MOST_BEATS, beats.length);
      for (const [i, { z, isBar }] of beats.entries()) {
        if (i >= MOST_BEATS) break;
        lines.setMatrixAt(i, matrix.makeScale(1, 1, isBar ? 1 : 0.5).setPosition(0, 0.006, z));
        lines.setColorAt(i, isBar ? barColor : beatColor);
      }
      lines.instanceMatrix.needsUpdate = true;
      if (lines.instanceColor) lines.instanceColor.needsUpdate = true;
    },
  };
}
