// Materials that only notes use.
import * as THREE from "three";
import { drawnTexture } from "./drawn-texture";
import { lacquer, onNeck, plain } from "./paints";
import { starShape } from "./shapes";

const EDGE_PIXELS = 256;

const GLINTS = `
  float around = atan(local.z, local.x) - motion * 2.2;
  float glint = pow(max(0.0, cos(around)), 18.0) + 0.7 * pow(max(0.0, -cos(around)), 18.0);
  outgoingLight += (diffuseColor.rgb * 1.4 + 0.25) * glint * 0.8;`;
const LIT_FROM_CAP = `
  float near = 1.0 - smoothstep(0.22, 0.44, length(local.xz));
  outgoingLight += (diffuseColor.rgb + 0.06) * near * near * 0.5;
  outgoingLight = min(outgoingLight, vec3(1.35)); // Below what the glow of the picture catches`;
const CLEAR = `
  float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
  diffuseColor.a *= mix(0.12, 0.75, rim * rim);
  outgoingLight += diffuseColor.rgb * rim * 0.5;`;
const LAMP = `
  float facing = abs(dot(normal, normalize(vViewPosition)));
  outgoingLight = mix(vec3(0.55, 0.62, 0.7), vec3(1.45), smoothstep(0.2, 0.7, facing));`;

/** Two reflections run around the note. */
export const glinting = () => onNeck(lacquer(), { name: "glinting", light: GLINTS });
/** The same, with its own color brighter around a cap that shines. */
export const glintingAroundLamp = () => {
  return onNeck(lacquer(), { name: "glinting-around-lamp", light: GLINTS + LIT_FROM_CAP });
};
/** Clear in the middle, and more visible where it turns away from the eye. */
export function glass() {
  const paint = new THREE.MeshPhysicalMaterial({
    roughness: 0.1,
    clearcoat: 1,
    envMapIntensity: 0.6,
    depthWrite: false,
  });
  return onNeck(paint, { name: "glass", light: CLEAR });
}
/** White, brightest where it faces the eye, and softer at its edge, so that it stays round. */
export const lamp = () => onNeck(new THREE.MeshStandardMaterial(), { name: "lamp", light: LAMP });

type StarEdge = {
  outer: number;
  inner: number;
  bottom: number /** How far it goes beyond the outline. */;
  reach: number;
};
/** A narrow light that follows the outline of a star from outside, so that the middle of a tap stays clear. */
export function starEdge({ outer, inner, bottom, reach }: StarEdge) {
  const width = 2 * (outer + reach) * 1.1;
  const scale = EDGE_PIXELS / width;
  const map = drawnTexture(EDGE_PIXELS, EDGE_PIXELS, (pen) => {
    pen.translate(EDGE_PIXELS / 2, EDGE_PIXELS / 2);
    pen.shadowColor = "white";
    pen.shadowBlur = reach * scale;
    pen.fillStyle = "white";
    pen.beginPath();
    for (const corner of starShape(outer, inner).getPoints()) pen.lineTo(corner.x * scale, -corner.y * scale);
    pen.fill();
    pen.shadowBlur = 0;
    pen.globalCompositeOperation = "destination-out"; // Takes the star itself away again
    pen.fill();
  });
  return {
    shape: new THREE.PlaneGeometry(width, width).rotateX(-Math.PI / 2).translate(0, bottom, 0),
    paint: plain(new THREE.MeshBasicMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false })),
  };
}
