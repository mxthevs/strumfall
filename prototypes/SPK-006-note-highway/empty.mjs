// Control: clears the screen only, to separate hitches caused by the PC from those caused by drawing
import * as spec from "./scene.mjs";

export function create(canvas) {
  canvas.width = spec.width;
  canvas.height = spec.height;
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  return { gl, render: (time) => { gl.clearColor(0, 0, 0.1 + 0.05 * Math.sin(time), 1); gl.clear(gl.COLOR_BUFFER_BIT); } };
}
