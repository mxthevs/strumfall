import * as THREE from "three";

/** A texture that is drawn on a 2D canvas, once. */
export function drawnTexture(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("The browser gave no 2D canvas for a texture");
  draw(pen);
  return new THREE.CanvasTexture(canvas);
}
