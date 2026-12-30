// Built-in materials that are changed for the neck.
import * as THREE from "three";
import { FAR_END } from "./highway-state";
import { frameValues } from "./shaders";
import { OPEN, STAR } from "./theme";

const DECLARATIONS = "#include <common>\nvarying float distanceTo;\nvarying vec3 local;";
const PLACE = "#include <project_vertex>\ndistanceTo = -mvPosition.z;\nlocal = position;";
const FADE = `#include <opaque_fragment>
  gl_FragColor.a *= smoothstep(${(FAR_END + 3).toFixed(1)}, ${(FAR_END - 9).toFixed(1)}, distanceTo);`;
const FLOW = `
  float share = pow(0.5 + 0.5 * cos(6.2832 * (local.x / 4.6 + motion / 0.8)), 1.6);
  diffuseColor.rgb = mix(starColor, openColor, share);`;

/** GLSL that is added to a material. It can read `motion`, `local` (the place on the shape), and `distanceTo`. */
type Added = {
  /** Different for different code, because Three.js builds each name only once. */
  name: string;
  /** Changes `diffuseColor`, before it is lit. */
  color?: string;
  /** Changes `outgoingLight`, after it was lit. */
  light?: string;
};

/** The material fades in with the neck. */
export function onNeck<Paint extends THREE.Material>(material: Paint, { name, color = "", light = "" }: Added): Paint {
  material.transparent = true;
  material.customProgramCacheKey = () => `on-neck-${name}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      motion: frameValues.motion,
      openColor: { value: new THREE.Color(OPEN) },
      starColor: { value: new THREE.Color(STAR) },
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", DECLARATIONS)
      .replace("#include <project_vertex>", PLACE);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `${DECLARATIONS}\nuniform float motion;\nuniform vec3 openColor, starColor;`)
      .replace("#include <color_fragment>", `#include <color_fragment>${color}`)
      .replace("#include <opaque_fragment>", `${light}\n${FADE}`);
  };
  return material;
}
export const plain = <Paint extends THREE.Material>(material: Paint) => onNeck(material, { name: "plain" });

export const black = () => plain(new THREE.MeshStandardMaterial({ color: "#060707", roughness: 0.6 }));
export const white = () => {
  return plain(new THREE.MeshStandardMaterial({ color: "#eef0ee", roughness: 0.3, metalness: 0.35 }));
};
export const silver = () => plain(new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.4 }));
/** Shows exactly its color, without light from outside. */
export const unlit = () => plain(new THREE.MeshBasicMaterial());

export const lacquer = () => {
  return new THREE.MeshPhysicalMaterial({
    roughness: 0.35,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.7,
  });
};
export const glossy = () => plain(lacquer());
/** Star color and purple flow from right to left. */
export const flowing = () => onNeck(lacquer(), { name: "flowing", color: FLOW });
