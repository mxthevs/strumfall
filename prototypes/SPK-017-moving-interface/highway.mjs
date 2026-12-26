// The highway in Three.js. Everything is placed from one origin: x = 0 is the middle of the neck, z = 0 is the strikeline.
// Frets, the thick line, and arriving notes all use z = 0, so they cannot drift apart. One lane is 1 unit wide.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { FXAAPass } from "three/addons/postprocessing/FXAAPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { CopyShader } from "three/addons/shaders/CopyShader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { frets, open, theme } from "./theme.mjs";

const LENGTH = 34, NEAR = 5, MAX = 160;
// An open note is a bar across the whole neck. In a list of lanes, it is the number after the last fret
export const OPEN = 5;
export const patterns = { thorns: "Thorns", rings: "Rings", waves: "Contours", scales: "Scales", chevrons: "Chevrons", none: "Plain" };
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
export function createHighway(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  // A dark hall with a few bright panels, so metal has something to reflect
  const hall = new THREE.Scene(); hall.background = new THREE.Color("#0b0e10");
  for (const [x, y, z, w, h, power] of [[0, 9, -4, 12, 3, 9], [-9, 5, 3, 3, 8, 4], [9, 5, 3, 3, 8, 4], [0, 4, 10, 14, 2, 3]]) { const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide })); panel.position.set(x, y, z); panel.lookAt(0, 0, 0); hall.add(panel); }
  const maker = new THREE.PMREMGenerator(renderer); scene.environment = maker.fromScene(hall, 0.03).texture; maker.dispose();
  // Edges are smoothed before colors are brought into the range of the screen. A reflection many times brighter than white wins every
  // pixel it touches and looks jagged, so brightness is capped from here on for all built-in materials.
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace("vec4( outgoingLight,", "vec4( min( outgoingLight, vec3( 1.6 ) ),");
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 100);
  camera.position.set(0, 5.2, 5.6); camera.rotation.x = THREE.MathUtils.degToRad(-24.5); camera.updateMatrixWorld();
  const key = new THREE.DirectionalLight("#ffffff", 1.6); key.position.set(-2, 8, 4); scene.add(key);

  const u = { time: { value: 0 }, travel: { value: 0 }, beat: { value: 0 }, starOn: { value: 0 }, danger: { value: 0 }, pattern: { value: 0 }, lampA: { value: new THREE.Color() }, lampB: { value: new THREE.Color() }, star: { value: new THREE.Color() } };

  /* The stage behind the neck, in flat screen space 16 by 9 */
  const back = new THREE.Scene(), flat = new THREE.OrthographicCamera(0, 16, 9, 0, -10, 10);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.ShaderMaterial({ uniforms: u, depthWrite: false, vertexShader: "varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 p;uniform float time,beat,starOn,danger;uniform vec3 lampA,lampB,star;${hash}
    float beam(vec2 q,float x,float aim){vec2 d=q-vec2(x,1.04);float along=-d.y;float off=abs(d.x-aim*along*.5625/1.);float w=.006+along*.075;return smoothstep(w,w*.15,off)*smoothstep(1.1,.0,along)*step(0.,along);}
    void main(){vec3 warm=mix(mix(lampA,star,starOn),vec3(1.,.09,.04),danger);vec3 cool=mix(lampB,mix(star,vec3(.35,.02,.01),danger),max(starOn*.7,danger));
      vec3 c=vec3(.006+.012*smoothstep(.2,.9,p.y));c+=vec3(.05)*exp(-pow(length((p-vec2(.5,.62))*vec2(1.5,1.9)),2.)*3.)*(1.+beat*.3);
      for(int i=0;i<6;i++){float f=float(i);float s=sin(time*(.35+starOn*.9)+f*1.7);float b=beam(p,.07+f*.172,s*.75+(2.5-f)*.22);c+=(mod(f,2.)<.5?warm:cool)*b*(.13+.07*beat+.1*starOn)*(danger>.5?.55+.45*sin(time*9.+f*2.):1.);}
      c+=(noise(p*vec2(5.,3.)+time*.08)-.5)*.012;float deck=smoothstep(.475,.47,p.y);c=mix(c,c*.3+vec3(.009),deck);gl_FragColor=vec4(max(c,0.),1.);}` }));
  wall.position.set(8, 4.5, -5); back.add(wall);
  const crowd = [[3, 2.9, "#262626", 1.02], [8, 1.75, "#0d0d0d", 1.15]].map(([seed, y, color, size], i) => {
    const make = (map, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(16.6 * size, 2.05 * size), new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false })); m.position.set(8, y, z); back.add(m); return m; };
    return { arms: make(arms(seed + 1), -3 + i), heads: make(heads(seed), -2.9 + i), y };
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.4), new THREE.MeshBasicMaterial({ color: "#0d0d0d" })); floor.position.set(8, 0.4, -0.5); back.add(floor);

  /* The neck */
  const neck = new THREE.Mesh(new THREE.PlaneGeometry(5.1, LENGTH + NEAR).rotateX(-Math.PI / 2).translate(0, 0, (NEAR - LENGTH) / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, vertexShader: "varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 p;uniform float time,travel,beat,starOn;uniform int pattern;uniform vec3 star;float aa;${hash}
    float line(float d,float w){float f=fwidth(d);return smoothstep(w+f,w-f*.2,abs(d));}
    float cut(float d,float w){return smoothstep(w+aa,w-aa,abs(d));}
    float blade(vec2 q,vec2 c,float r,float from,float span,float w){vec2 v=q-c;float t=mod(atan(v.y,v.x)-from,6.2832)/span;return t<1.?cut(length(v)-r,w*sin(3.1416*t)+.004)*smoothstep(0.,.12,t)*smoothstep(1.,.88,t):0.;}
    // Every pattern returns 1 inside a groove and 0 outside
    float groove(vec2 g){float o=0.;
      if(pattern==1){vec2 q=vec2(abs(g.x),mod(g.y,7.)-3.5);float m=blade(q,vec2(2.,.9),1.7,2.1,2.1,.1);m=max(m,blade(q,vec2(2.3,-1.1),1.35,1.8,2.2,.085));m=max(m,blade(q,vec2(-.35,2.1),1.5,-.9,2.,.09));m=max(m,blade(q,vec2(.2,-2.5),1.25,-.3,2.1,.08));m=max(m,blade(q,vec2(1.5,2.6),.62,.6,3.6,.06));m=max(m,blade(q,vec2(1.45,-.35),.5,3.4,3.4,.05));o=max(m,cut(q.x,max(0.,.11*(1.-abs(q.y)/2.2)))*step(abs(q.y),2.2));}
      else if(pattern==2){float cell=floor(g.y/7.);vec2 q=vec2(g.x-(hash(vec2(cell,1.))-.5)*2.6,mod(g.y,7.)-3.5);float r=length(q)+.09*sin(atan(q.y,q.x)*5.+length(q)*2.);o=cut((fract(r*1.55)-.5)/1.55,.03)*smoothstep(3.6,2.6,r);}
      else if(pattern==3){float n=noise(g*vec2(.55,.42))*7.;o=cut((fract(n)-.5)*.5,.045);}
      else if(pattern==4){vec2 q=vec2(g.x,g.y*2.);float row=floor(q.y);float x=fract(q.x+.5*mod(row,2.))-.5;o=cut(length(vec2(x,(q.y-row)*.5))-.47,.022);}
      else if(pattern==5){float d=mod(g.y+abs(g.x)*.75,3.5);o=max(cut(d-1.,.07),cut(d-1.32,.025));}
      return o;}
    void main(){vec2 g=vec2(p.x,p.y-travel);aa=max(.006,fwidth(p.y)*.6);float grain=.88+.24*noise(vec2(p.x*22.,g.y*1.3));vec3 c=mix(vec3(.011),vec3(.026),smoothstep(2.6,0.,abs(p.x)))*grain;
      // Notched: the groove is gray, one edge catches the light and the other is in shadow
      float near=smoothstep(.22,.05,aa),m=groove(g),edge=groove(g+vec2(.022,.03))-groove(g-vec2(.022,.03));c=mix(c,vec3(.036)*grain,m*near);c=max(c+vec3(.055)*edge*near,vec3(.003));
      c+=star*starOn*(.035+.075*smoothstep(1.5,2.5,abs(p.x))+.02*beat);
      for(int i=0;i<5;i++)c+=vec3(.15)*line(p.x-float(i)+2.,.016);
      float bar=abs(mod(g.y+3.5,7.)-3.5),half_=abs(mod(g.y+1.75,3.5)-1.75);c+=vec3(.34)*line(bar,.045)+vec3(.09)*line(half_,.022);
      float fade=smoothstep(-${LENGTH}.,-${LENGTH - 13}.,p.y);gl_FragColor=vec4(c,fade*smoothstep(2.56,2.53,abs(p.x)));}` }));
  scene.add(neck);
  const fadeFar = (material, liquid = false, wave = false) => {
    material.transparent = true; material.customProgramCacheKey = () => `far-${liquid}-${wave}`;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.time = u.time; shader.uniforms.waveA = { value: new THREE.Color(open) }; shader.uniforms.waveB = u.star;
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying float farZ;varying vec3 local;varying float lane;").replace("#include <project_vertex>", "#include <project_vertex>\nfarZ=-mvPosition.z;local=position;lane=0.;\n#ifdef USE_INSTANCING\nlane=instanceMatrix[3].x;\n#endif");
      // Liquid: slow swirls of light and dark inside the glass
      const swirl = liquid ? "vec2 q=vec2(local.x*3.4+lane*2.7,local.z*7.+local.y*3.);float w=noise(q+vec2(time*.7,-time*.35));float f=noise(q*vec2(1.3,1.9)+w*2.6-vec2(time*.9,0.));float streak=smoothstep(.5,.78,f);outgoingLight=outgoingLight*(.2+.45*w)+diffuseColor.rgb*(.04+.8*streak)+vec3(.22)*streak*streak;" : "";
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying float farZ;varying vec3 local;varying float lane;uniform float time;uniform vec3 waveA,waveB;\n${hash}`).replace("#include <color_fragment>", wave ? "#include <color_fragment>\ndiffuseColor.rgb=mix(waveB,waveA,pow(.5+.5*cos(6.2832*(local.x/4.6+time/.8)),1.6));" : "#include <color_fragment>").replace("#include <opaque_fragment>", `${swirl}\n#include <opaque_fragment>\ngl_FragColor.a*=smoothstep(${(LENGTH + 3).toFixed(1)},${(LENGTH - 9).toFixed(1)},farZ);`);
    };
    return material;
  };
  const steel = fadeFar(new THREE.MeshStandardMaterial({ color: "#cdd3d2", metalness: 1, roughness: 0.28 }));
  for (const side of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, LENGTH + NEAR), steel); rail.position.set(side * 2.6, 0.04, (NEAR - LENGTH) / 2); scene.add(rail); }
  // The thick line is centered on z = 0, exactly under the frets
  const line = new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.05, 0.4), new THREE.MeshStandardMaterial({ color: "#9aa3a1", metalness: 1, roughness: 0.38 })); line.position.y = 0.02; scene.add(line);

  /* Meters: one fluorescent tube on each side of the neck. They are real cylinders, so the perspective is that of the neck */
  const chrome = new THREE.MeshStandardMaterial({ color: "#dfe4e3", metalness: 1, roughness: 0.3, envMapIntensity: 0.42 });
  const TUBE = 5, tube = (side) => {
    const group = new THREE.Group(); scene.add(group);
    const uniforms = { level: { value: 0 }, color: { value: new THREE.Color() }, power: { value: 1 }, run: { value: 0 }, time: u.time }, z = -0.75 - TUBE / 2, x = side * 2.93;
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, TUBE, 24, 1, true).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms, transparent: true, vertexShader: "varying float along,facing;void main(){along=uv.y;vec4 v=modelViewMatrix*vec4(position,1.);vec3 w=(modelMatrix*vec4(position,1.)).xyz;facing=(dot(normal.xy,normalize(cameraPosition.xy-w.xy)));gl_Position=projectionMatrix*v;}", fragmentShader: `varying float along,facing;uniform float level,power,run,time;uniform vec3 color;
      void main(){float face=clamp(facing,0.,1.);float lit=smoothstep(level+.012,level-.012,along)*step(.004,level);float hum=.96+.04*sin(time*47.);float wave=run*exp(-pow((fract(time*.55)*1.3-.15-along)*9.,2.));
        vec3 on=(color*(.45+.9*face)+vec3(1.1)*pow(face,7.))*power*hum+vec3(.5)*wave;float outline_=smoothstep(0.,.3,face),rim=pow(1.-face,2.)*outline_,shine=smoothstep(.9,.99,face);vec3 off=vec3(.1,.11,.115)+vec3(.42)*rim+vec3(.5)*shine;gl_FragColor=mix(vec4(off,(.34+.5*rim+.4*shine)*outline_),vec4(on,mix(.55,1.,outline_)),lit);}` }));
    glass.position.set(x, 0.1, z); glass.renderOrder = 2; group.add(glass);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, TUBE).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: "varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 p;uniform float level,power;uniform vec3 color;void main(){float x=abs(p.x-.5)*2.;gl_FragColor=vec4(color*.34*power*pow(1.-x,2.)*smoothstep(level+.03,level-.03,p.y)*smoothstep(0.,.03,p.y)*step(.004,level),1.);}" }));
    glow.position.set(x, 0.02, z); glow.renderOrder = 2; group.add(glow);
    for (const end of [-1, 1]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.3, 24).rotateX(Math.PI / 2), chrome); cap.position.set(x, 0.1, z + end * (TUBE / 2 + 0.1)); const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.16), chrome); arm.position.set(side * 2.74, 0.06, z + end * (TUBE / 2 + 0.1)); group.add(cap, arm); }
    return { ...uniforms, group, x, z };
  };
  const crowdMeter = tube(-1), starMeter = tube(1);
  // Star power can be used from this ring on
  const half = new THREE.Mesh(lathe([[0.12, -0.055], [0.15, -0.045], [0.155, 0], [0.15, 0.045], [0.12, 0.055]], 28).rotateX(Math.PI / 2), chrome); half.position.set(starMeter.x, 0.1, starMeter.z); starMeter.group.add(half);

  /* Frets */
  const ringShape = lathe([[0.4, 0], [0.475, 0], [0.485, 0.03], [0.46, 0.065], [0.41, 0.07], [0.4, 0.03]]), wellShape = new THREE.CircleGeometry(0.41, 40).rotateX(-Math.PI / 2);
  const rimShape = lathe([[0.27, 0.05], [0.385, 0.03], [0.395, 0.07], [0.37, 0.115], [0.29, 0.13], [0.27, 0.11]]), insetShape = lathe([[0.235, 0.1], [0.27, 0.115], [0.275, 0.1]]), buttonShape = lathe([[0.24, 0.09], [0.2, 0.12], [0.12, 0.143], [0, 0.15]]), stemShape = new THREE.CylinderGeometry(0.31, 0.33, 0.5, 32, 1, true).translate(0, -0.19, 0);
  const slabShape = (w, h, d, r) => { const s = new THREE.Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }).rotateX(-Math.PI / 2); };
  const outline = (w, d, holes) => { const box = (x, y, hw, hd) => [[x - hw, y - hd], [x + hw, y - hd], [x + hw, y + hd], [x - hw, y + hd]].map(([a, b]) => new THREE.Vector2(a, b)), s = new THREE.Shape(box(0, 0, w / 2, d / 2)); for (const [x, y, hw, hd] of holes) s.holes.push(new THREE.Path(box(x, y, hw, hd).reverse())); return s; };
  // Rectangular frets: a thin border with a bar across the middle, over two panes of dark glass
  const frameShape = new THREE.ExtrudeGeometry(outline(0.84, 0.5, [[0, 0.112, 0.385, 0.093], [0, -0.112, 0.385, 0.093]]), { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 2 }).rotateX(-Math.PI / 2), skirtShape = new THREE.BoxGeometry(0.82, 0.4, 0.48).translate(0, -0.2, 0), paneShape = new THREE.PlaneGeometry(0.8, 0.46).rotateX(-Math.PI / 2).translate(0, 0.012, 0);
  const black = new THREE.MeshStandardMaterial({ color: "#060707", roughness: 0.6 }), stemPaint = new THREE.MeshStandardMaterial({ color: "#3a3f40", metalness: 0.9, roughness: 0.4 });
  // Rectangular style: a metal tray, cut from one piece, that surrounds all frets
  const windows = Array.from({ length: 5 }, (_, i) => [i - 2, 0, 0.455, 0.29]);
  const tray = new THREE.Group(), trayPaint = new THREE.MeshStandardMaterial({ color: "#7b8385", metalness: 1, roughness: 0.4, envMapIntensity: 0.6 }); scene.add(tray);
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(5.06, 0.76, windows), { depth: 0.075, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.025, bevelSegments: 3 }).rotateX(-Math.PI / 2), trayPaint); frame.position.y = 0.035;
  const bed = new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.03, 0.74), black); bed.position.y = 0.012; tray.add(frame, bed);
  const targets = frets.map((color, lane) => {
    const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.3, envMapIntensity: 0.35, emissive: color, emissiveIntensity: 0.06 }), lamp = new THREE.MeshStandardMaterial({ color: "#3d4344", metalness: 0.75, roughness: 0.35, envMapIntensity: 0.6, emissive: color, emissiveIntensity: 0 }), pane = new THREE.MeshStandardMaterial({ color: "#0a0b0b", roughness: 0.25, metalness: 0.2, envMapIntensity: 0.4, emissive: color, emissiveIntensity: 0.05 });
    const round = new THREE.Group(), block = new THREE.Group(), head = new THREE.Group(), lid = new THREE.Group(), well = new THREE.Mesh(wellShape, black); well.position.y = 0.012;
    head.add(new THREE.Mesh(rimShape, chrome), new THREE.Mesh(insetShape, paint), new THREE.Mesh(buttonShape, lamp), new THREE.Mesh(stemShape, stemPaint)); round.add(new THREE.Mesh(ringShape, paint), well, head);
    lid.add(new THREE.Mesh(frameShape, paint), new THREE.Mesh(paneShape, pane), new THREE.Mesh(skirtShape, stemPaint)); block.add(lid);
    for (const group of [round, block]) { group.position.set(laneX(lane), 0.045, 0); scene.add(group); }
    return { round, block, head, lid, paint, lamp, pane, press: 0, core: 0, purple: false };
  });

  /* Notes: one instanced mesh for each part */
  const many = (geometry, material, liquid, wave) => { const mesh = new THREE.InstancedMesh(geometry, fadeFar(material, liquid, wave), MAX); mesh.frustumCulled = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.setColorAt(0, new THREE.Color()); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(mesh); return mesh; };
  const starShape = (outer, inner) => new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? inner : outer; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); }));
  const paintNote = () => new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.7 });
  const white = () => new THREE.MeshStandardMaterial({ color: "#eef0ee", roughness: 0.3, metalness: 0.35 });
  const parts = {
    base: many(lathe([[0, 0], [0.45, 0], [0.475, 0.04], [0.46, 0.09], [0.42, 0.1]]), white()),
    dome: many(lathe([[0.43, 0.09], [0.42, 0.13], [0.36, 0.19], [0.27, 0.23], [0.24, 0.23]]), paintNote()),
    collar: many(lathe([[0.25, 0.22], [0.24, 0.245], [0.17, 0.25], [0.16, 0.22]]), black.clone()),
    cap: many(lathe([[0.18, 0.22], [0.175, 0.29], [0.13, 0.325], [0, 0.335]]), new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.4 })),
    star: many(new THREE.ExtrudeGeometry(starShape(0.47, 0.25), { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.06, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, 0.1, 0), paintNote()),
    border: many(new THREE.ExtrudeGeometry(starShape(0.56, 0.32), { depth: 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshBasicMaterial()),
    // Rectangular style: a glass pill on its side, with liquid inside and metal ends
    pill: many(new THREE.CylinderGeometry(0.17, 0.17, 0.68, 28, 1, true).rotateZ(Math.PI / 2).translate(0, 0.1, 0), new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.45 }), true),
    ends: many(mergeGeometries([-1, 1].map((side) => lathe([[0, 0.12], [0.1, 0.115], [0.16, 0.085], [0.182, 0.05], [0.182, 0], [0.165, -0.01]], 28).rotateZ(side * -Math.PI / 2).translate(side * 0.34, 0.1, 0))), new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.3 })),
    // Open notes, round style: a white base, a black line for strummed notes only, the colored top, and a bright line for hammer-ons
    barBase: many(slabShape(4.74, 0.03, 0.38, 0.18), white()),
    barLine: many(slabShape(4.66, 0.03, 0.3, 0.14).translate(0, 0.045, 0), black.clone()),
    barTop: many(slabShape(4.56, 0.05, 0.19, 0.09).translate(0, 0.065, 0), paintNote()),
    // Star notes: the star power color and purple flow through the bar from right to left, once in 0.8 seconds, as in Clone Hero
    barFlow: many(slabShape(4.56, 0.05, 0.19, 0.09).translate(0, 0.065, 0), paintNote(), false, true),
    barCore: many(slabShape(4.4, 0.01, 0.03, 0.014).translate(0, 0.135, 0), new THREE.MeshBasicMaterial()),
    // Rectangular style: the same glass and liquid as the pills, as one long tube
    tube: many(new THREE.CylinderGeometry(0.13, 0.13, 4.6, 28, 1, true).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.45 }), true),
    tubeFlow: many(new THREE.CylinderGeometry(0.13, 0.13, 4.6, 28, 1, true).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.45 }), true, true),
    // Star notes keep the purple liquid, so that a silver star note played together with them stands out. Long sleeves mark them instead
    sleeves: many(mergeGeometries([-1, 1].map((side) => new THREE.CylinderGeometry(0.14, 0.14, 0.62, 28, 1, true).rotateZ(Math.PI / 2).translate(side * 1.95, 0, 0))), new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.3 })),
    tubeEnds: many(mergeGeometries([-1, 1].map((side) => lathe([[0, 0.16], [0.09, 0.155], [0.135, 0.12], [0.15, 0.08], [0.15, -0.06], [0.135, -0.07]], 28).rotateZ(side * -Math.PI / 2).translate(side * 2.27, 0, 0))), new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.3 })),
  };
  const matrix = new THREE.Matrix4(), size = new THREE.Vector3(), silver = new THREE.Color("#8f999c"), tint = new THREE.Color(), fretColors = [...frets, open].map((f) => new THREE.Color(f)), grey = new THREE.Color("#3a3f3f"), bright = new THREE.Color(1.7, 1.7, 1.7), plain = new THREE.Color("#ffffff"), yellow = new THREE.Color("#ffee10");
  const put = (part, x, z, color, scale = 1, turn = 0) => { const mesh = parts[part], i = mesh.count; if (i >= MAX) return; matrix.makeRotationY(turn).scale(size.setScalar(scale)).setPosition(x, 0.03, z); mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, color); mesh.count = i + 1; };
  const putBar = (part, z, color, y = 0.03, thick = 1) => { const mesh = parts[part], i = mesh.count; if (i >= MAX) return; matrix.makeScale(1, thick, thick).setPosition(0, y, z); mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, color); mesh.count = i + 1; };

  /* Sustains: a ribbon whose shader fakes a round tube, with sparks running along it during star power */
  const ribbon = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
  const tails = Array.from({ length: 28 }, () => {
    const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { color: { value: new THREE.Color() }, held: { value: 0 }, starOn: { value: 0 }, size: { value: 1 }, thin: { value: 0 }, dead: { value: 0 }, whammy: { value: 0 }, time: u.time }, vertexShader: "varying vec2 p;varying float z;void main(){p=uv;vec4 w=modelMatrix*vec4(position,1.);z=w.z;gl_Position=projectionMatrix*viewMatrix*w;}", fragmentShader: `varying vec2 p;varying float z;uniform vec3 color;uniform float held,starOn,size,time,thin,dead,whammy;${hash}
      void main(){float along=p.y*size;float x=(p.x-.5)*2.;
        // Rounded end: the beam narrows like a half circle over its last bit
        float full=mix(.3,.13,thin),left_=(1.-p.y)*size,cap=sqrt(max(0.,1.-pow(1.-min(left_/(full*1.5),1.),2.)));
        // Whammy: the beam splits into two strands that twist around each other. Both ends are loose, and each strand swings by its own changing amount
        float turn=along*2.6-time*9.,reach=whammy*.62,body=mix(full,.1,whammy)*cap+.0001,near_=mix(.6,1.,smoothstep(0.,.8,along));
        float a1=reach*near_*(.45+.75*noise(vec2(along*.8-time*2.6,time*.9))),a2=reach*near_*(.45+.75*noise(vec2(along*.65-time*2.1+40.,time*1.2+9.))),lag=.9*(noise(vec2(along*.5-time*1.5,71.))-.5);
        float s1=sin(turn)*a1,s2=-sin(turn+lag)*a2,l1=1./sqrt(1.+pow(cos(turn)*a1*1.3,2.)),l2=1./sqrt(1.+pow(cos(turn+lag)*a2*1.3,2.)),r1=abs(x-s1)*l1/body,r2=abs(x-s2)*l2/body,front=step(0.,cos(turn));
        float soft=clamp(fwidth(x)/body,.07,.9),t1=smoothstep(1.+soft*.6,1.-soft*.6,r1),t2=smoothstep(1.+soft*.6,1.-soft*.6,r2);
        float r=min(r1,r2),tube=max(t1,t2),round=sqrt(max(0.,1.-r*r));
        // The strand behind is darker, which gives the twist depth
        float behind=mix(t1,t2,front)*(1.-mix(t2,t1,front));round*=1.-.55*behind*whammy;vec3 c=color*(.12+.75*round)*tube;c+=vec3(1.)*pow(max(0.,1.-abs(x+body*.3)/(body*.3)),3.)*.35*tube*(1.-whammy);
        c+=color*held*(tube*.7+.22*exp(-abs(x)*4.5)*cap+.2*whammy*exp(-min(abs(x-s1),abs(x-s2))*7.)*cap);c+=vec3(1.)*held*.5*smoothstep(.45,.0,r);
        float path=(noise(vec2(along*2.6-time*16.,time*5.))-.5)*1.5+(noise(vec2(along*8.-time*30.,3.))-.5)*.5;float bolt=.035/(abs(x-path)+.03);float path2=(noise(vec2(along*3.4+time*12.,time*7.+9.))-.5)*1.7;bolt+=.02/(abs(x-path2)+.03);
        c+=color*bolt*starOn*(.2+held*.5)*cap*(1.-.7*whammy);c*=mix(1.,.22,dead);float edge=smoothstep(1.,.75,abs(x));float alpha=clamp(tube+max(c.r,max(c.g,c.b))*edge,0.,1.);gl_FragColor=vec4(c*mix(edge,1.,tube),alpha)*smoothstep(-${LENGTH}.,-${LENGTH - 13}.,z);}` });
    const mesh = new THREE.Mesh(ribbon, material); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 1; scene.add(mesh); return mesh;
  });

  /* Sustains of open notes: a clear band over the middle lanes with two bright edges, so that notes on top of it stay readable */
  const bands = Array.from({ length: 6 }, () => {
    const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { color: { value: new THREE.Color() }, held: { value: 0 }, starOn: { value: 0 }, size: { value: 1 }, thin: { value: 0 }, dead: { value: 0 }, whammy: { value: 0 }, time: u.time }, vertexShader: "varying vec2 p;varying float z;void main(){p=uv;vec4 w=modelMatrix*vec4(position,1.);z=w.z;gl_Position=projectionMatrix*viewMatrix*w;}", fragmentShader: `varying vec2 p;varying float z;uniform vec3 color;uniform float held,starOn,size,time,thin,dead,whammy;${hash}
      void main(){float x=(p.x-.5)*4.4,along=p.y*size,left_=(1.-p.y)*size,wide=1.42,body=mix(.085,.05,thin),aa=fwidth(x);
        // At rest, the edges are one outline with a rounded far end
        vec2 q=vec2(abs(x)-wide+.8,max(.8-left_,0.));float outline_=length(max(q,0.))+min(max(q.x,q.y),0.)-.8;float rest=abs(outline_+body);
        // Whammy: both edges come loose and twist around each other, each with its own changing swing
        float turn=along*1.25-time*7.,a1=wide*(.5+.62*noise(vec2(along*.45-time*1.9,time*.8))),a2=wide*(.5+.62*noise(vec2(along*.4-time*1.6+40.,time*1.1+9.))),lag=.8*(noise(vec2(along*.35-time*1.2,71.))-.5);
        float s1=cos(turn)*a1,s2=-cos(turn+lag)*a2,l1=1./sqrt(1.+pow(sin(turn)*a1*1.25,2.)),l2=1./sqrt(1.+pow(sin(turn+lag)*a2*1.25,2.));
        float e1=mix(-wide+body,s1,whammy),e2=mix(wide-body,s2,whammy),d1=abs(x-e1)*mix(1.,l1,whammy),d2=abs(x-e2)*mix(1.,l2,whammy),loose=min(d1,d2),d=mix(rest,loose,smoothstep(0.,.25,whammy));
        float cap=smoothstep(0.,aa+.03,left_),edge=smoothstep(body+aa,body-aa*.5,d)*mix(1.,cap,whammy),inside=mix(smoothstep(aa,-aa,outline_),smoothstep(-aa,aa,x-min(e1,e2))*smoothstep(-aa,aa,max(e1,e2)-x)*cap,whammy);
        float near=exp(-d*5.),round=sqrt(max(0.,1.-pow(min(d/body,1.),2.)));
        vec3 c=color*(edge*(.35+.6*round)+inside*(.05+.16*near)*(1.+held));c+=color*held*(edge*.7+near*.12*mix(inside,1.,whammy*cap));c+=vec3(1.)*held*edge*.35*round;
        float path=(noise(vec2(along*2.2-time*14.,time*5.))-.5)*.5,bolt=.02/(abs(abs(x)-wide+.1-path)+.03);c+=color*bolt*starOn*(.15+held*.35)*(1.-whammy)*cap*smoothstep(2.2,1.7,abs(x));
        c*=mix(1.,.22,dead);float alpha=clamp(edge+inside*.34+max(c.r,max(c.g,c.b))*.5,0.,1.);gl_FragColor=vec4(c,alpha)*smoothstep(-${LENGTH}.,-${LENGTH - 13}.,z);}` });
    const mesh = new THREE.Mesh(ribbon, material); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 0.5; scene.add(mesh); return mesh;
  });
  // The hit of an open note: a low flame joins the purple flames of the frets
  const wideFire = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.5).translate(0, 0.6, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { time: u.time, power: { value: 0 }, color: { value: new THREE.Color(open) } }, vertexShader: "varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 p;uniform float time,power;uniform vec3 color;${hash}
    void main(){float x=(p.x-.5)*5.4,y=(p.y-.1)*1.5;float n=noise(vec2(x*2.2,y*3.-time*4.))*.65+noise(vec2(x*5.5,y*6.-time*7.5))*.35;float ends=smoothstep(2.6,2.2,abs(x));float f=smoothstep(.18+n*.85,.0,y)*smoothstep(-.1,.04,y)*ends;
      vec3 c=mix(color,vec3(1.,.95,1.),smoothstep(.8,1.,f)*.45);gl_FragColor=vec4(c*f*f*power*.75,1.);}` })); wideFire.position.set(0, 0.08, 0); wideFire.renderOrder = 4; wideFire.visible = false; scene.add(wideFire);

  /* Fire on the frets, sparks, and lightning along the rails */
  const facing = new THREE.PlaneGeometry(1.7, 2.3).translate(0, 0.95, 0);
  const fires = frets.map((color, lane) => { const m = new THREE.Mesh(facing, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { time: u.time, power: { value: 0 }, color: { value: new THREE.Color(color) }, seed: { value: lane * 7.3 } }, vertexShader: "varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 p;uniform float time,power,seed;uniform vec3 color;${hash}
    void main(){vec2 q=vec2((p.x-.5)*2.,p.y);float n=noise(vec2(q.x*3.+seed,q.y*3.2-time*4.5))*.65+noise(vec2(q.x*7.-seed,q.y*7.-time*8.))*.35;float w=.52*(1.-q.y)*(.35+n)*smoothstep(-.12,.03,q.y);float f=smoothstep(w,w*.2,abs(q.x+(n-.5)*.35*q.y))*smoothstep(1.,.25,q.y+(1.-n)*.45);
      vec3 c=mix(color,vec3(1.,.93,.75),smoothstep(.45,1.,f*(1.1-q.y)));gl_FragColor=vec4(c*f*power*1.15,1.);}` })); m.position.set(laneX(lane), 0.1, 0); m.renderOrder = 4; scene.add(m); return m; });
  const sparks = new THREE.BufferGeometry(), SPARKS = 500, where = new Float32Array(SPARKS * 3), shades = new Float32Array(SPARKS * 3), speed = new Float32Array(SPARKS * 3), life = new Float32Array(SPARKS); where.fill(-99);
  sparks.setAttribute("position", new THREE.BufferAttribute(where, 3)); sparks.setAttribute("color", new THREE.BufferAttribute(shades, 3));
  const dots = new THREE.Points(sparks, new THREE.PointsMaterial({ size: 0.11, map: picture(32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, "#fff"); g.addColorStop(0.45, "#fff"); g.addColorStop(1, "#000"); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); dots.frustumCulled = false; dots.renderOrder = 5; scene.add(dots);
  let spark = 0;
  function burst(lane, color, count) { for (let i = 0; i < count; i += 1) { const k = spark++ % SPARKS, a = Math.random() * 6.3, r = 0.8 + Math.random() * 2.2; where.set([lane === OPEN ? (Math.random() - 0.5) * 4.8 : laneX(lane), 0.25, 0], k * 3); speed.set([Math.cos(a) * r, 2.2 + Math.random() * 4, Math.sin(a) * r], k * 3); life[k] = 0.35 + Math.random() * 0.45; shades.set([color.r * 2.2 + 0.4, color.g * 2.2 + 0.4, color.b * 2.2 + 0.4], k * 3); } }
  const edges = [-1, 1].map((side) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, LENGTH + NEAR).rotateX(-Math.PI / 2).translate(0, 0.13, (NEAR - LENGTH) / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: "varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 p;uniform float starOn,beat;uniform vec3 star;void main(){float x=abs(p.x-.5)*2.;gl_FragColor=vec4(star*starOn*(.75*smoothstep(.16,.06,x)+.22*pow(1.-x,3.))*(.85+.15*beat)*smoothstep(1.,.6,p.y),1.);}" })); m.position.x = side * 2.56; m.renderOrder = 3; scene.add(m); return m; });

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  // Only the stage and the highway are multisampled, in a buffer of their own. Multisampling the later passes as well changed nothing in the picture and took
  // over 40% of the time.
  const smooth = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType, resolveDepthBuffer: false });
  const copy = new FullScreenQuad(new THREE.ShaderMaterial({ ...CopyShader, uniforms: { tDiffuse: { value: smooth.texture }, opacity: { value: 1 } }, depthTest: false, depthWrite: false }));
  const first = new Pass(); first.needsSwap = false; first.setSize = (width, height) => smooth.setSize(width, height);
  first.render = (_, write, read) => {
    const auto = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(smooth); renderer.clear(); renderer.render(back, flat); renderer.clearDepth(); renderer.render(scene, camera);
    renderer.setRenderTarget(read); copy.render(renderer); renderer.autoClear = auto;
  };
  composer.addPass(first);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.3, 1.5); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(new FXAAPass());

  // Draw everything once, so the browser does not prepare shaders in the middle of a song
  const hidden = []; scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  matrix.makeScale(0.001, 0.001, 0.001); for (const mesh of Object.values(parts)) { mesh.setMatrixAt(0, matrix); mesh.count = 1; }
  composer.setSize(64, 36); composer.render(0); for (const o of hidden) o.visible = false;

  let style = "round"; let last = 0; let bend = 0; let openHit = 0;
  u.lampA.value.set(theme.lamps[0]); u.lampB.value.set(theme.lamps[1]); u.star.value.set(theme.star);
  const starColor = new THREE.Color(theme.star);
  return {
    renderer, burst: (lane, starOn, count) => burst(lane, starOn ? starColor : fretColors[lane], count),
    setNoFail(on) { crowdMeter.group.visible = !on; },
    setStyle(next) { style = next; for (const t of targets) { t.round.visible = style === "round"; t.block.visible = style !== "round"; } tray.visible = style !== "round"; line.visible = style === "round"; },
    setPattern(name) { u.pattern.value = { none: 0, thorns: 1, rings: 2, waves: 3, scales: 4, chevrons: 5 }[name] ?? 0; },
    resize(width, height) { renderer.setPixelRatio(1); renderer.setSize(width, height, false); composer.setPixelRatio(1); composer.setSize(width, height); },
    // Screen position of a point on the neck, from 0 to 1. Used to check that things line up.
    project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; },
    // notes: [{ lanes, z, length, hopo, star, held, missed }]; game: { time, travel, beat, starOn, danger, rock, star, ready, pressed, burning }
    draw(notes, game) {
      const step = Math.min(0.05, Math.max(0, game.time - last)); last = game.time;
      u.time.value = game.time; u.travel.value = game.travel; u.beat.value = game.beat; u.starOn.value += ((game.active ? 1 : 0) - u.starOn.value) * Math.min(1, step * 7); u.danger.value += ((game.danger ? 1 : 0) - u.danger.value) * Math.min(1, step * 3);
      for (const mesh of Object.values(parts)) mesh.count = 0;
      if (game.struck[OPEN]) openHit = 0.13; openHit = Math.max(0, openHit - step); const popped = openHit > 0;
      let used = 0, usedBands = 0; bend += ((game.whammy ? 1 : 0) - bend) * Math.min(1, step * 8);
      for (const note of notes) for (const lane of note.lanes) {
        const wide = lane === OPEN, x = wide ? 0 : laneX(lane), color = note.missed ? grey : game.active ? starColor : fretColors[lane];
        if (note.length > 0 && (wide ? usedBands < bands.length : used < tails.length)) {
          const tail = wide ? bands[usedBands++] : tails[used++], start = note.held ? 0 : note.z, q = tail.material.uniforms; tail.visible = note.length > 0.05; tail.position.set(x, wide ? 0.05 : 0.07, start); tail.scale.set(wide ? 4.4 : 1, 1, note.length); q.color.value.copy(color); q.held.value = note.held ? 1 : 0; q.starOn.value = note.missed ? 0 : u.starOn.value; q.size.value = note.length; q.thin.value = style === "round" ? 0 : 1; q.dead.value = note.missed ? 1 : 0; q.whammy.value = note.held ? bend : 0;
        }
        if (note.held) continue;
        if (wide) {
          const mark = note.star && !note.missed ? starColor : plain, hopo = note.hopo && !note.missed, flow = note.star && !note.missed && !game.active;
          if (style === "round") { putBar("barBase", note.z, game.active ? plain : mark); if (!note.hopo) putBar("barLine", note.z, plain); putBar(flow ? "barFlow" : "barTop", note.z, flow ? plain : color); if (hopo) putBar("barCore", note.z, bright); }
          else { const thick = note.lanes.length > 1 ? 0.55 : note.hopo ? 0.6 : 0.75; putBar(flow ? "tubeFlow" : "tube", note.z, flow ? plain : color, 0.13, thick); putBar("tubeEnds", note.z, mark, 0.13, thick); if (note.star && !note.missed) putBar("sleeves", note.z, starColor, 0.13, thick); if (hopo) putBar("barCore", note.z, bright, 0.075); }
          continue;
        }
        const turn = note.star ? game.time * 1.1 + lane : 0;
        if (style === "round") {
          if (note.star) { put("border", x, note.z, note.missed ? grey : game.active ? plain : starColor, 1, turn); put("star", x, note.z, color, 1, turn); } else { put("base", x, note.z, plain); put("dome", x, note.z, color); }
          if (!note.hopo) put("collar", x, note.z, plain); put("cap", x, note.z, note.hopo && !note.missed ? bright : plain);
        } else { const scale = note.hopo ? 0.8 : 1; put("pill", x, note.z, note.star && !game.active && !note.missed ? silver : color, scale); put("ends", x, note.z, note.star && !note.missed ? starColor : plain, scale); }
      }
      while (used < tails.length) tails[used++].visible = false; while (usedBands < bands.length) bands[usedBands++].visible = false;
      for (const mesh of Object.values(parts)) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
      targets.forEach((t, lane) => {
        // A pressed fret rises and lights up, and goes back down when released
        // An open note lifts all frets a little less and turns their centers yellow, as in Clone Hero
        const down = game.pressed[lane] ? 1 : popped ? 0.65 : 0; t.core += ((popped ? 1 : 0) - t.core) * Math.min(1, step * (popped ? 45 : 14)); t.press += (down - t.press) * Math.min(1, step * (down ? 38 : 20)); t.head.position.y = 0.2 * t.press; t.lid.position.y = 0.05 + 0.17 * t.press;
        t.lamp.emissive.copy(fretColors[lane]).lerp(yellow, t.core); t.pane.emissive.copy(t.lamp.emissive); t.lamp.emissiveIntensity = t.press * 0.85 + t.core * 1.35; t.pane.emissiveIntensity = 0.05 + t.press * 0.8 + t.core * 0.6; t.paint.emissiveIntensity = 0.06 + t.press * 0.2;
        fires[lane].position.y = 0.12 + 0.2 * t.press; const fire = fires[lane].material.uniforms; fire.power.value = Math.max(game.burning[lane] ? 0.95 : 0, fire.power.value - step * 5.5); if (game.struck[lane] || game.burning[lane]) t.purple = false; else if (game.struck[OPEN]) t.purple = true; if (game.struck[lane]) fire.power.value = 1.15; else if (game.struck[OPEN]) fire.power.value = 0.75; fire.color.value.copy(game.active ? starColor : fretColors[t.purple ? OPEN : lane]); fires[lane].visible = fire.power.value > 0.01;
        if (game.burning[lane] && Math.random() < step * 40) burst(lane, game.active ? starColor : fretColors[lane], 2);
      });
      const blaze = wideFire.material.uniforms; blaze.power.value = Math.max(game.burning[OPEN] ? 0.5 : 0, blaze.power.value - step * 5.5); if (game.struck[OPEN]) blaze.power.value = 0.7; blaze.color.value.copy(game.active ? starColor : fretColors[OPEN]); wideFire.visible = blaze.power.value > 0.01;
      if (game.burning[OPEN] && Math.random() < step * 40) burst(OPEN, game.active ? starColor : fretColors[OPEN], 2);
      for (let k = 0; k < SPARKS; k += 1) if (life[k] > 0) { life[k] -= step; speed[k * 3 + 1] -= 11 * step; for (let j = 0; j < 3; j += 1) { where[k * 3 + j] += speed[k * 3 + j] * step; shades[k * 3 + j] *= 1 - step * 2; } if (life[k] <= 0) where[k * 3 + 1] = -99; }
      sparks.attributes.position.needsUpdate = true; sparks.attributes.color.needsUpdate = true; for (const e of edges) e.visible = u.starOn.value > 0.02;
      // The crowd tube turns yellow, then red, and flickers when the song is about to end. A light runs along the star tube when it can be used
      crowdMeter.level.value = game.rock; crowdMeter.color.value.set(game.rock < 0.3 ? "#ff2a18" : game.rock < 0.6 ? "#ffc21c" : "#25d964"); crowdMeter.power.value = game.danger ? (Math.sin(game.time * 31) + Math.sin(game.time * 13) > 0.9 ? 0.35 : 0.8 + 0.25 * Math.sin(game.time * 9)) : 1;
      starMeter.level.value = game.star / 6; starMeter.color.value.copy(starColor); starMeter.run.value += ((game.ready || game.active ? 1 : 0) - starMeter.run.value) * Math.min(1, step * 5); starMeter.power.value = game.active ? 1.15 : 1;
      crowd.forEach((c, i) => { const hop = Math.abs(Math.sin(game.time * Math.PI + i)) * 0.13 * game.rock; c.heads.position.y = c.y + hop; c.arms.position.y = c.y - 1.15 + game.rock * 1.75 + hop * 1.8; c.heads.position.x = 8 + Math.sin(game.time * 0.9 + i * 2) * 0.06; });
      composer.render(step);
    },
  };
}
