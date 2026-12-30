// Shapes that several parts of the highway are made of. One lane is 1 unit wide, and they lie flat on the neck.
import * as THREE from "three";

const ROUND_SEGMENTS = 40;
const STAR_CORNERS = 5;

/** A round shape from its outline, as pairs of radius and height. */
export function lathe(points: readonly (readonly [radius: number, height: number])[]) {
  return new THREE.LatheGeometry(
    points.map(([radius, height]) => new THREE.Vector2(radius, height)),
    ROUND_SEGMENTS,
  );
}

export function starShape(outer: number, inner: number) {
  const corners = Array.from({ length: STAR_CORNERS * 2 }, (_, i) => {
    const angle = Math.PI / 2 + (i * Math.PI) / STAR_CORNERS;
    const radius = i % 2 ? inner : outer;
    return new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
  });
  return new THREE.Shape(corners);
}

type Thickness = { depth: number; bottom: number; bevelSize: number; bevelThickness: number; bevelSegments: number };
/** Gives a flat outline a thickness with soft edges. The bevel comes on top of its size. */
export function thicken(shape: THREE.Shape, { bottom, ...bevel }: Thickness) {
  const geometry = new THREE.ExtrudeGeometry(shape, { bevelEnabled: true, ...bevel });
  return geometry.rotateX(-Math.PI / 2).translate(0, bottom, 0);
}

type Slab = { width: number; depth: number; across: number; radius: number; bottom?: number };
/** A flat bar with round corners. */
export function slab({ width, depth, across, radius, bottom = 0 }: Slab) {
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
  return thicken(shape, { depth, bottom, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 });
}
