// The background of the menus: gray light that flows like liquid (SPEC-008, F-3). It is drawn small and enlarged by the
// page, which costs little and also blurs it.

const [WIDTH, HEIGHT] = [640, 360];

const VERTEX = `#version 300 es
in vec2 place;
void main() {
  gl_Position = vec4(place, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float seconds;
out vec4 color;

float random(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float below = mix(random(cell), random(cell + vec2(1.0, 0.0)), f.x);
  float above = mix(random(cell + vec2(0.0, 1.0)), random(cell + vec2(1.0, 1.0)), f.x);
  return mix(below, above, f.y);
}
float layers(vec2 p) {
  return noise(p) * 0.82 + noise(p * 1.9 + 7.0) * 0.18;
}
void main() {
  vec2 uv = gl_FragCoord.xy / size;
  vec2 p = uv * vec2(1.78, 1.0) * 1.25;
  float t = seconds * 0.17;
  // Each step pushes the next one around, so the light folds and streams instead of drifting in one direction
  vec2 first = vec2(layers(p + vec2(t, -t * 0.6)), layers(p + vec2(5.2 - t * 0.7, 1.3 + t)));
  vec2 second = vec2(
    layers(p + 1.9 * first + vec2(1.7 - t * 0.9, 9.2)),
    layers(p + 1.9 * first + vec2(8.3, 2.8 + t * 1.1))
  );
  float light = smoothstep(0.3, 0.86, layers(p + 2.2 * second));
  light = light * 0.8 + 0.45 * smoothstep(0.3, 0.8, second.x) * light;
  // Darker on the left, and never brighter than white text can stand (N-3)
  float gray = 0.02 + light * mix(0.1, 0.44, smoothstep(0.0, 0.9, uv.x));
  gray = 0.37 * (1.0 - exp(-gray * gray * 7.0 - gray * 0.7));
  float grain = (random(gl_FragCoord.xy + seconds) - 0.5) / 200.0; // Hides the steps between so few grays
  color = vec4(gray * vec3(0.97, 1.0, 1.02) + grain, 1.0);
}`;

function build(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null; // The context was lost
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  // One triangle that is larger than the picture
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const place = gl.getAttribLocation(program, "place");
  gl.enableVertexAttribArray(place);
  gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
  gl.viewport(0, 0, WIDTH, HEIGHT);
  gl.uniform2f(gl.getUniformLocation(program, "size"), WIDTH, HEIGHT);
  return gl.getUniformLocation(program, "seconds");
}

/** Draws one moment, in seconds. */
export type DrawBackground = (seconds: number) => void;

/** Null if the browser cannot draw it. The page is gray then, and nothing else changes. */
export function openMenuBackground(canvas: HTMLCanvasElement): DrawBackground | null {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  let seconds = gl && build(gl);
  if (!gl || !seconds) return null;
  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault()); // Or it would never come back
  canvas.addEventListener("webglcontextrestored", () => {
    seconds = build(gl);
  });
  return (moment) => {
    gl.uniform1f(seconds, moment);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
