// Sparks that fly from a hit, and from a sustain while it is played.
import * as THREE from "three";
import type { Fret, Note } from "../../chart/chart";
import { FRETS } from "../../chart/chart";
import { drawnTexture } from "./drawn-texture";
import type { HighwayState } from "./highway-state";
import { laneX } from "./lanes";
import { paintOf } from "./theme";

const MOST = 500; // At once. The oldest ones go first
const FOR_HIT = 9;
const FOR_SUSTAIN = 14;
const FOR_BURNING = 2;
const BURNING_PER_SECOND = 40; // How often a played sustain gives some
const GRAVITY = 11;
const OUT_OF_SIGHT = -99;
const LANES = [0, ...FRETS] as const;

function dot() {
  return drawnTexture(32, 32, (pen) => {
    const light = pen.createRadialGradient(16, 16, 0, 16, 16, 16);
    light.addColorStop(0, "#fff");
    light.addColorStop(0.45, "#fff");
    light.addColorStop(1, "#000");
    pen.fillStyle = light;
    pen.fillRect(0, 0, 32, 32);
  });
}

export function createSparks(scene: THREE.Scene) {
  const places = new Float32Array(MOST * 3).fill(OUT_OF_SIGHT);
  const colors = new Float32Array(MOST * 3);
  const speeds = new Float32Array(MOST * 3);
  const secondsLeft = new Float32Array(MOST);
  const position = new THREE.BufferAttribute(places, 3);
  const color = new THREE.BufferAttribute(colors, 3);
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

  function burst(lane: Fret, isMirrored: boolean, count: number) {
    const { r, g, b } = paintOf(lane);
    for (let i = 0; i < count; i++) {
      const spark = next++ % MOST;
      const angle = Math.random() * 2 * Math.PI;
      const push = 0.8 + Math.random() * 2.2;
      const x = lane === 0 ? (Math.random() - 0.5) * 4.8 : laneX(lane, isMirrored);
      places.set([x, 0.25, 0], spark * 3);
      speeds.set([Math.cos(angle) * push, 2.2 + Math.random() * 4, Math.sin(angle) * push], spark * 3);
      colors.set([r * 2.2 + 0.4, g * 2.2 + 0.4, b * 2.2 + 0.4], spark * 3);
      secondsLeft[spark] = 0.35 + Math.random() * 0.45;
    }
  }
  function moveOne(spark: number, step: number) {
    const left = secondsLeft[spark] ?? 0;
    if (left <= 0) return;
    secondsLeft[spark] = left - step;
    const at = spark * 3;
    speeds[at + 1] = (speeds[at + 1] ?? 0) - GRAVITY * step;
    for (let i = at; i < at + 3; i++) {
      places[i] = (places[i] ?? 0) + (speeds[i] ?? 0) * step;
      colors[i] = (colors[i] ?? 0) * (1 - step * 2);
    }
    if (left <= step) places[at + 1] = OUT_OF_SIGHT;
  }

  return {
    forget() {
      secondsLeft.fill(0);
      places.fill(OUT_OF_SIGHT);
      position.needsUpdate = true; // Also if none are drawn from now on
    },
    fly({ seconds, frets }: Note, isMirrored: boolean) {
      for (const { fret, end } of frets) burst(fret, isMirrored, end.seconds > seconds ? FOR_SUSTAIN : FOR_HIT);
    },
    /** Moves all of them on by `step` seconds. */
    draw({ burning }: HighwayState, isMirrored: boolean, step: number) {
      for (const lane of LANES) {
        if (burning[lane] && Math.random() < step * BURNING_PER_SECOND) burst(lane, isMirrored, FOR_BURNING);
      }
      for (let spark = 0; spark < MOST; spark++) moveOne(spark, step);
      position.needsUpdate = true;
      color.needsUpdate = true;
    },
  };
}
