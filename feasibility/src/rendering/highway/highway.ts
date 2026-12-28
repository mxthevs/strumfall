// The highway in Three.js, adapted from SPK-017 (ADR-0017). Everything is placed from one origin: x = 0 is the middle of
// the neck, and z = 0 is the strikeline. Frets, strikeline, and notes all use z = 0, so they cannot drift apart. One lane
// is 1 unit wide.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { FXAAPass } from "three/addons/postprocessing/FXAAPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { CopyShader } from "three/addons/shaders/CopyShader.js";
import { type HighwayScene, highwayState, speed } from "../highway-state";
import { createEffects } from "./effects";
import { createFrets } from "./frets";
import { createNeck } from "./neck";
import { createNotes } from "./notes";
import { shared } from "./shaders";
import { createStage } from "./stage";
import { createSustains } from "./sustains";

const sparkSeconds = 0.1; // After a hit. Hits from before a pause set off nothing
const longestStep = 0.05; // Seconds that the effects move on at once, also after a pause

// Edges are smoothed before colors are brought into the range of the screen. A reflection many times brighter than white
// would win every pixel that it touches and look jagged, so all built-in materials are limited
THREE.ShaderChunk.opaque_fragment = (THREE.ShaderChunk.opaque_fragment ?? "").replace(
  "vec4( outgoingLight,",
  "vec4( min( outgoingLight, vec3( 1.6 ) ),",
);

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

/** Draws stage and neck into a buffer of their own. Smoothing the later passes as well took over 40% of the time. */
class ScenePass extends Pass {
  readonly #buffer = new THREE.WebGLRenderTarget(1, 1, {
    samples: 4,
    type: THREE.HalfFloatType,
    resolveDepthBuffer: false,
  });
  readonly #copy = new FullScreenQuad(
    new THREE.ShaderMaterial({
      ...CopyShader,
      uniforms: { tDiffuse: { value: this.#buffer.texture }, opacity: { value: 1 } },
      depthTest: false,
      depthWrite: false,
    }),
  );
  readonly #layers: { scene: THREE.Scene; camera: THREE.Camera }[];

  constructor(...layers: { scene: THREE.Scene; camera: THREE.Camera }[]) {
    super();
    this.needsSwap = false;
    this.#layers = layers;
  }
  override setSize(width: number, height: number) {
    this.#buffer.setSize(width, height);
  }
  override render(renderer: THREE.WebGLRenderer, _: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget) {
    const { autoClear } = renderer;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.#buffer);
    renderer.clear();
    for (const { scene, camera } of this.#layers) {
      renderer.clearDepth();
      renderer.render(scene, camera);
    }
    renderer.setRenderTarget(to);
    this.#copy.render(renderer);
    renderer.autoClear = autoClear;
  }
}

/**
 * Fails if the browser cannot draw with WebGL 2. It can also stop later, for example when the graphics driver starts
 * again. `onLost` then says so, and a new highway needs a new canvas.
 */
export function createHighway(canvas: HTMLCanvasElement, onLost: () => void) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
  canvas.addEventListener("webglcontextlost", onLost);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setPixelRatio(1);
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
  const notes = createNotes(scene);
  const sustains = createSustains(scene);
  const effects = createEffects(scene);

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  composer.setPixelRatio(1);
  composer.addPass(new ScenePass(stage, { scene, camera }));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.3, 1.5));
  composer.addPass(new OutputPass());
  composer.addPass(new FXAAPass());

  let last = 0;
  let judged = 0; // Notes whose sparks already flew
  const gl = renderer.getContext();
  return {
    /** Before another attempt: nothing of the one before may still fly around. */
    reset() {
      judged = 0;
      effects.reset();
    },
    resize(width: number, height: number) {
      renderer.setSize(width, height, false);
      composer.setSize(width, height);
    },
    draw(now: HighwayScene) {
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
      composer.render(step);
    },
    /** Waits until the graphics chip has drawn everything. */
    finish() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost); // It is given back on purpose here
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
export type Highway = ReturnType<typeof createHighway>;
