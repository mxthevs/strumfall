// The menu background: slow liquid in shades of gray. It is drawn small and enlarged, which also blurs it.
const STILL = matchMedia("(prefers-reduced-motion: reduce)");
const source = `precision highp float;uniform vec2 size;uniform float time;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float flow(vec2 p){return noise(p)*.82+noise(p*1.9+7.)*.18;}
void main(){vec2 uv=gl_FragCoord.xy/size,p=uv*vec2(1.78,1.)*1.25;float t=time*.17;
  // Each layer pushes the next one around, so the light folds and streams instead of drifting in a straight line
  vec2 a=vec2(flow(p+vec2(t,-t*.6)),flow(p+vec2(5.2-t*.7,1.3+t)));vec2 b=vec2(flow(p+1.9*a+vec2(1.7-t*.9,9.2)),flow(p+1.9*a+vec2(8.3,2.8+t*1.1)));float f=flow(p+2.2*b);
  float light=smoothstep(.3,.86,f);light=light*.8+.45*smoothstep(.3,.8,b.x)*light;
  // Darker to the left and capped everywhere, so that white text stays readable
  float gray=.02+light*mix(.1,.44,smoothstep(.0,.9,uv.x));gray=.37*(1.-exp(-gray*gray*7.-gray*.7));
  gl_FragColor=vec4(vec3(gray)*vec3(.97,1.,1.02)+(hash(gl_FragCoord.xy+time)-.5)/200.,1.);}`;

export function createLiquid(canvas) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "high-performance" }); if (!gl) return { start() {}, stop() {}, draw() {} };
  const program = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"], [gl.FRAGMENT_SHADER, source]]) { const shader = gl.createShader(type); gl.shaderSource(shader, text); gl.compileShader(shader); if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader)); gl.attachShader(program, shader); }
  gl.linkProgram(program); gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, "p"); gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
  canvas.width = 640; canvas.height = 360; gl.viewport(0, 0, 640, 360); gl.uniform2f(gl.getUniformLocation(program, "size"), 640, 360); const clock = gl.getUniformLocation(program, "time");
  let running = false; const draw = (seconds) => { gl.uniform1f(clock, seconds); gl.drawArrays(gl.TRIANGLES, 0, 3); }, frame = (now) => { if (!running) return; draw(20 + now / 1000); if (!STILL.matches) requestAnimationFrame(frame); };
  return { draw, start() { if (!running) { running = true; requestAnimationFrame(frame); } }, stop() { running = false; } };
}
