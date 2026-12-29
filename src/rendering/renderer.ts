// Opens the 3D drawing of the browser (ADR-0017).
import * as THREE from "three";

// The production build writes nothing to the console (SPEC-002, N-2)
if (import.meta.env.PROD) THREE.setConsoleFunction(() => {});

/** Null if the browser cannot draw with WebGL 2. It can also stop later, which it says on the canvas. */
export function openRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
  } catch {
    return null; // Three.js says why only on the console
  }
  renderer.setPixelRatio(1);
  // Three.js would only write to the console, and what the shader draws would be missing
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    const parts = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)];
    throw new Error(`A shader could not be built: ${parts.filter(Boolean).join("\n")}`);
  };
  return renderer;
}
