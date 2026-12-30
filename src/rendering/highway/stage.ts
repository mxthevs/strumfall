// The stage behind the neck: lights and a crowd, in flat space of 16 by 9. It stays gray, so that it does not compete
// with the notes.
import * as THREE from "three";
import type { GraphicsLevel } from "../../settings/graphics-levels";
import { drawnTexture } from "./drawn-texture";
import { FLAT_VERTEX, frameValues, NOISE } from "./shaders";
import { LAMPS } from "./theme";

const WIDE = 2048; // Of a row of the crowd
const HIGH = 256;

function picture(draw: (pen: CanvasRenderingContext2D) => void) {
  const texture = drawnTexture(WIDE, HIGH, draw);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
/** Always the same numbers, so that the crowd looks the same in every song. */
function numbers(seed: number) {
  let last = seed;
  return () => {
    last = (last * 16807) % 2147483647;
    return last / 2147483647;
  };
}
const heads = (seed: number) => {
  return picture((pen) => {
    const next = numbers(seed);
    pen.fillStyle = "#fff";
    for (let x = -20; x < WIDE + 20; x += 40 + next() * 22) {
      const y = 62 + next() * 50;
      const radius = 17 + next() * 7;
      pen.beginPath();
      pen.ellipse(x, y, radius, radius * 1.2, 0, 0, 7);
      pen.fill();
      pen.beginPath();
      pen.roundRect(x - radius * 1.9, y + radius * 1.1, radius * 3.8, 260, radius * 1.4);
      pen.fill();
    }
  });
};
const arms = (seed: number) => {
  return picture((pen) => {
    const next = numbers(seed);
    pen.strokeStyle = "#fff";
    pen.lineCap = "round";
    for (let x = 10; x < WIDE - 8; x += 44 + next() * 60) {
      const top = 20 + next() * 70;
      const lean = (next() - 0.5) * 40;
      const hand = x + lean * 0.6;
      pen.lineWidth = 13;
      pen.beginPath();
      pen.moveTo(x, HIGH);
      pen.quadraticCurveTo(x + lean, 160, hand, top + 16);
      pen.stroke();
      pen.lineWidth = 17;
      pen.beginPath();
      pen.moveTo(hand, top + 12);
      pen.lineTo(hand, top);
      pen.stroke();
    }
  });
};

const BACKGROUND = `
vec3 background(vec2 p) {
  return vec3(0.006 + 0.012 * smoothstep(0.2, 0.9, p.y));
}
vec3 withDeck(vec3 c, vec2 p) {
  return mix(c, c * 0.3 + vec3(0.009), smoothstep(0.475, 0.47, p.y));
}`;
/** For the lowest level. */
const DARK = `
varying vec2 p;
${BACKGROUND}
void main() {
  gl_FragColor = vec4(withDeck(background(p), p), 1.0);
}`;
const LIGHTS = `
varying vec2 p;
uniform float motion, beat;
uniform vec3 lampA, lampB;
${NOISE}
${BACKGROUND}
float beam(vec2 q, float x, float aim) {
  vec2 d = q - vec2(x, 1.04);
  float along = -d.y;
  float off = abs(d.x - aim * along * 0.5625);
  float w = 0.006 + along * 0.075;
  return smoothstep(w, w * 0.15, off) * smoothstep(1.1, 0.0, along) * step(0.0, along);
}
void main() {
  vec3 c = background(p);
  float haze = length((p - vec2(0.5, 0.62)) * vec2(1.5, 1.9));
  c += vec3(0.05) * exp(-haze * haze * 3.0) * (1.0 + beat * 0.3);
  for (int i = 0; i < 6; i++) {
    float f = float(i);
    float swing = sin(motion * 0.35 + f * 1.7);
    float b = beam(p, 0.07 + f * 0.172, swing * 0.75 + (2.5 - f) * 0.22);
    c += (mod(f, 2.0) < 0.5 ? lampA : lampB) * b * (0.13 + 0.07 * beat);
  }
  c += (noise(p * vec2(5.0, 3.0) + motion * 0.08) - 0.5) * 0.012;
  gl_FragColor = vec4(max(withDeck(c, p), 0.0), 1.0);
}`;

export function createStage() {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 16, 9, 0, -10, 10);
  const place = (mesh: THREE.Mesh, y: number, z: number) => {
    mesh.position.set(8, y, z);
    scene.add(mesh);
    return mesh;
  };
  const createWall = (uniforms: THREE.Uniforms, fragmentShader: string) => {
    const paint = new THREE.ShaderMaterial({ uniforms, depthWrite: false, vertexShader: FLAT_VERTEX, fragmentShader });
    return place(new THREE.Mesh(new THREE.PlaneGeometry(16, 9), paint), 4.5, -5);
  };
  const dark = createWall({}, DARK);
  const lampA = { value: new THREE.Color(LAMPS[0]) };
  const lampB = { value: new THREE.Color(LAMPS[1]) };
  const lights = createWall({ ...frameValues, lampA, lampB }, LIGHTS);

  const rows = [
    { seed: 3, y: 2.9, color: "#262626", size: 1.02 },
    { seed: 8, y: 1.75, color: "#0d0d0d", size: 1.15 },
  ].map(({ seed, y, color, size }, i) => {
    const row = (map: THREE.Texture, z: number) => {
      const material = new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false });
      return place(new THREE.Mesh(new THREE.PlaneGeometry(16.6 * size, 2.05 * size), material), y, z);
    };
    return { arms: row(arms(seed + 1), i - 3), heads: row(heads(seed), i - 2.9), y };
  });
  const front = place(
    new THREE.Mesh(new THREE.PlaneGeometry(16, 1.4), new THREE.MeshBasicMaterial({ color: "#0d0d0d" })),
    0.4,
    -0.5,
  );
  const show = [lights, front, ...rows.flatMap((row) => [row.arms, row.heads])];

  return {
    scene,
    camera,
    setLevel(level: GraphicsLevel) {
      dark.visible = level === "low";
      for (const mesh of show) mesh.visible = level !== "low";
    },
    move(seconds: number) {
      for (const [i, row] of rows.entries()) {
        const hop = Math.abs(Math.sin(seconds * Math.PI + i)) * 0.1;
        row.heads.position.y = row.y + hop;
        row.arms.position.y = row.y + 0.1 + hop * 1.8;
        row.heads.position.x = 8 + Math.sin(seconds * 0.9 + i * 2) * 0.06;
      }
    },
  };
}
