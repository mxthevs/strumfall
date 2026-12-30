// Materials and shapes that the versions of the notes share.
import * as THREE from "three";
import { fading } from "../../src/rendering/highway/shaders";
import { lathe } from "../../src/rendering/highway/theme";

/** Seconds for everything that moves on a note. It stands still with reduced motion. */
export const motion = { value: 0 };

/** Adds to a built-in material before its color is written. The note also fades in with the neck. */
function change(material: THREE.Material, name: string, code: string) {
  fading(material);
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    compile(shader);
    shader.uniforms.motion = motion;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float motion;")
      .replace("#include <opaque_fragment>", `${code}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => name;
  return material;
}

/** Two reflections run around the note. */
export function glinting(amount: number) {
  const paint = new THREE.MeshPhysicalMaterial({
    roughness: 0.35,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.7,
  });
  const code = `
    float around = atan(local.z, local.x) - motion * 2.2;
    float glint = pow(max(0.0, cos(around)), 18.0) + 0.7 * pow(max(0.0, -cos(around)), 18.0);
    outgoingLight += (diffuseColor.rgb * 1.4 + 0.25) * glint * ${amount.toFixed(2)};`;
  return change(paint, `glinting-${amount}`, code);
}

/** Clear in the middle, and more visible where it turns away from the eye. */
export function glass(clear: number) {
  const paint = new THREE.MeshPhysicalMaterial({
    roughness: 0.1,
    clearcoat: 1,
    envMapIntensity: 0.6,
    depthWrite: false,
  });
  const code = `
    float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
    diffuseColor.a *= mix(${clear.toFixed(2)}, 0.75, rim * rim);
    outgoingLight += diffuseColor.rgb * rim * 0.5;`;
  return change(paint, `glass-${clear}`, code);
}

/** Its own light, a little brighter than any reflection, so that the glow of the picture catches it. */
export const lit = () => fading(new THREE.MeshBasicMaterial());
export const dark = () => fading(new THREE.MeshStandardMaterial({ color: "#060707", roughness: 0.6 }));
export const white = () => {
  return fading(new THREE.MeshStandardMaterial({ color: "#eef0ee", roughness: 0.3, metalness: 0.35 }));
};
export const cap = () => fading(new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.4 }));
/** Star color and purple flow through it. */
export const flowing = () => fading(new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.6 }), true);

/** Light around something, as a soft disc or band that is added to the picture. */
export function halo(width: number, depth: number, y: number, stops: readonly (readonly [number, number])[]) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("No 2D canvas");
  const gradient = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, strength] of stops) gradient.addColorStop(at, `rgb(255 255 255 / ${strength})`);
  pen.fillStyle = gradient;
  pen.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  const paint = new THREE.MeshBasicMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false });
  return {
    shape: new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate(0, y, 0),
    paint: fading(paint),
  };
}

/** A round band between two radii, with soft edges. */
export function ring(inner: number, outer: number, bottom: number, top: number) {
  const soft = Math.min(0.02, (outer - inner) / 3);
  return lathe([
    [inner, bottom],
    [outer, bottom],
    [outer, top - soft],
    [outer - soft, top],
    [inner + soft, top],
    [inner, top - soft],
    [inner, bottom],
  ]);
}

/** A part of a flat ring, from one angle to another. */
export function sector(inner: number, outer: number, from: number, to: number) {
  const steps = 14;
  const at = (radius: number, i: number) => {
    const angle = from + ((to - from) * i) / steps;
    return new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
  };
  const along = Array.from({ length: steps + 1 }, (_, i) => i);
  return new THREE.Shape([...along.map((i) => at(outer, i)), ...along.reverse().map((i) => at(inner, i))]);
}

export function flat(shape: THREE.Shape | THREE.Shape[], depth: number, y: number, bevel = 0.015) {
  const options = { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 };
  return new THREE.ExtrudeGeometry(shape, options).rotateX(-Math.PI / 2).translate(0, y, 0);
}
