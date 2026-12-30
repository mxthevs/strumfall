// More at once than can be drawn: the farthest are left out (SPEC-005, AC-12). Nothing is drawn, so it needs no browser.
import * as THREE from "three";
import { expect, test } from "vitest";
import type { DrawnNote } from "../../../src/rendering/highway/highway-state";
import { createInstancedPart } from "../../../src/rendering/highway/instanced-part";
import { createNeck } from "../../../src/rendering/highway/neck";
import { createSustains } from "../../../src/rendering/highway/sustains";

function meshesOf(scene: THREE.Scene) {
  const meshes: THREE.Mesh[] = [];
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

test("parts of notes", () => {
  const scene = new THREE.Scene();
  const part = createInstancedPart(scene, new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
  for (let i = 0; i < 1000; i++) part.put(0, -i, new THREE.Color());
  part.finish();
  const [mesh] = meshesOf(scene);
  expect(mesh).toMatchObject({ count: 200, visible: true });
  part.clear();
  part.finish();
  expect(mesh).toMatchObject({ count: 0, visible: false });
});

test("sustains", () => {
  const scene = new THREE.Scene();
  const sustains = createSustains(scene);
  const note = (lane: 0 | 1, i: number): DrawnNote => {
    return { lane, type: "strum", isStar: false, x: 0, z: -i, length: 1, isHit: false, isGray: false };
  };
  const notes = Array.from({ length: 100 }, (_, i) => [note(0, i), note(1, i)]).flat();
  sustains.draw(notes, []);
  const places = () => {
    return meshesOf(scene)
      .filter(({ visible }) => visible)
      .map(({ position }) => 0 - position.z);
  };
  expect(places()).toEqual([...Array(28).keys(), ...Array(6).keys()]);
  sustains.draw([], []);
  expect(places()).toEqual([]);
});

test("lines of beats", () => {
  const scene = new THREE.Scene();
  createNeck(scene).draw(Array.from({ length: 1000 }, (_, i) => ({ z: -i, isBar: false })));
  expect(meshesOf(scene).filter((mesh) => mesh instanceof THREE.InstancedMesh)).toMatchObject([{ count: 64 }]);
});
