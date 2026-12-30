// What happens to every frame after its layers are drawn: glow, the colors of the screen, and smooth edges (ADR-0017).
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { FXAAPass } from "three/addons/postprocessing/FXAAPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { CopyShader } from "three/addons/shaders/CopyShader.js";
import type { GraphicsLevel } from "../settings/graphics-levels";
import type { Layer } from "./view";

/** What each level does with the finished layers (SPEC-005, F-14). */
const LEVELS: Record<GraphicsLevel, { samples: number; hasGlow: boolean }> = {
  high: { samples: 4, hasGlow: true }, // Of each pixel
  medium: { samples: 0, hasGlow: true },
  low: { samples: 0, hasGlow: false },
};
const GLOW = { strength: 0.2, radius: 0.3, threshold: 1.5 }; // Only what is brighter than white glows

// Edges are smoothed before colors are brought into the range of the screen. A reflection many times brighter than white
// would win every pixel that it touches and look jagged, so all built-in materials are limited
THREE.ShaderChunk.opaque_fragment = (THREE.ShaderChunk.opaque_fragment ?? "").replace(
  "vec4( outgoingLight,",
  "vec4( min( outgoingLight, vec3( 1.6 ) ),",
);

/** Draws the layers into a buffer of their own. Smoothing the later passes as well took over 40% of the time. */
class LayersPass extends Pass {
  readonly #buffer = new THREE.WebGLRenderTarget(1, 1, {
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
  readonly #layers: readonly Layer[];

  constructor(layers: readonly Layer[]) {
    super();
    this.needsSwap = false;
    this.#layers = layers;
  }
  setSamples(samples: number) {
    if (samples === this.#buffer.samples) return;
    this.#buffer.samples = samples;
    this.#buffer.dispose(); // It is created again with the next frame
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

export function createScreen(renderer: THREE.WebGLRenderer, layers: readonly Layer[]) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  composer.setPixelRatio(1);
  const layersPass = new LayersPass(layers);
  const glow = new UnrealBloomPass(new THREE.Vector2(1, 1), GLOW.strength, GLOW.radius, GLOW.threshold);
  composer.addPass(layersPass);
  composer.addPass(glow);
  composer.addPass(new OutputPass());
  composer.addPass(new FXAAPass());
  const gl = renderer.getContext();
  return {
    setLevel(level: GraphicsLevel) {
      const { samples, hasGlow } = LEVELS[level];
      layersPass.setSamples(samples);
      glow.enabled = hasGlow;
    },
    resize(width: number, height: number) {
      renderer.setSize(width, height, false);
      composer.setSize(width, height);
    },
    draw() {
      composer.render(0); // No pass here moves by itself
    },
    /** Waits until the graphics chip has drawn everything. */
    finish() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
  };
}
