// A synthetic scene for tests of the picture and for its check page: a wall of tiles, and boxes that come closer. It has
// nothing of the game, but uses the same kinds of materials, instances, and textures as the highway.
import * as THREE from "three";
import type { CreateView } from "../../src/rendering/view";

export type TestMoment = {
  seconds: number;
  /** Rehearsals also show what a song shows only later. */
  hasEverything?: boolean;
};

const BOXES = 200;
const COLORS = ["#22cc44", "#dd2222", "#eecc22", "#2266ee", "#ee7711"];

function drawTiles() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No 2D canvas");
  for (let i = 0; i < 64; i++) {
    context.fillStyle = (i + Math.floor(i / 8)) % 2 ? "#334455" : "#223344";
    context.fillRect((i % 8) * 32, Math.floor(i / 8) * 32, 32, 32);
  }
  return new THREE.CanvasTexture(canvas);
}

function createWall() {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -1, 1);
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: drawTiles() })));
  return { scene, camera };
}

export const createTestView: CreateView<TestMoment> = () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
  camera.position.set(0, 3, 6);
  const light = new THREE.DirectionalLight("#ffffff", 3);
  light.position.set(-2, 8, 4);
  const surface = new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.4 });
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.4, 0.7), surface, BOXES);
  boxes.frustumCulled = false;
  const late = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 24, 1, false),
    new THREE.MeshStandardMaterial({ map: drawTiles(), emissive: "#ff00ff", emissiveIntensity: 3 }),
  );
  scene.add(light, boxes, late);
  const place = new THREE.Matrix4();
  const colors = COLORS.map((color) => new THREE.Color(color));
  return {
    layers: [createWall(), { scene, camera }],
    setLevel() {},
    show({ seconds, hasEverything = false }) {
      for (let i = 0; i < BOXES; i++) {
        const lane = i % COLORS.length;
        const row = Math.floor(i / COLORS.length);
        boxes.setMatrixAt(i, place.makeScale(1, 1, 1).setPosition(lane - 2, 0, ((row + seconds * 4) % 40) - 38));
        boxes.setColorAt(i, colors[lane] ?? new THREE.Color("#ffffff"));
      }
      boxes.instanceMatrix.needsUpdate = true;
      late.visible = hasEverything;
    },
    rehearsal: (frame) => ({ seconds: frame / 100, hasEverything: true }),
    forget() {},
  };
};
