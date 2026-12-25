import * as spec from "./scene.mjs";

const noteVertex = `#version 300 es
in vec3 position; in vec3 normal; in vec3 offset; in vec3 tint;
uniform mat4 viewProjection;
out vec3 facing; out vec3 base; out vec3 world;
void main() { facing = normal; base = tint; world = position + offset; gl_Position = viewProjection * vec4(world, 1.0); }`;
const noteFragment = `#version 300 es
precision highp float;
in vec3 facing; in vec3 base; in vec3 world;
uniform vec3 eye;
out vec4 color;
void main() {
  vec3 n = normalize(facing);
  vec3 sun = normalize(vec3(2.0, 5.0, 3.0));
  vec3 view = normalize(eye - world);
  float shine = pow(max(dot(n, normalize(sun + view)), 0.0), 60.0);
  float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);
  color = vec4(base * (0.25 + 1.1 * max(dot(n, sun), 0.0)) + vec3(1.5) * shine + base * rim, 1.0);
}`;
const screenVertex = `#version 300 es
out vec2 uv;
void main() { uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }`;
const downFragment = `#version 300 es
precision highp float;
in vec2 uv; uniform sampler2D source; uniform vec2 texel; uniform float threshold; out vec4 color;
void main() {
  vec3 c = texture(source, uv).rgb * 4.0;
  c += texture(source, uv + texel * vec2(-1, -1)).rgb + texture(source, uv + texel * vec2(1, -1)).rgb + texture(source, uv + texel * vec2(-1, 1)).rgb + texture(source, uv + texel).rgb;
  c /= 8.0;
  float peak = max(c.r, max(c.g, c.b));
  color = vec4(c * max(0.0, peak - threshold) / max(peak, 0.0001), 1.0);
}`;
const upFragment = `#version 300 es
precision highp float;
in vec2 uv; uniform sampler2D source; uniform vec2 texel; out vec4 color;
void main() {
  vec3 c = texture(source, uv + texel * vec2(-2, 0)).rgb + texture(source, uv + texel * vec2(2, 0)).rgb + texture(source, uv + texel * vec2(0, 2)).rgb + texture(source, uv + texel * vec2(0, -2)).rgb;
  c += 2.0 * (texture(source, uv + texel * vec2(-1, 1)).rgb + texture(source, uv + texel).rgb + texture(source, uv + texel * vec2(1, -1)).rgb + texture(source, uv + texel * vec2(-1, -1)).rgb);
  color = vec4(c / 12.0, 1.0);
}`;
const finalFragment = `#version 300 es
precision highp float;
in vec2 uv; uniform sampler2D source; uniform sampler2D bloom; out vec4 color;
void main() {
  vec3 c = texture(source, uv).rgb + 0.35 * texture(bloom, uv).rgb;
  c = 1.0 - exp(-1.3 * c);
  color = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
}`;

const subtract = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0);
const normalize = (a) => a.map((v) => v / Math.hypot(...a));
function viewProjection() {
  const { fov, near, far, position, target } = spec.camera;
  const z = normalize(subtract(position, target));
  const x = normalize(cross([0, 1, 0], z));
  const y = cross(z, x);
  const f = 1 / Math.tan((fov * Math.PI) / 360);
  const a = (far + near) / (near - far);
  const b = (2 * far * near) / (near - far);
  const fx = f / (spec.width / spec.height);
  const rows = [[...x, -dot(x, position)], [...y, -dot(y, position)], [...z, -dot(z, position)]];
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) { out[c * 4] = fx * rows[0][c]; out[c * 4 + 1] = f * rows[1][c]; out[c * 4 + 2] = a * rows[2][c] + (c === 3 ? b : 0); out[c * 4 + 3] = -rows[2][c]; }
  return out;
}
function cylinder(top, bottom, tall, sides) {
  const vertices = [];
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [i, i + 1].map((k) => (k / sides) * Math.PI * 2);
    const at = (angle, radius, y) => [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
    const side = (angle) => normalize([Math.cos(angle), (bottom - top) / tall, Math.sin(angle)]);
    const h = tall / 2;
    vertices.push(...at(a, bottom, -h), ...side(a), ...at(a, top, h), ...side(a), ...at(b, bottom, -h), ...side(b));
    vertices.push(...at(b, bottom, -h), ...side(b), ...at(a, top, h), ...side(a), ...at(b, top, h), ...side(b));
    vertices.push(0, h, 0, 0, 1, 0, ...at(b, top, h), 0, 1, 0, ...at(a, top, h), 0, 1, 0);
  }
  return new Float32Array(vertices);
}

