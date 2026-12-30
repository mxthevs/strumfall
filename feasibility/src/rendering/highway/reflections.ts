import * as THREE from "three";

/** A dark hall with a few bright panels, so that metal has something to reflect. */
export function createReflections(renderer: THREE.WebGLRenderer) {
  const hall = new THREE.Scene();
  hall.background = new THREE.Color("#0b0e10");
  const panel = (x: number, y: number, z: number, width: number, height: number, power: number) => {
    const light = new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), light);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    hall.add(mesh);
  };
  panel(0, 9, -4, 12, 3, 9);
  panel(-9, 5, 3, 3, 8, 4);
  panel(9, 5, 3, 3, 8, 4);
  panel(0, 4, 10, 14, 2, 3);
  const maker = new THREE.PMREMGenerator(renderer);
  const { texture } = maker.fromScene(hall, 0.03);
  maker.dispose();
  return texture;
}
