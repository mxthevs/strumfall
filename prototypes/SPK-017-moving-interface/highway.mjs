// The highway in Three.js. Everything is placed from one origin: x = 0 is the middle of the neck, z = 0 is the strikeline.
// Frets, the thick line, and arriving notes all use z = 0, so they cannot drift apart. One lane is 1 unit wide.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { frets } from "./themes.mjs";

const LENGTH = 34, NEAR = 5, MAX = 160;
const laneX = (lane) => lane - 2;
const lathe = (points, parts = 40) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), parts);
const hash = `float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;

function picture(width, height, draw) {
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; draw(canvas.getContext("2d"));
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; return texture;
}
function random(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
const heads = (seed) => picture(2048, 256, (c) => {
  const next = random(seed); c.fillStyle = "#fff";
  for (let x = -20; x < 2068; x += 40 + next() * 22) { const y = 62 + next() * 50, r = 17 + next() * 7; c.beginPath(); c.ellipse(x, y, r, r * 1.2, 0, 0, 7); c.fill(); c.beginPath(); c.roundRect(x - r * 1.9, y + r * 1.1, r * 3.8, 260, r * 1.4); c.fill(); }
});
const arms = (seed) => picture(2048, 256, (c) => {
  const next = random(seed); c.strokeStyle = "#fff"; c.lineCap = "round";
  for (let x = 10; x < 2040; x += 44 + next() * 60) { const top = 20 + next() * 70, lean = (next() - 0.5) * 40; c.lineWidth = 13; c.beginPath(); c.moveTo(x, 256); c.quadraticCurveTo(x + lean, 160, x + lean * 0.6, top + 16); c.stroke(); c.lineWidth = 17; c.beginPath(); c.moveTo(x + lean * 0.6, top + 12); c.lineTo(x + lean * 0.6, top); c.stroke(); }
});
const speakers = () => picture(512, 512, (c) => {
  for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256]]) {
    c.fillStyle = "#39403f"; c.beginPath(); c.roundRect(x + 4, y + 4, 248, 248, 10); c.fill(); c.fillStyle = "#151918"; c.beginPath(); c.roundRect(x + 12, y + 12, 232, 232, 6); c.fill();
    for (const [i, j] of [[70, 70], [186, 70], [70, 186], [186, 186]]) { const g = c.createRadialGradient(x + i, y + j, 2, x + i, y + j, 48); g.addColorStop(0, "#070909"); g.addColorStop(0.35, "#333b39"); g.addColorStop(0.42, "#0d1110"); g.addColorStop(1, "#2a3230"); c.fillStyle = g; c.beginPath(); c.arc(x + i, y + j, 48, 0, 7); c.fill(); }
  }
});

export function createHighway(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  // A dark hall with a few bright panels, so metal has something to reflect
  const hall = new THREE.Scene(); hall.background = new THREE.Color("#0b0e10");
  for (const [x, y, z, w, h, power] of [[0, 9, -4, 12, 3, 9], [-9, 5, 3, 3, 8, 4], [9, 5, 3, 3, 8, 4], [0, 4, 10, 14, 2, 3]]) { const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide })); panel.position.set(x, y, z); panel.lookAt(0, 0, 0); hall.add(panel); }
  const maker = new THREE.PMREMGenerator(renderer); scene.environment = maker.fromScene(hall, 0.03).texture; maker.dispose();
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 100);
  camera.position.set(0, 5.2, 5.6); camera.rotation.x = THREE.MathUtils.degToRad(-24.5); camera.updateMatrixWorld();
  const key = new THREE.DirectionalLight("#ffffff", 2.4); key.position.set(-2, 8, 4); scene.add(key);

  const u = { time: { value: 0 }, travel: { value: 0 }, beat: { value: 0 }, starOn: { value: 0 }, danger: { value: 0 }, a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, lampA: { value: new THREE.Color() }, lampB: { value: new THREE.Color() }, star: { value: new THREE.Color() } };

  /* The stage behind the neck, in flat screen space 16 by 9 */
  const back = new THREE.Scene(), flat = new THREE.OrthographicCamera(0, 16, 9, 0, -10, 10);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.ShaderMaterial({ uniforms: u, depthWrite: false, vertexShader: "varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 p;uniform float time,beat,starOn,danger;uniform vec3 lampA,lampB,star;${hash}
    float beam(vec2 q,float x,float aim){vec2 d=q-vec2(x,1.04);float along=-d.y;float off=abs(d.x-aim*along*.5625/1.);float w=.006+along*.075;return smoothstep(w,w*.15,off)*smoothstep(1.1,.0,along)*step(0.,along);}
    void main(){vec3 warm=mix(mix(lampA,star,starOn),vec3(1.,.09,.04),danger);vec3 cool=mix(lampB,mix(star,vec3(.35,.02,.01),danger),max(starOn*.7,danger));
      vec3 c=mix(vec3(.004,.006,.007),cool*.045,smoothstep(.2,.9,p.y));c+=warm*.16*exp(-pow(length((p-vec2(.5,.62))*vec2(1.5,1.9)),2.)*3.)*(1.+beat*.35);
      for(int i=0;i<6;i++){float f=float(i);float s=sin(time*(.35+starOn*.9)+f*1.7);float b=beam(p,.07+f*.172,s*.75+(2.5-f)*.22);c+=(mod(f,2.)<.5?warm:cool)*b*(.2+.12*beat+.22*starOn)*(danger>.5?.55+.45*sin(time*9.+f*2.):1.);}
      c+=(noise(p*vec2(5.,3.)+time*.08)-.5)*.012;float deck=smoothstep(.475,.47,p.y);c=mix(c,c*.3+vec3(.012,.009,.007),deck);gl_FragColor=vec4(max(c,0.),1.);}` }));
  wall.position.set(8, 4.5, -5); back.add(wall);
  const stackMap = speakers(); for (const x of [2.55, 13.45]) { const stack = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9), new THREE.MeshBasicMaterial({ map: stackMap, color: "#8d8d8d", transparent: true })); stack.position.set(x, 5.65, -4); back.add(stack); }
  const crowd = [[3, 2.9, "#232628", 1.02], [8, 1.75, "#0c0e0f", 1.15]].map(([seed, y, color, size], i) => {
    const make = (map, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(16.6 * size, 2.05 * size), new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false })); m.position.set(8, y, z); back.add(m); return m; };
    return { arms: make(arms(seed + 1), -3 + i), heads: make(heads(seed), -2.9 + i), y };
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.4), new THREE.MeshBasicMaterial({ color: "#0c0e0f" })); floor.position.set(8, 0.4, -0.5); back.add(floor);

  /* The neck */
  const neck = new THREE.Mesh(new THREE.PlaneGeometry(5.1, LENGTH + NEAR).rotateX(-Math.PI / 2).translate(0, 0, (NEAR - LENGTH) / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, vertexShader: "varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 p;uniform float time,travel,beat,starOn;uniform vec3 a,b,star;${hash}
    float line(float d,float w){float f=fwidth(d);return smoothstep(w+f,w-f*.2,abs(d));}
    float rings(vec2 q){float r=length(q)+.09*sin(atan(q.y,q.x)*5.+length(q)*2.);float d=fract(r*1.55)-.5;return line(d,.045)*smoothstep(4.2,.3,r);}
    void main(){float s=p.y-travel;vec3 c=mix(vec3(.011,.013,.014),vec3(.03,.033,.035),smoothstep(2.6,0.,abs(p.x)))*(.85+.3*noise(vec2(p.x*22.,s*1.3)));
      float cell=floor(s/7.),q=mod(s,7.)-3.5;c+=mix(a,b,mod(cell,2.))*rings(vec2(p.x-(hash(vec2(cell,1.))-.5)*2.6,q))*.22;
      c+=star*starOn*(.1+.09*noise(vec2(p.x*2.,s*.5-time*4.))+.05*beat);
      for(int i=0;i<5;i++)c+=vec3(.2,.22,.22)*line(p.x-float(i)+2.,.016);
      float bar=abs(mod(s+3.5,7.)-3.5),half_=abs(mod(s+1.75,3.5)-1.75);c+=vec3(.42)*line(bar,.05)+vec3(.12)*line(half_,.022);
      float fade=smoothstep(-${LENGTH}.,-${LENGTH - 13}.,p.y);gl_FragColor=vec4(c,fade*smoothstep(2.56,2.53,abs(p.x)));}` }));
  scene.add(neck);
  const fadeFar = (material) => { material.transparent = true; material.onBeforeCompile = (shader) => { shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying float farZ;").replace("#include <project_vertex>", "#include <project_vertex>\nfarZ=-mvPosition.z;"); shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float farZ;").replace("#include <opaque_fragment>", `#include <opaque_fragment>\ngl_FragColor.a*=smoothstep(${(LENGTH + 3).toFixed(1)},${(LENGTH - 9).toFixed(1)},farZ);`); }; return material; };
  const steel = fadeFar(new THREE.MeshStandardMaterial({ color: "#cdd3d2", metalness: 1, roughness: 0.28 }));
  for (const side of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, LENGTH + NEAR), steel); rail.position.set(side * 2.6, 0.04, (NEAR - LENGTH) / 2); scene.add(rail); }
  // The thick line is centered on z = 0, exactly under the frets
  const line = new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.05, 0.4), new THREE.MeshStandardMaterial({ color: "#9aa3a1", metalness: 1, roughness: 0.38 })); line.position.y = 0.02; scene.add(line);

  /* Meters along the edges: crowd on the left, star power on the right */
  const meter = (side, count, span) => Array.from({ length: count }, (_, i) => {
    const size = span / count, bar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, size * 0.84), new THREE.MeshBasicMaterial({ color: "#222" })); bar.position.set(side * 2.9, 0.02, 0.35 - size * (i + 0.5)); scene.add(bar); return bar;
  });
  const crowdMeter = meter(-1, 12, 15), starMeter = meter(1, 6, 15);

  /* Frets */
  const ringShape = lathe([[0.3, 0], [0.46, 0], [0.475, 0.07], [0.44, 0.15], [0.38, 0.16], [0.36, 0.1]]), innerShape = lathe([[0.24, 0.02], [0.36, 0.02], [0.37, 0.12], [0.33, 0.15], [0.27, 0.13], [0.25, 0.03]]);
  const pistonShape = lathe([[0, 0.17], [0.15, 0.165], [0.2, 0.13], [0.21, 0]]), wellShape = new THREE.CircleGeometry(0.3, 32).rotateX(-Math.PI / 2);
  const slabShape = (w, h, d, r) => { const s = new THREE.Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }).rotateX(-Math.PI / 2); };
  const frameShape = (() => { const s = new THREE.Shape([[-0.47, -0.25], [0.47, -0.25], [0.47, 0.25], [-0.47, 0.25]].map(([x, y]) => new THREE.Vector2(x, y))); s.holes.push(new THREE.Path([[-0.38, -0.16], [-0.38, 0.16], [0.38, 0.16], [0.38, -0.16]].map(([x, y]) => new THREE.Vector2(x, y)))); return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }).rotateX(-Math.PI / 2); })();
  const black = new THREE.MeshStandardMaterial({ color: "#050606", roughness: 0.6 }), chrome = new THREE.MeshStandardMaterial({ color: "#eef2f1", metalness: 1, roughness: 0.22, envMapIntensity: 0.6 });
  const targets = frets.map((color, lane) => {
    const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.45, envMapIntensity: 0.55, emissive: color, emissiveIntensity: 0.1 }), cap = new THREE.MeshStandardMaterial({ color: "#59605f", metalness: 0.9, roughness: 0.3, emissive: color, emissiveIntensity: 0 });
    const round = new THREE.Group(), block = new THREE.Group(), well = new THREE.Mesh(wellShape, black); well.position.y = 0.055;
    const piston = new THREE.Mesh(pistonShape, cap); round.add(new THREE.Mesh(ringShape, paint), new THREE.Mesh(innerShape, chrome), well, piston);
    const pad = new THREE.Mesh(slabShape(0.7, 0.05, 0.26, 0.04), cap); block.add(new THREE.Mesh(frameShape, paint), pad);
    for (const group of [round, block]) { group.position.set(laneX(lane), 0.045, 0); scene.add(group); }
    return { round, block, piston, pad, paint, cap, press: 0, glow: 0 };
  });

  /* Notes: one instanced mesh for each part */
  const many = (geometry, material) => { const mesh = new THREE.InstancedMesh(geometry, fadeFar(material), MAX); mesh.frustumCulled = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.setColorAt(0, new THREE.Color()); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(mesh); return mesh; };
  const starPoints = Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.27 : 0.53; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
  const paintNote = () => new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.7 });
  const white = () => new THREE.MeshStandardMaterial({ color: "#eef0ee", roughness: 0.3, metalness: 0.35 });
  const parts = {
    base: many(lathe([[0, 0], [0.45, 0], [0.475, 0.04], [0.46, 0.09], [0.42, 0.1]]), white()),
    dome: many(lathe([[0.43, 0.09], [0.42, 0.13], [0.36, 0.19], [0.27, 0.23], [0.24, 0.23]]), paintNote()),
    collar: many(lathe([[0.25, 0.22], [0.24, 0.245], [0.17, 0.25], [0.16, 0.22]]), black.clone()),
    cap: many(lathe([[0.18, 0.22], [0.175, 0.29], [0.13, 0.325], [0, 0.335]]), new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.4 })),
    star: many(new THREE.ExtrudeGeometry(new THREE.Shape(starPoints), { depth: 0.09, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, 0.12, 0), paintNote()),
    slab: many(slabShape(0.88, 0.12, 0.34, 0.06), white()), face: many(slabShape(0.72, 0.1, 0.24, 0.04).translate(0, 0.09, 0), paintNote()),
  };
  const matrix = new THREE.Matrix4(), tint = new THREE.Color(), fretColors = frets.map((f) => new THREE.Color(f)), grey = new THREE.Color("#3a3f3f"), bright = new THREE.Color(3.2, 3.2, 3.2), plain = new THREE.Color("#ffffff");
  const put = (part, x, z, color, scale = 1) => { const mesh = parts[part], i = mesh.count; if (i >= MAX) return; matrix.makeScale(scale, scale, scale).setPosition(x, 0.03, z); mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, color); mesh.count = i + 1; };

  /* Sustains: a ribbon whose shader fakes a round tube, with sparks running along it during star power */
  const ribbon = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
  const tails = Array.from({ length: 28 }, () => {
    const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { color: { value: new THREE.Color() }, held: { value: 0 }, starOn: { value: 0 }, size: { value: 1 }, thin: { value: 0 }, dead: { value: 0 }, time: u.time }, vertexShader: "varying vec2 p;varying float z;void main(){p=uv;vec4 w=modelMatrix*vec4(position,1.);z=w.z;gl_Position=projectionMatrix*viewMatrix*w;}", fragmentShader: `varying vec2 p;varying float z;uniform vec3 color;uniform float held,starOn,size,time,thin,dead;${hash}
      void main(){float along=p.y*size;float x=(p.x-.5)*2.;float body=mix(.3,.13,thin);float r=abs(x)/body;float tube=smoothstep(1.04,.94,r);float round=sqrt(max(0.,1.-r*r));vec3 c=color*(.12+.75*round)*tube;c+=vec3(1.)*pow(max(0.,1.-abs(x+body*.3)/(body*.3)),3.)*.35*tube;
        c+=color*held*(tube*1.3+.55*exp(-abs(x)*4.5));c+=vec3(1.)*held*.75*smoothstep(.45,.0,r);
        float path=(noise(vec2(along*2.6-time*16.,time*5.))-.5)*1.5+(noise(vec2(along*8.-time*30.,3.))-.5)*.5;float bolt=.035/(abs(x-path)+.03);float path2=(noise(vec2(along*3.4+time*12.,time*7.+9.))-.5)*1.7;bolt+=.02/(abs(x-path2)+.03);
        c+=color*bolt*starOn*(.35+held*1.5);c*=mix(1.,.22,dead);float edge=smoothstep(1.,.75,abs(x));float alpha=clamp(tube+max(c.r,max(c.g,c.b))*edge,0.,1.);gl_FragColor=vec4(c*mix(edge,1.,tube),alpha)*smoothstep(-${LENGTH}.,-${LENGTH - 13}.,z);}` });
    const mesh = new THREE.Mesh(ribbon, material); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 1; scene.add(mesh); return mesh;
  });

  /* Fire on the frets, sparks, and lightning along the rails */
  const facing = new THREE.PlaneGeometry(1.7, 2.3).translate(0, 0.95, 0);
  const fires = frets.map((color, lane) => { const m = new THREE.Mesh(facing, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { time: u.time, power: { value: 0 }, color: { value: new THREE.Color(color) }, seed: { value: lane * 7.3 } }, vertexShader: "varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 p;uniform float time,power,seed;uniform vec3 color;${hash}
    void main(){vec2 q=vec2((p.x-.5)*2.,p.y);float n=noise(vec2(q.x*3.+seed,q.y*3.2-time*4.5))*.65+noise(vec2(q.x*7.-seed,q.y*7.-time*8.))*.35;float w=.52*(1.-q.y)*(.35+n)*smoothstep(-.02,.12,q.y);float f=smoothstep(w,w*.2,abs(q.x+(n-.5)*.35*q.y))*smoothstep(1.,.25,q.y+(1.-n)*.45);
      vec3 c=mix(color,vec3(1.,.93,.75),smoothstep(.45,1.,f*(1.1-q.y)));gl_FragColor=vec4(c*f*power*1.7,1.);}` })); m.position.set(laneX(lane), 0.1, 0); m.renderOrder = 4; scene.add(m); return m; });
  const sparks = new THREE.BufferGeometry(), SPARKS = 500, where = new Float32Array(SPARKS * 3), shades = new Float32Array(SPARKS * 3), speed = new Float32Array(SPARKS * 3), life = new Float32Array(SPARKS); where.fill(-99);
  sparks.setAttribute("position", new THREE.BufferAttribute(where, 3)); sparks.setAttribute("color", new THREE.BufferAttribute(shades, 3));
  const dots = new THREE.Points(sparks, new THREE.PointsMaterial({ size: 0.075, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); dots.frustumCulled = false; dots.renderOrder = 5; scene.add(dots);
  let spark = 0;
  function burst(lane, color, count) { for (let i = 0; i < count; i += 1) { const k = spark++ % SPARKS, a = Math.random() * 6.3, r = 0.8 + Math.random() * 2.2; where.set([laneX(lane), 0.25, 0], k * 3); speed.set([Math.cos(a) * r, 2.2 + Math.random() * 4, Math.sin(a) * r], k * 3); life[k] = 0.35 + Math.random() * 0.45; shades.set([color.r * 2.2 + 0.4, color.g * 2.2 + 0.4, color.b * 2.2 + 0.4], k * 3); } }
  const bolts = [-1, 1].map((side) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, LENGTH).rotateX(-Math.PI / 2).translate(0, 0.14, -LENGTH / 2 + 3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: "varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 p;uniform float time,starOn;uniform vec3 star;${hash}
    void main(){float y=p.y*34.;float x=(p.x-.5)*2.;float path=(noise(vec2(y*1.3-time*18.,time*6.))-.5)*1.1+(noise(vec2(y*5.-time*31.,2.))-.5)*.5;float b=.045/(abs(x-path)+.035);gl_FragColor=vec4(star*b*starOn*smoothstep(1.,.7,abs(x))*smoothstep(1.,.55,p.y),1.);}` })); m.position.x = side * 2.62; m.renderOrder = 3; scene.add(m); return m; });

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType }));
  composer.addPass(new RenderPass(back, flat)); const over = new RenderPass(scene, camera); over.clear = false; over.clearDepth = true; composer.addPass(over);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.45, 0.92); composer.addPass(bloom); composer.addPass(new OutputPass());

  let theme; let style = "round"; let last = 0;
  const starColor = new THREE.Color(), meterColor = new THREE.Color(), off = new THREE.Color("#1a1f1f");
  return {
    renderer, burst: (lane, starOn, count) => burst(lane, starOn ? starColor : fretColors[lane], count),
    setTheme(next) { theme = next; u.a.value.set(theme.ripple[0]); u.b.value.set(theme.ripple[1]); u.lampA.value.set(theme.lamps[0]); u.lampB.value.set(theme.lamps[1]); u.star.value.set(theme.star); starColor.set(theme.star); },
    setStyle(next) { style = next; for (const t of targets) { t.round.visible = style === "round"; t.block.visible = style !== "round"; } },
    resize(width, height) { renderer.setPixelRatio(1); renderer.setSize(width, height, false); composer.setPixelRatio(1); composer.setSize(width, height); },
    // Screen position of a point on the neck, from 0 to 1. Used to check that things line up.
    project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; },
    // notes: [{ lanes, z, length, hopo, star, held, missed }]; game: { time, travel, beat, starOn, danger, rock, star, ready, pressed, burning }
    draw(notes, game) {
      const step = Math.min(0.05, Math.max(0, game.time - last)); last = game.time;
      u.time.value = game.time; u.travel.value = game.travel; u.beat.value = game.beat; u.starOn.value += ((game.active ? 1 : 0) - u.starOn.value) * Math.min(1, step * 7); u.danger.value += ((game.danger ? 1 : 0) - u.danger.value) * Math.min(1, step * 3);
      for (const mesh of Object.values(parts)) mesh.count = 0;
      let used = 0;
      for (const note of notes) for (const lane of note.lanes) {
        const x = laneX(lane), color = note.missed ? grey : game.active ? starColor : fretColors[lane];
        if (note.length > 0 && used < tails.length) {
          const tail = tails[used++], start = note.held ? 0 : note.z, q = tail.material.uniforms; tail.visible = note.length > 0.05; tail.position.set(x, 0.07, start); tail.scale.set(1, 1, note.length); q.color.value.copy(color); q.held.value = note.held ? 1 : 0; q.starOn.value = note.missed ? 0 : u.starOn.value; q.size.value = note.length; q.thin.value = style === "round" ? 0 : 1; q.dead.value = note.missed ? 1 : 0;
        }
        if (note.held) continue;
        if (style === "round") { put("base", x, note.z, plain); put(note.star ? "star" : "dome", x, note.z, color); if (!note.hopo) put("collar", x, note.z, plain); put("cap", x, note.z, note.hopo && !note.missed ? bright : plain, note.star ? 1.04 : 1); }
        else { put("slab", x, note.z, plain, note.hopo ? 0.8 : 1); put("face", x, note.z, tint.copy(color).multiplyScalar(note.hopo ? 1.7 : 1), note.hopo ? 0.8 : 1); if (note.star) put("cap", x, note.z, bright, 0.75); }
      }
      while (used < tails.length) tails[used++].visible = false;
      for (const mesh of Object.values(parts)) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
      targets.forEach((t, lane) => {
        const down = game.pressed[lane] ? 1 : 0; t.press += (down - t.press) * Math.min(1, step * 30); t.piston.position.y = -0.09 * t.press; t.pad.position.y = 0.05 - 0.05 * t.press; t.cap.emissive.copy(game.active ? starColor : fretColors[lane]); t.cap.emissiveIntensity = t.press * 1.6; t.paint.emissiveIntensity = 0.1 + t.press * 0.5;
        const fire = fires[lane].material.uniforms; fire.power.value = Math.max(game.burning[lane] ? 0.95 : 0, fire.power.value - step * 5.5); if (game.struck[lane]) fire.power.value = 1.15; fire.color.value.copy(game.active ? starColor : fretColors[lane]); fires[lane].visible = fire.power.value > 0.01;
        if (game.burning[lane] && Math.random() < step * 40) burst(lane, game.active ? starColor : fretColors[lane], 2);
      });
      for (let k = 0; k < SPARKS; k += 1) if (life[k] > 0) { life[k] -= step; speed[k * 3 + 1] -= 11 * step; for (let j = 0; j < 3; j += 1) { where[k * 3 + j] += speed[k * 3 + j] * step; shades[k * 3 + j] *= 1 - step * 2; } if (life[k] <= 0) where[k * 3 + 1] = -99; }
      sparks.attributes.position.needsUpdate = true; sparks.attributes.color.needsUpdate = true; for (const b of bolts) b.visible = u.starOn.value > 0.02;
      // The crowd meter fills away from the player, turns yellow then red, and flashes when the song is about to end
      const level = game.rock * crowdMeter.length; meterColor.set(game.rock < 0.3 ? "#ff2a18" : game.rock < 0.6 ? "#ffc21c" : "#25d964"); const flash = game.danger ? 0.65 + 0.9 * (0.5 + 0.5 * Math.sin(game.time * 11)) : 1;
      crowdMeter.forEach((bar, i) => { const on = Math.max(0, Math.min(1, level - i)); bar.material.color.lerpColors(off, meterColor, on > 0 ? 0.25 + on * 0.75 : 0).multiplyScalar(on > 0 ? 1.25 * flash : 1); });
      // Star power: a light runs along the filled part when it can be used
      starMeter.forEach((bar, i) => { const on = Math.max(0, Math.min(1, game.star - i)), run = game.ready || game.active ? 0.9 * Math.max(0, 1 - Math.abs(((game.time * 7) % 9) - i)) : 0; bar.material.color.lerpColors(off, starColor, on > 0 ? 0.25 + on * 0.75 : 0).multiplyScalar(on > 0 ? 1 + run + (game.active ? 0.6 : 0) : 1); });
      crowd.forEach((c, i) => { const hop = Math.abs(Math.sin(game.time * Math.PI + i)) * 0.13 * game.rock; c.heads.position.y = c.y + hop; c.arms.position.y = c.y - 1.15 + game.rock * 1.75 + hop * 1.8; c.heads.position.x = 8 + Math.sin(game.time * 0.9 + i * 2) * 0.06; });
      composer.render(step);
    },
  };
}
