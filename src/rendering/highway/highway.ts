// The highway in Three.js (SPEC-005). Everything is placed from one origin: x = 0 is the middle of the neck, and z = 0 is
// the strikeline. Frets, strikeline, and notes all use z = 0, so they cannot drift apart. One lane is 1 unit wide.
import * as THREE from "three";
import type { View } from "../view";
import { createCamera } from "./camera";
import { createFlames } from "./flames";
import { createFrets } from "./frets";
import { type HighwayMoment, type HighwayState, highwayState, SPEED } from "./highway-state";
import { createNeck } from "./neck";
import { createHitWatch } from "./new-hits";
import { createNotes } from "./notes";
import { createReflections } from "./reflections";
import { rehearsal } from "./rehearsal";
import { frameValues } from "./shaders";
import { createSparks } from "./sparks";
import { createStage } from "./stage";
import { createSustains } from "./sustains";

const LONGEST_STEP = 0.05; // Seconds that the effects move on at once, also after a pause
const BEAT_FADE_PER_SECOND = 10;

function createLight() {
  const light = new THREE.DirectionalLight("#ffffff", 1.6);
  light.position.set(-2, 8, 4);
  return light;
}

function setFrameValues({ song, seconds }: HighwayMoment, { beats }: HighwayState) {
  const beat = song.isCalm ? undefined : beats.findLast(({ z }) => z >= 0);
  frameValues.motion.value = song.isCalm ? 0 : seconds;
  frameValues.travel.value = seconds * SPEED;
  frameValues.beat.value = beat ? Math.exp((-BEAT_FADE_PER_SECOND * beat.z) / SPEED) : 0;
}

export function createHighway(renderer: THREE.WebGLRenderer): View<HighwayMoment> {
  const scene = new THREE.Scene();
  scene.environment = createReflections(renderer);
  scene.add(createLight());
  const stage = createStage();
  const neck = createNeck(scene);
  const frets = createFrets(scene);
  const notes = createNotes(scene);
  const sustains = createSustains(scene);
  const flames = createFlames(scene);
  const sparks = createSparks(scene);
  const hits = createHitWatch();
  let last = 0; // Seconds of the frame before

  return {
    layers: [stage, { scene, camera: createCamera() }],
    rehearsal,
    setLevel: stage.setLevel,
    forget() {
      hits.restart();
      sparks.forget();
    },
    show(moment) {
      const { song, seconds } = moment;
      const { isMirrored, isCalm } = song;
      const step = Math.min(LONGEST_STEP, Math.max(0, seconds - last)); // The song goes back after a pause
      last = seconds;
      const state = highwayState(moment);
      setFrameValues(moment, state);
      stage.move(frameValues.motion.value);
      neck.draw(state.beats);
      notes.draw(state.notes, frameValues.motion.value);
      sustains.draw(state.notes, state.burning);
      flames.draw(state, isMirrored, frets.draw(moment, state.isLifted, step));
      const newHits = hits.newHits(moment);
      if (isCalm) return; // Without sparks
      for (const note of newHits) sparks.fly(note, isMirrored);
      sparks.draw(state, isMirrored, step);
    },
  };
}
