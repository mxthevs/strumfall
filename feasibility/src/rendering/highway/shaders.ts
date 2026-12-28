// Pieces that several of our shaders share.
import * as THREE from "three";
import { farEnd } from "../highway-state";
import { open, star } from "./theme";

export const noise = `
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
    f.y
  );
}`;

/** For flat shapes: the place on the shape, from 0 to 1. */
export const flatVertex = `
varying vec2 p;
void main() {
  p = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** The neck and everything on it appear out of the dark. In a shader, z is the place on the neck. */
export const fadeIn = `smoothstep(${(-farEnd).toFixed(1)}, ${(13 - farEnd).toFixed(1)}, z)`;

/** Values that many shaders read. They are set once for each frame. */
export const shared = { time: { value: 0 }, travel: { value: 0 }, beat: { value: 0 } };

/** A built-in material that fades in with the neck. With `wave`, star color and purple flow from right to left. */
export function fading<Paint extends THREE.Material>(material: Paint, wave = false): Paint {
  material.transparent = true;
  material.customProgramCacheKey = () => `fading-${wave}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      time: shared.time,
      waveA: { value: new THREE.Color(open) },
      waveB: { value: new THREE.Color(star) },
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float distanceTo;\nvarying vec3 local;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\ndistanceTo = -mvPosition.z;\nlocal = position;",
      );
    const flow = `
      float share = pow(0.5 + 0.5 * cos(6.2832 * (local.x / 4.6 + time / 0.8)), 1.6);
      diffuseColor.rgb = mix(waveB, waveA, share);`;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float distanceTo;\nvarying vec3 local;\nuniform float time;\nuniform vec3 waveA, waveB;",
      )
      .replace("#include <color_fragment>", `#include <color_fragment>${wave ? flow : ""}`)
      .replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
        gl_FragColor.a *= smoothstep(${(farEnd + 3).toFixed(1)}, ${(farEnd - 9).toFixed(1)}, distanceTo);`,
      );
  };
  return material;
}
