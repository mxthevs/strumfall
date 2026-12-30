import * as THREE from "three";

const MOST = 200; // Of each part. A denser stretch than eight chords of five notes in every beat loses the farthest
const HEIGHT = 0.03; // Of all notes, above the neck

/** Many copies of one shape, drawn in one go. With the same `order`, what was created first is drawn first. */
export function createInstances(
  scene: THREE.Scene,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  most: number,
) {
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.frustumCulled = false;
  // Three.js sorts by the middle of all copies, as they are in the first frame. That order would depend on chance
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color());
  mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  return {
    mesh,
    finish() {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}

/** One part of the notes, for all of them. With a higher `order`, it is drawn over what comes before. */
export function createInstancedPart(
  scene: THREE.Scene,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  order = 0,
) {
  const { mesh, finish } = createInstances(scene, geometry, material, MOST);
  mesh.renderOrder = order;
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
    finish,
  };
}