export function create(canvas, noteCount, particleCount) {
  canvas.width = spec.width;
  canvas.height = spec.height;
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("No float render targets");
  function program(vertex, fragment) {
    const made = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source.trim());
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made));
    const uniforms = {};
    for (let i = 0; i < gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS); i += 1) { const { name } = gl.getActiveUniform(made, i); uniforms[name] = gl.getUniformLocation(made, name); }
    return { made, uniforms, attribute: (name) => gl.getAttribLocation(made, name) };
  }
  function buffer(data, usage = gl.STATIC_DRAW) { const made = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, made); gl.bufferData(gl.ARRAY_BUFFER, data, usage); return made; }
  function attribute(location, stride = 0, offset = 0, divisor = 0) { gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location, 3, gl.FLOAT, false, stride, offset); gl.vertexAttribDivisor(location, divisor); }
  function geometry(setup) { const array = gl.createVertexArray(); gl.bindVertexArray(array); setup(); gl.bindVertexArray(null); return array; }
  function target(w, h, depth) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (depth) { const store = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, store); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, store); }
    return { texture, frame, w, h };
  }

  const road = program(spec.highwayVertex, spec.highwayFragment);
  const spark = program(spec.particleVertex, spec.particleFragment);
  const note = program(noteVertex, noteFragment);
  const down = program(screenVertex, downFragment);
  const up = program(screenVertex, upFragment);
  const final = program(screenVertex, finalFragment);
  const far = -spec.length;
  const roadShape = geometry(() => { buffer(new Float32Array([-2.5, 0, 2, 2.5, 0, 2, -2.5, 0, far, 2.5, 0, far])); attribute(road.attribute("position")); });
  const sparkShape = geometry(() => { buffer(spec.particleSeeds(particleCount)); attribute(spark.attribute("position")); });
  const mesh = cylinder(0.3, 0.42, 0.2, 24);
  const positions = new Float32Array(noteCount * 3);
  let moving;
  const noteShape = geometry(() => {
    buffer(mesh); attribute(note.attribute("position"), 24); attribute(note.attribute("normal"), 24, 12);
    moving = buffer(positions, gl.DYNAMIC_DRAW); attribute(note.attribute("offset"), 0, 0, 1);
    buffer(new Float32Array(Array.from({ length: noteCount }, (_, i) => spec.laneColors[i % 5]).flat())); attribute(note.attribute("tint"), 0, 0, 1);
  });
  const empty = gl.createVertexArray();
  const main = target(spec.width, spec.height, true);
  const levels = [1, 2, 3, 4, 5].map((n) => target(spec.width >> n, spec.height >> n));
  const matrix = viewProjection();

  function pass(tool, source, destination) {
    gl.useProgram(tool.made);
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination?.frame ?? null);
    gl.viewport(0, 0, destination?.w ?? spec.width, destination?.h ?? spec.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, source.texture);
    gl.uniform1i(tool.uniforms.source, 0);
    if (tool.uniforms.texel) gl.uniform2f(tool.uniforms.texel, 1 / source.w, 1 / source.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return {
    gl,
    render(time) {
      spec.placeNotes(positions, time);
      gl.bindBuffer(gl.ARRAY_BUFFER, moving);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
      gl.bindFramebuffer(gl.FRAMEBUFFER, main.frame);
      gl.viewport(0, 0, main.w, main.h);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(road.made);
      gl.uniformMatrix4fv(road.uniforms.viewProjection, false, matrix);
      gl.uniform1f(road.uniforms.time, time);
      gl.bindVertexArray(roadShape);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.useProgram(note.made);
      gl.uniformMatrix4fv(note.uniforms.viewProjection, false, matrix);
      gl.uniform3fv(note.uniforms.eye, spec.camera.position);
      gl.bindVertexArray(noteShape);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.length / 6, noteCount);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(spark.made);
      gl.uniformMatrix4fv(spark.uniforms.viewProjection, false, matrix);
      gl.uniform1f(spark.uniforms.time, time);
      gl.bindVertexArray(sparkShape);
      gl.drawArrays(gl.POINTS, 0, particleCount);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(empty);
      gl.useProgram(down.made);
      levels.forEach((level, i) => { gl.useProgram(down.made); gl.uniform1f(down.uniforms.threshold, i ? 0 : 0.8); pass(down, i ? levels[i - 1] : main, level); });
      gl.enable(gl.BLEND);
      for (let i = levels.length - 1; i > 0; i -= 1) pass(up, levels[i], levels[i - 1]);
      gl.disable(gl.BLEND);
      gl.useProgram(final.made);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, levels[0].texture);
      gl.uniform1i(final.uniforms.bloom, 1);
      pass(final, main, null);
    },
  };
}
