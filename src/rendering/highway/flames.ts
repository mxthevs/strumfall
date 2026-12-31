// Flames on the frets, and a low one over all lanes for open notes.
import * as THREE from "three";
import type { Fret } from "../../chart/chart";
import { FRETS } from "../../chart/chart";
import type { HighwayState } from "./highway-state";
import { laneX } from "./lanes";
import { FLAT_VERTEX, frameValues, NOISE } from "./shaders";
import { paintOf } from "./theme";

const HELD_POWER = 0.95; // While a sustain is played
const LOW_POWER = 0.6; // Of the flames of an open note
const LOW_HELD_POWER = 0.5;

const FLAME = `
varying vec2 p;
uniform float motion, power, seed;
uniform vec3 color;
${NOISE}
void main() {
  vec2 q = vec2((p.x - 0.5) * 2.0, p.y);
  float n = noise(vec2(q.x * 3.0 + seed, q.y * 3.2 - motion * 4.5)) * 0.65;
  n += noise(vec2(q.x * 7.0 - seed, q.y * 7.0 - motion * 8.0)) * 0.35;
  float w = 0.52 * (1.0 - q.y) * (0.35 + n) * smoothstep(-0.12, 0.03, q.y);
  float f = smoothstep(w, w * 0.2, abs(q.x + (n - 0.5) * 0.35 * q.y)) * smoothstep(1.0, 0.25, q.y + (1.0 - n) * 0.45);
  vec3 c = mix(color, vec3(1.0, 0.93, 0.75), smoothstep(0.45, 1.0, f * (1.1 - q.y)));
  gl_FragColor = vec4(c * f * power * 1.15, 1.0);
}`;
const LOW_FLAME = `
varying vec2 p;
uniform float motion, power;
uniform vec3 color;
${NOISE}
void main() {
  float x = (p.x - 0.5) * 5.4;
  float y = (p.y - 0.1) * 1.5;
  float n = noise(vec2(x * 2.2, y * 3.0 - motion * 4.0)) * 0.65 + noise(vec2(x * 5.5, y * 6.0 - motion * 7.5)) * 0.35;
  float f = smoothstep(0.18 + n * 0.85, 0.0, y) * smoothstep(-0.1, 0.04, y) * smoothstep(2.6, 2.2, abs(x));
  vec3 c = mix(color, vec3(1.0, 0.95, 1.0), smoothstep(0.8, 1.0, f) * 0.45);
  gl_FragColor = vec4(c * f * f * power * 0.75, 1.0);
}`;

function createFire(scene: THREE.Scene, geometry: THREE.BufferGeometry, fragmentShader: string, lane: Fret) {
  const uniforms = {
    motion: frameValues.motion,
    power: { value: 0 },
    seed: { value: lane * 7.3 },
    color: { value: new THREE.Color() },
  };
  const paint = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: FLAT_VERTEX,
    fragmentShader,
  });
  const mesh = new THREE.Mesh(geometry, paint);
  mesh.position.y = 0.1;
  mesh.renderOrder = 4;
  mesh.visible = false;
  scene.add(mesh);
  return {
    mesh,
    light(power: number, color: THREE.Color) {
      mesh.visible = power > 0.01;
      uniforms.power.value = power;
      uniforms.color.value.copy(color);
    },
  };
}

export function createFlames(scene: THREE.Scene) {
  const upright = new THREE.PlaneGeometry(1.7, 2.3).translate(0, 0.95, 0);
  const wide = new THREE.PlaneGeometry(5.4, 1.5).translate(0, 0.6, 0);
  const low = createFire(scene, wide, LOW_FLAME, 0);
  const fires = FRETS.map((lane) => ({ lane, ...createFire(scene, upright, FLAME, lane) }));
  return {
    /** `lifted` is how far each fret is up, from 0 to 1. */
    draw({ flames, burning }: HighwayState, isMirrored: boolean, lifted: readonly number[]) {
      for (const [i, { lane, mesh, light }] of fires.entries()) {
        const { power, isOpen } = flames[lane] ?? { power: 0, isOpen: false };
        const isBurning = burning[lane] ?? false;
        mesh.position.x = laneX(lane, isMirrored);
        mesh.position.y = 0.12 + 0.2 * (lifted[i] ?? 0);
        light(Math.max(power, isBurning ? HELD_POWER : 0), paintOf(isOpen && !isBurning ? 0 : lane));
      }
      low.light(Math.max((flames[0]?.power ?? 0) * LOW_POWER, burning[0] ? LOW_HELD_POWER : 0), paintOf(0));
    },
  };
}
