// What a hit sets off: flames on the frets, a low flame over all lanes for open notes, and sparks.
import * as THREE from "three";
import type { Fret } from "../../../../src/chart/chart";
import type { HighwayState } from "../highway-state";
import { flatVertex, noise, shared } from "./shaders";
import { frets, laneX, paintOf } from "./theme";

const sparkCount = 500;
const heldPower = 0.95; // Of the flames while a sustain is played

const flame = `
varying vec2 p;
uniform float time, power, seed;
uniform vec3 color;
${noise}
void main() {
  vec2 q = vec2((p.x - 0.5) * 2.0, p.y);
  float n = noise(vec2(q.x * 3.0 + seed, q.y * 3.2 - time * 4.5)) * 0.65;
  n += noise(vec2(q.x * 7.0 - seed, q.y * 7.0 - time * 8.0)) * 0.35;
  float w = 0.52 * (1.0 - q.y) * (0.35 + n) * smoothstep(-0.12, 0.03, q.y);
  float f = smoothstep(w, w * 0.2, abs(q.x + (n - 0.5) * 0.35 * q.y)) * smoothstep(1.0, 0.25, q.y + (1.0 - n) * 0.45);
  vec3 c = mix(color, vec3(1.0, 0.93, 0.75), smoothstep(0.45, 1.0, f * (1.1 - q.y)));
  gl_FragColor = vec4(c * f * power * 1.15, 1.0);
}`;
const lowFlame = `
varying vec2 p;
uniform float time, power;
uniform vec3 color;
${noise}
void main() {
  float x = (p.x - 0.5) * 5.4;
  float y = (p.y - 0.1) * 1.5;
  float n = noise(vec2(x * 2.2, y * 3.0 - time * 4.0)) * 0.65 + noise(vec2(x * 5.5, y * 6.0 - time * 7.5)) * 0.35;
  float f = smoothstep(0.18 + n * 0.85, 0.0, y) * smoothstep(-0.1, 0.04, y) * smoothstep(2.6, 2.2, abs(x));
  vec3 c = mix(color, vec3(1.0, 0.95, 1.0), smoothstep(0.8, 1.0, f) * 0.45);
  gl_FragColor = vec4(c * f * f * power * 0.75, 1.0);
}`;

function createFire(scene: THREE.Scene, geometry: THREE.BufferGeometry, fragmentShader: string, lane: Fret) {
  const uniforms = {
    time: shared.time,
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
    vertexShader: flatVertex,
    fragmentShader,
  });
  const mesh = new THREE.Mesh(geometry, paint);
  mesh.position.set(laneX(lane), 0.1, 0);
  mesh.renderOrder = 4;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

function dot() {
  const canvas = Object.assign(document.createElement("canvas"), { width: 32, height: 32 });
  const pen = canvas.getContext("2d");
  if (pen) {
    const light = pen.createRadialGradient(16, 16, 0, 16, 16, 16);
    light.addColorStop(0, "#fff");
    light.addColorStop(0.45, "#fff");
    light.addColorStop(1, "#000");
    pen.fillStyle = light;
    pen.fillRect(0, 0, 32, 32);
  }
  return new THREE.CanvasTexture(canvas);
}
function createSparks(scene: THREE.Scene) {
  const where = new Float32Array(sparkCount * 3).fill(-99); // Out of sight
  const shade = new Float32Array(sparkCount * 3);
  const speed = new Float32Array(sparkCount * 3);
  const life = new Float32Array(sparkCount);
  const position = new THREE.BufferAttribute(where, 3);
  const color = new THREE.BufferAttribute(shade, 3);
  const material = new THREE.PointsMaterial({
    size: 0.11,
    map: dot(),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shape = new THREE.BufferGeometry().setAttribute("position", position).setAttribute("color", color);
  const points = new THREE.Points(shape, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  scene.add(points);
  let next = 0;
  return {
    reset() {
      life.fill(0);
      where.fill(-99);
    },
    burst(lane: Fret, count: number) {
      const { r, g, b } = paintOf(lane);
      for (let i = 0; i < count; i++) {
        const spark = next++ % sparkCount;
        const angle = Math.random() * 2 * Math.PI;
        const push = 0.8 + Math.random() * 2.2;
        const x = lane === 0 ? (Math.random() - 0.5) * 4.8 : laneX(lane);
        where.set([x, 0.25, 0], spark * 3);
        speed.set([Math.cos(angle) * push, 2.2 + Math.random() * 4, Math.sin(angle) * push], spark * 3);
        shade.set([r * 2.2 + 0.4, g * 2.2 + 0.4, b * 2.2 + 0.4], spark * 3);
        life[spark] = 0.35 + Math.random() * 0.45;
      }
    },
    move(step: number) {
      for (let spark = 0; spark < sparkCount; spark++) {
        const left = life[spark] ?? 0;
        if (left <= 0) continue;
        life[spark] = left - step;
        const at = spark * 3;
        speed[at + 1] = (speed[at + 1] ?? 0) - 11 * step;
        for (let i = at; i < at + 3; i++) {
          where[i] = (where[i] ?? 0) + (speed[i] ?? 0) * step;
          shade[i] = (shade[i] ?? 0) * (1 - step * 2);
        }
        if (left <= step) where[at + 1] = -99;
      }
      position.needsUpdate = true;
      color.needsUpdate = true;
    },
  };
}

export function createEffects(scene: THREE.Scene) {
  const upright = new THREE.PlaneGeometry(1.7, 2.3).translate(0, 0.95, 0);
  const wide = new THREE.PlaneGeometry(5.4, 1.5).translate(0, 0.6, 0);
  const low = createFire(scene, wide, lowFlame, 0);
  const fires = frets.map((lane) => ({ lane, mesh: createFire(scene, upright, flame, lane) }));
  const sparks = createSparks(scene);

  function light(mesh: typeof low, power: number, color: THREE.Color) {
    mesh.visible = power > 0.01;
    mesh.material.uniforms.power.value = power;
    mesh.material.uniforms.color.value.copy(color);
  }
  return {
    burst: sparks.burst,
    reset: sparks.reset,
    draw({ flames, burning }: HighwayState, lifted: readonly number[], step: number) {
      for (const [i, { lane, mesh }] of fires.entries()) {
        const { power, isOpen } = flames[lane] ?? { power: 0, isOpen: false };
        const isBurning = burning[lane] ?? false;
        mesh.position.y = 0.12 + 0.2 * (lifted[i] ?? 0);
        light(mesh, Math.max(power, isBurning ? heldPower : 0), paintOf(isOpen && !isBurning ? 0 : lane));
      }
      light(low, Math.max((flames[0]?.power ?? 0) * 0.6, burning[0] ? 0.5 : 0), paintOf(0));
      for (const lane of [0, ...frets] as const) if (burning[lane] && Math.random() < step * 40) sparks.burst(lane, 2);
      sparks.move(step);
    },
  };
}
