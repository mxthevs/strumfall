// The highway in Three.js, adapted from SPK-017 (ADR-0017). Everything is placed from one origin: x = 0 is the middle of
// the neck, and z = 0 is the strikeline. Frets, strikeline, and notes all use z = 0, so they cannot drift apart. One lane
// is 1 unit wide.
import * as THREE from "three";
import type { View } from "../../../../src/rendering/view";
import { type HighwayScene, highwayState, speed } from "../highway-state";
import { rehearsal } from "../rehearsal";
import { createEffects } from "./effects";
import { createFrets } from "./frets";
import { createNeck } from "./neck";
import { createNotes, type Notes } from "./notes";
import { shared } from "./shaders";
import { createStage } from "./stage";
import { createSustains } from "./sustains";

const sparkSeconds = 0.1; // After a hit. Hits from before a pause set off nothing
const longestStep = 0.05; // Seconds that the effects move on at once, also after a pause

/** A dark hall with a few bright panels, so that metal has something to reflect. */
function reflections(renderer: THREE.WebGLRenderer) {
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

function createHighwayWith(
  renderer: THREE.WebGLRenderer,
  createItsNotes: (scene: THREE.Scene) => Notes,
): View<HighwayScene> {
  const scene = new THREE.Scene();
  scene.environment = reflections(renderer);
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 100);
  camera.position.set(0, 5.2, 5.6);
  camera.rotation.x = THREE.MathUtils.degToRad(-24.5);
  camera.updateMatrixWorld();
  const key = new THREE.DirectionalLight("#ffffff", 1.6);
  key.position.set(-2, 8, 4);
  scene.add(key);

  const stage = createStage();
  const neck = createNeck(scene);
  const frets = createFrets(scene);
  const notes = createItsNotes(scene);
  const sustains = createSustains(scene);
  const effects = createEffects(scene);

  let last = 0;
  let judged = 0; // Notes whose sparks already flew
  return {
    layers: [stage, { scene, camera }],
    rehearsal,
    forget() {
      judged = 0;
      effects.reset();
    },
    show(now) {
      const { seconds, verdicts, held } = now;
      const step = Math.min(longestStep, Math.max(0, seconds - last)); // The song goes back after a pause
      last = seconds;
      const state = highwayState(now);
      const beat = state.beats.findLast(({ z }) => z >= 0);
      shared.time.value = seconds;
      shared.travel.value = seconds * speed;
      shared.beat.value = beat ? Math.exp((-10 * beat.z) / speed) : 0;
      for (; judged < verdicts.length; judged++) {
        const since = seconds - (now.shownAt[judged] ?? seconds);
        if (verdicts[judged] !== "hit" || since < 0 || since > sparkSeconds) continue;
        const note = now.notes[judged];
        for (const { fret, end } of note?.frets ?? []) {
          effects.burst(fret, end.seconds > (note?.seconds ?? 0) ? 14 : 9);
        }
      }
      stage.move(seconds);
      neck.draw(state.beats);
      notes.draw(state.notes, seconds);
      sustains.draw(state.notes, state.burning);
      effects.draw(state, frets.draw(held, state.isLifted, step), step);
    },
  };
}

/** The highway with other notes, to compare how they look. */
export const highwayWith = (createItsNotes: (scene: THREE.Scene) => Notes) => {
  return (renderer: THREE.WebGLRenderer) => createHighwayWith(renderer, createItsNotes);
};
export const createHighway = highwayWith(createNotes);
