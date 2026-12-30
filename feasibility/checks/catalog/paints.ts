// Materials and shapes of the notes.
import * as THREE from "three";
import { onNeck, plain } from "../../src/rendering/highway/paints";
import { lathe, starShape } from "../../src/rendering/highway/shapes";

/** Two reflections run around the note. With `core`, its own color is brighter around its middle. */
export function glinting(amount: number, core = 0) {
  const paint = new THREE.MeshPhysicalMaterial({
    roughness: 0.35,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.7,
  });
  const code = `
    float around = atan(local.z, local.x) - time * 2.2;
    float glint = pow(max(0.0, cos(around)), 18.0) + 0.7 * pow(max(0.0, -cos(around)), 18.0);
    outgoingLight += (diffuseColor.rgb * 1.4 + 0.25) * glint * ${amount.toFixed(2)};
    float near = 1.0 - smoothstep(0.22, 0.44, length(local.xz));
    outgoingLight += (diffuseColor.rgb + 0.06) * near * near * ${core.toFixed(2)};
    ${core ? "outgoingLight = min(outgoingLight, vec3(1.35)); // Below what the glow of the picture catches" : ""}`;
  return onNeck(paint, { name: `glinting-${amount}-${core}`, light: code });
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
  return onNeck(paint, { name: `glass-${clear}`, light: code });
}

/** A white lamp: brightest where it faces the eye, and softer at its edge, so that it stays round. */
export function lamp() {
  const code = `
    float facing = abs(dot(normal, normalize(vViewPosition)));
    outgoingLight = mix(vec3(0.55, 0.62, 0.7), vec3(1.45), smoothstep(0.2, 0.7, facing));`;
  return onNeck(new THREE.MeshStandardMaterial(), { name: "lamp", light: code });
}

export const lit = () => plain(new THREE.MeshBasicMaterial());
export const dark = () => plain(new THREE.MeshStandardMaterial({ color: "#060707", roughness: 0.6 }));
export const white = () => {
  return plain(new THREE.MeshStandardMaterial({ color: "#eef0ee", roughness: 0.3, metalness: 0.35 }));
};
export const cap = () => plain(new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.4 }));

/** Light that follows the outline of a star, is added to the picture, and reaches only `reach` beyond the outline. */
export function starEdge(outer: number, inner: number, reach: number, y: number) {
  const size = 256;
  const width = 2 * (outer + reach) * 1.1;
  const scale = size / width;
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("No 2D canvas");
  pen.translate(size / 2, size / 2);
  pen.shadowColor = "white";
  pen.shadowBlur = reach * scale;
  pen.fillStyle = "white";
  pen.beginPath();
  for (const corner of starShape(outer, inner).getPoints()) pen.lineTo(corner.x * scale, -corner.y * scale);
  pen.fill();
  // Only the light beyond the outline stays, so that the middle of a tap is clear
  pen.shadowBlur = 0;
  pen.globalCompositeOperation = "destination-out";
  pen.fill();
  const map = new THREE.CanvasTexture(canvas);
  const paint = new THREE.MeshBasicMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false });
  return {
    shape: new THREE.PlaneGeometry(width, width).rotateX(-Math.PI / 2).translate(0, y, 0),
    paint: plain(paint),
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

export function flat(shape: THREE.Shape, depth: number, y: number, bevel = 0.015) {
  const options = { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 };
  return new THREE.ExtrudeGeometry(shape, options).rotateX(-Math.PI / 2).translate(0, y, 0);
}
