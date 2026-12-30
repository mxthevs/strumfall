import * as THREE from "three";

const MOST = 200; // Of each part. A denser stretch than eight chords of five notes in every beat loses the farthest
const HEIGHT = 0.03; // Of all notes, above the neck

/** One part of the notes, drawn in one go for all of them. With a higher `order`, it is drawn over what comes before. */
export function createInstancedPart(
  scene: THREE.Scene,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  order = 0,
) {
  const mesh = new THREE.InstancedMesh(geometry, material, MOST);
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
      if (mesh.count >= MOST) return;
      mesh.setMatrixAt(mesh.count, matrix.makeRotationY(turn).setPosition(x, HEIGHT, z));
      mesh.setColorAt(mesh.count, color);
      mesh.count++;
    },
    finish() {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}
export type InstancedPart = ReturnType<typeof createInstancedPart>;
