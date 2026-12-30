// The highway in Three.js (SPEC-005). Everything is placed from one origin: x = 0 is the middle of the neck, and z = 0 is
// the strikeline. Frets, strikeline, and notes all use z = 0, so they cannot drift apart. One lane is 1 unit wide.
import * as THREE from "three";
import type { View } from "../../../../src/rendering/view";
import { createFlames } from "./flames";
import { createFrets } from "./frets";
import { type HighwayMoment, type HighwayState, highwayState, SPEED } from "./highway-state";
import { createNeck } from "./neck";
import { createHitWatch } from "./new-hits";
import { createNotes, type Notes } from "./notes";
import { createReflections } from "./reflections";
import { rehearsal } from "./rehearsal";
import { frameValues } from "./shaders";
import { createSparks } from "./sparks";
import { createStage } from "./stage";
import { createSustains } from "./sustains";

const LONGEST_STEP = 0.05; // Seconds that the effects move on at once, also after a pause
const BEAT_FADE_PER_SECOND = 10;

function createCamera() {
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 100);
  camera.position.set(0, 5.2, 5.6);
  camera.rotation.x = THREE.MathUtils.degToRad(-24.5);
  camera.updateMatrixWorld();
  return camera;
}
function createLight() {
  const light = new THREE.DirectionalLight("#ffffff", 1.6);
  light.position.set(-2, 8, 4);
  return light;
}

function setFrameValues(seconds: number, { beats }: HighwayState) {
  const beat = beats.findLast(({ z }) => z >= 0);
  frameValues.time.value = seconds;
  frameValues.travel.value = seconds * SPEED;
  frameValues.beat.value = beat ? Math.exp((-BEAT_FADE_PER_SECOND * beat.z) / SPEED) : 0;
}

function createHighwayWith(
  renderer: THREE.WebGLRenderer,
  createItsNotes: (scene: THREE.Scene) => Notes,
): View<HighwayMoment> {
  const scene = new THREE.Scene();
  scene.environment = createReflections(renderer);
  scene.add(createLight());
  const stage = createStage();
  const neck = createNeck(scene);
  const frets = createFrets(scene);
  const notes = createItsNotes(scene);
  const sustains = createSustains(scene);
  const flames = createFlames(scene);
  const sparks = createSparks(scene);
  const hits = createHitWatch();
  let last = 0; // Seconds of the frame before

  return {
    layers: [stage, { scene, camera: createCamera() }],
    rehearsal,
    forget() {
      hits.restart();
      sparks.forget();
    },
    show(moment) {
      const { seconds, held } = moment;
      const step = Math.min(LONGEST_STEP, Math.max(0, seconds - last)); // The song goes back after a pause
      last = seconds;
      const state = highwayState(moment);
      setFrameValues(seconds, state);
      stage.move(seconds);
      neck.draw(state.beats);
      notes.draw(state.notes, seconds);
      sustains.draw(state.notes, state.burning);
      flames.draw(state, frets.draw(held, state.isLifted, step));
      for (const note of hits.newHits(moment)) sparks.fly(note);
      sparks.draw(state, step);
    },
  };
}

/** The highway with other notes, to compare how they look. */
export const highwayWith = (createItsNotes: (scene: THREE.Scene) => Notes) => {
  return (renderer: THREE.WebGLRenderer) => createHighwayWith(renderer, createItsNotes);
};
export const createHighway = highwayWith(createNotes);
