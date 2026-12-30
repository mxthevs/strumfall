// Sustains: glossy tubes for the frets, and a clear band with bright edges for open notes, so that notes on top of it
// stay readable.
import * as THREE from "three";
import type { DrawnNote } from "./highway-state";
import { FADE_IN } from "./shaders";
import { laneX, MISSED, paintOf } from "./theme";

const MOST_TUBES = 28;
const MOST_BANDS = 6;
const SHORTEST = 0.05; // In lanes
const MISSED_COLOR = new THREE.Color(MISSED);

const VERTEX = `
varying vec2 p;
varying float z;
void main() {
  p = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  z = w.z;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const VALUES = `
varying vec2 p;
varying float z;
uniform vec3 color;
uniform float held, size, dead;`;
const TUBE = `${VALUES}
void main() {
  float x = (p.x - 0.5) * 2.0;
  // The end is round: it narrows like a half circle
  float rest = (1.0 - p.y) * size;
  float cap = sqrt(max(0.0, 1.0 - pow(1.0 - min(rest / 0.45, 1.0), 2.0)));
  float body = 0.3 * cap + 0.0001;
  float r = abs(x) / body;
  float soft = clamp(fwidth(x) / body, 0.07, 0.9);
  float inside = smoothstep(1.0 + soft * 0.6, 1.0 - soft * 0.6, r);
  float round = sqrt(max(0.0, 1.0 - r * r));
  vec3 c = color * (0.12 + 0.75 * round) * inside;
  c += vec3(1.0) * pow(max(0.0, 1.0 - abs(x + body * 0.3) / (body * 0.3)), 3.0) * 0.35 * inside;
  c += color * held * (inside * 0.7 + 0.22 * exp(-abs(x) * 4.5) * cap);
  c += vec3(1.0) * held * 0.5 * smoothstep(0.45, 0.0, r);
  c *= mix(1.0, 0.22, dead);
  float edge = smoothstep(1.0, 0.75, abs(x));
  float alpha = clamp(inside + max(c.r, max(c.g, c.b)) * edge, 0.0, 1.0);
  gl_FragColor = vec4(c * mix(edge, 1.0, inside), alpha) * ${FADE_IN};
}`;
const BAND = `${VALUES}
void main() {
  float x = (p.x - 0.5) * 4.4;
  float rest = (1.0 - p.y) * size;
  float wide = 1.42;
  float body = 0.085;
  float aa = fwidth(x);
  // One outline with a round far end
  vec2 q = vec2(abs(x) - wide + 0.8, max(0.8 - rest, 0.0));
  float outline = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.8;
  float d = abs(outline + body);
  float edge = smoothstep(body + aa, body - aa * 0.5, d);
  float inside = smoothstep(aa, -aa, outline);
  float near = exp(-d * 5.0);
  float round = sqrt(max(0.0, 1.0 - pow(min(d / body, 1.0), 2.0)));
  vec3 c = color * (edge * (0.35 + 0.6 * round) + inside * (0.05 + 0.16 * near) * (1.0 + held));
  c += color * held * (edge * 0.7 + near * 0.12 * inside) + vec3(1.0) * held * edge * 0.35 * round;
  c *= mix(1.0, 0.22, dead);
  float alpha = clamp(edge + inside * 0.34 + max(c.r, max(c.g, c.b)) * 0.5, 0.0, 1.0);
  gl_FragColor = vec4(c, alpha) * ${FADE_IN};
}`;

type Kind = { most: number; fragmentShader: string; order: number; width: number; height: number };
/** Each sustain needs its own values, so there is one mesh for each of them. */
function createKind(scene: THREE.Scene, { most, fragmentShader, order, width, height }: Kind) {
  const ribbon = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
  const meshes = Array.from({ length: most }, () => {
    const uniforms = {
      color: { value: new THREE.Color() },
      held: { value: 0 },
      size: { value: 1 },
      dead: { value: 0 },
    };
    const paint = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: VERTEX,
      fragmentShader,
    });
    const mesh = new THREE.Mesh(ribbon, paint);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  });
  let used = 0;
  return {
    clear() {
      used = 0;
      for (const mesh of meshes) mesh.visible = false;
    },
    put({ lane, z, length, isHit, isGray }: DrawnNote, isBurning: boolean) {
      const mesh = meshes[used++];
      if (!mesh) return; // More at once than any hand can hold: the farthest are left out
      const { color, held, size, dead } = mesh.material.uniforms;
      mesh.visible = true;
      mesh.position.set(laneX(lane), height, z);
      mesh.scale.set(width, 1, length);
      color.value.copy(isGray ? MISSED_COLOR : paintOf(lane));
      held.value = Number(isHit && isBurning);
      size.value = length;
      dead.value = Number(isGray);
    },
  };
}

export function createSustains(scene: THREE.Scene) {
  const tubes = createKind(scene, { most: MOST_TUBES, fragmentShader: TUBE, order: 1, width: 1, height: 0.07 });
  const bands = createKind(scene, { most: MOST_BANDS, fragmentShader: BAND, order: 0.5, width: 4.4, height: 0.05 });
  return {
    draw(notes: readonly DrawnNote[], burning: readonly boolean[]) {
      tubes.clear();
      bands.clear();
      for (const note of notes) {
        if (note.length <= SHORTEST) continue;
        (note.lane === 0 ? bands : tubes).put(note, burning[note.lane] ?? false);
      }
    },
  };
}
