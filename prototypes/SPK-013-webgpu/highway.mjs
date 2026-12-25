// The SPK-006 scene rebuilt for Three.js's WebGPURenderer, which needs its own shader language (TSL)
import * as THREE from "three/webgpu";
import { abs, cos, exp, float, floor, fract, instancedBufferAttribute, mix, pass, positionGeometry, sin, smoothstep, uniform, uv, vec3 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import * as spec from "/scene.mjs";

export async function create(canvas, noteCount, particleCount, forceWebGL) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.setSize(spec.width, spec.height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  await renderer.init();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(spec.camera.fov, spec.width / spec.height, spec.camera.near, spec.camera.far);
  camera.position.set(...spec.camera.position);
  camera.lookAt(...spec.camera.target);
  const time = uniform(0);

  const road = new THREE.MeshBasicNodeMaterial();
  const { x, z } = positionGeometry;
  const string = smoothstep(0.03, 0, abs(fract(x).sub(0.5)));
  const beat = smoothstep(0.06, 0, abs(fract(z.sub(time.mul(12)).div(6)).sub(0.5)).mul(6));
  const strike = exp(abs(z).mul(-3));
  const haze = sin(x.mul(2).add(z.mul(0.6)).sub(time.mul(3))).mul(sin(z.mul(0.9).add(time))).mul(0.5).add(0.5);
  road.colorNode = vec3(0.015, 0.02, 0.05).add(vec3(0.05, 0.02, 0.12).mul(haze)).add(vec3(0.25).mul(string)).add(vec3(0.3, 0.35, 0.5).mul(beat)).add(vec3(0.3, 0.8, 2).mul(strike)).mul(smoothstep(-spec.length, -10, z));
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(5, spec.length + 2).rotateX(-Math.PI / 2).translate(0, 0, -spec.length / 2 + 1), road));

  const notes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.42, 0.2, 24), new THREE.MeshStandardNodeMaterial({ roughness: 0.3, metalness: 0.2 }), noteCount);
  notes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  notes.frustumCulled = false;
  for (let i = 0; i < noteCount; i += 1) { notes.setColorAt(i, new THREE.Color(...spec.laneColors[i % 5])); notes.setMatrixAt(i, new THREE.Matrix4()); }
  scene.add(notes);
  const sun = new THREE.DirectionalLight(0xffffff, 4);
  sun.position.set(2, 5, 3);
  scene.add(sun, new THREE.HemisphereLight(0x8899ff, 0x221133, 1.5));

  // WebGPU draws points at one pixel only, so sparks are sprites here
  const seed = instancedBufferAttribute(new THREE.InstancedBufferAttribute(spec.particleSeeds(particleCount), 3));
  const life = fract(seed.x.add(time.mul(seed.y.add(0.6))));
  const angle = seed.y.mul(6.2832);
  const reach = life.mul(seed.x.add(0.4));
  const edge = float(1).sub(uv().sub(0.5).length().mul(2)).max(0);
  const spark = new THREE.SpriteNodeMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  spark.positionNode = vec3(floor(seed.z.mul(5)).sub(2).add(cos(angle).mul(reach)), life.mul(2.6).sub(life.mul(life).mul(2.4)).add(0.1), sin(angle).mul(reach));
  spark.scaleNode = float(1).sub(life).mul(0.0518);
  spark.colorNode = mix(vec3(2, 0.7, 0.15), vec3(0.4, 0.9, 2), seed.z).mul(edge).mul(edge).mul(float(1).sub(life));
  const sparks = new THREE.Sprite(spark);
  sparks.count = particleCount;
  sparks.frustumCulled = false;
  scene.add(sparks);

  const pipeline = new THREE.RenderPipeline(renderer);
  const picture = pass(scene, camera).getTextureNode("output");
  pipeline.outputNode = picture.add(bloom(picture, 0.6, 0.4, 0.8));

  const positions = new Float32Array(noteCount * 3);
  const device = renderer.backend.device;
  const gl = device ? null : renderer.getContext();
  const pixel = new Uint8Array(4);
  return {
    backend: device ? "WebGPU" : "WebGL 2",
    finish: device ? () => device.queue.onSubmittedWorkDone() : () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); },
    render(now) {
      time.value = now;
      spec.placeNotes(positions, now);
      const matrices = notes.instanceMatrix.array;
      for (let i = 0; i < noteCount; i += 1) matrices.set(positions.subarray(i * 3, i * 3 + 3), i * 16 + 12);
      notes.instanceMatrix.needsUpdate = true;
      pipeline.render();
    },
  };
}
