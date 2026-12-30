// The notes that are on their way: one instanced mesh for each of their parts.
import * as THREE from "three";
import type { DrawnNote } from "../highway-state";
import { fading } from "./shaders";
import { laneX, lathe, missed, paintOf, star } from "./theme";

const most = 200; // Of each part. A denser stretch than eight chords of five notes in every beat loses the farthest
const height = 0.03;
/** Clockwise, seen from above, once in four seconds (docs/vision/visual-direction.md). */
export const starTurn = (seconds: number) => -seconds * (Math.PI / 2);

const dark = () => new THREE.MeshStandardMaterial({ color: "#060707", roughness: 0.6 });
const white = () => new THREE.MeshStandardMaterial({ color: "#eef0ee", roughness: 0.3, metalness: 0.35 });
const paint = () => {
  return new THREE.MeshPhysicalMaterial({
    roughness: 0.35,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.7,
  });
};
export function starShape(outer: number, inner: number) {
  const corners = Array.from({ length: 10 }, (_, i) => {
    const angle = Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 ? inner : outer;
    return new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
  });
  return new THREE.Shape(corners);
}
/** A flat bar with round corners. */
export function slab(width: number, depth: number, across: number, radius: number) {
  const x = width / 2;
  const y = across / 2;
  const shape = new THREE.Shape();
  shape.moveTo(radius - x, -y);
  shape.lineTo(x - radius, -y);
  shape.quadraticCurveTo(x, -y, x, radius - y);
  shape.lineTo(x, y - radius);
  shape.quadraticCurveTo(x, y, x - radius, y);
  shape.lineTo(radius - x, y);
  shape.quadraticCurveTo(-x, y, -x, y - radius);
  shape.lineTo(-x, radius - y);
  shape.quadraticCurveTo(-x, -y, radius - x, -y);
  const bevel = { bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 };
  return new THREE.ExtrudeGeometry(shape, { depth, ...bevel }).rotateX(-Math.PI / 2);
}

/** The material must fade in with the neck. With a higher `order`, the part is drawn over what comes before. */
export function createPart(scene: THREE.Scene, geometry: THREE.BufferGeometry, material: THREE.Material, order = 0) {
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.renderOrder = order;
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color());
  mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  const matrix = new THREE.Matrix4();
  return {
    clear() {
      mesh.count = 0;
    },
    put(x: number, z: number, color: THREE.Color, turn = 0) {
      if (mesh.count >= most) return;
      mesh.setMatrixAt(mesh.count, matrix.makeRotationY(turn).setPosition(x, height, z));
      mesh.setColorAt(mesh.count, color);
      mesh.count++;
    },
    finish() {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}

export type Notes = { draw(notes: readonly DrawnNote[], seconds: number): void };
export function createNotes(scene: THREE.Scene): Notes {
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material, wave = false) => {
    return createPart(scene, geometry, fading(material, wave));
  };
  const border = { depth: 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 2 };
  const body = { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.06, bevelSegments: 3 };
  const flat = (shape: THREE.Shape, options: typeof body, y: number) => {
    return new THREE.ExtrudeGeometry(shape, options).rotateX(-Math.PI / 2).translate(0, y, 0);
  };
  const parts = {
    base: part(
      lathe([
        [0, 0],
        [0.45, 0],
        [0.475, 0.04],
        [0.46, 0.09],
        [0.42, 0.1],
      ]),
      white(),
    ),
    dome: part(
      lathe([
        [0.43, 0.09],
        [0.42, 0.13],
        [0.36, 0.19],
        [0.27, 0.23],
        [0.24, 0.23],
      ]),
      paint(),
    ),
    collar: part(
      lathe([
        [0.25, 0.22],
        [0.24, 0.245],
        [0.17, 0.25],
        [0.16, 0.22],
      ]),
      dark(),
    ),
    cap: part(
      lathe([
        [0.18, 0.22],
        [0.175, 0.29],
        [0.13, 0.325],
        [0, 0.335],
      ]),
      new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.4 }),
    ),
    star: part(flat(starShape(0.47, 0.25), body, 0.1), paint()),
    border: part(flat(starShape(0.56, 0.32), border, 0.03), new THREE.MeshBasicMaterial()),
    // Open notes: a white base, a black line if they need a strum, the colored top, and a bright line if not
    barBase: part(slab(4.74, 0.03, 0.38, 0.18), white()),
    barLine: part(slab(4.66, 0.03, 0.3, 0.14).translate(0, 0.045, 0), dark()),
    barTop: part(slab(4.56, 0.05, 0.19, 0.09).translate(0, 0.065, 0), paint()),
    barFlow: part(slab(4.56, 0.05, 0.19, 0.09).translate(0, 0.065, 0), paint(), true),
    barCore: part(slab(4.4, 0.01, 0.03, 0.014).translate(0, 0.135, 0), new THREE.MeshBasicMaterial()),
  };
  const plain = new THREE.Color("#ffffff");
  const bright = new THREE.Color(1.7, 1.7, 1.7);
  const starColor = new THREE.Color(star);
  const missedColor = new THREE.Color(missed);
  const tapColor = new THREE.Color("#101212");

  function putOpen({ z, needsStrum, isTap, isGray, isStar }: DrawnNote) {
    const isFlowing = isStar && !isGray;
    parts.barBase.put(0, z, isFlowing ? starColor : plain);
    if (needsStrum) parts.barLine.put(0, z, plain);
    if (isFlowing) parts.barFlow.put(0, z, plain);
    else parts.barTop.put(0, z, isGray ? missedColor : paintOf(0));
    if (!needsStrum && !isGray) parts.barCore.put(0, z, isTap ? tapColor : bright);
  }
  function put(note: DrawnNote, seconds: number) {
    const { lane, z, needsStrum, isTap, isGray, isStar } = note;
    const x = laneX(lane);
    const color = isGray ? missedColor : paintOf(lane);
    if (isStar) {
      const turn = starTurn(seconds);
      parts.border.put(x, z, isGray ? missedColor : starColor, turn);
      parts.star.put(x, z, color, turn);
    } else {
      parts.base.put(x, z, plain);
      parts.dome.put(x, z, color);
    }
    if (needsStrum) parts.collar.put(x, z, plain);
    parts.cap.put(x, z, isTap ? tapColor : needsStrum || isGray ? plain : bright);
  }

  return {
    draw(notes: readonly DrawnNote[], seconds: number) {
      for (const each of Object.values(parts)) each.clear();
      for (const note of notes) {
        if (note.isHit) continue; // Only its sustain is left
        if (note.lane === 0) putOpen(note);
        else put(note, seconds);
      }
      for (const each of Object.values(parts)) each.finish();
    },
  };
}
