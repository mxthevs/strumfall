import * as THREE from "three";

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 100);
  camera.position.set(0, 5.2, 5.6);
  camera.rotation.x = THREE.MathUtils.degToRad(-24.5);
  camera.updateMatrixWorld();
  return camera;
}
