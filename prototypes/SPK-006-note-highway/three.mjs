import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import * as spec from "./scene.mjs";

// place fills in note positions; the default is the synthetic pattern
export function create(canvas, noteCount, particleCount, place = spec.placeNotes) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.setSize(spec.width, spec.height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(spec.camera.fov, spec.width / spec.height, spec.camera.near, spec.camera.far);
  camera.position.set(...spec.camera.position);
  camera.lookAt(...spec.camera.target);
  camera.updateMatrixWorld();
  const uniforms = { time: { value: 0 }, viewProjection: { value: new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse) } };

  const road = new THREE.PlaneGeometry(5, spec.length + 2).rotateX(-Math.PI / 2).translate(0, 0, -spec.length / 2 + 1);
  scene.add(new THREE.Mesh(road, new THREE.RawShaderMaterial({ uniforms, vertexShader: spec.highwayVertex, fragmentShader: spec.highwayFragment })));

  const notes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.42, 0.2, 24), new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.2 }), noteCount);
  notes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  notes.frustumCulled = false;
  for (let i = 0; i < noteCount; i += 1) notes.setColorAt(i, new THREE.Color(...spec.laneColors[i % 5]));
  for (let i = 0; i < noteCount; i += 1) notes.setMatrixAt(i, new THREE.Matrix4());
  scene.add(notes);
  const sun = new THREE.DirectionalLight(0xffffff, 4);
  sun.position.set(2, 5, 3);
  scene.add(sun, new THREE.HemisphereLight(0x8899ff, 0x221133, 1.5));

  const sparks = new THREE.BufferGeometry();
  sparks.setAttribute("position", new THREE.BufferAttribute(spec.particleSeeds(particleCount), 3));
  const points = new THREE.Points(sparks, new THREE.RawShaderMaterial({ uniforms, vertexShader: spec.particleVertex, fragmentShader: spec.particleFragment, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  points.frustumCulled = false;
  scene.add(points);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(spec.width, spec.height), 0.6, 0.4, 0.8));
  composer.addPass(new OutputPass());

  const positions = new Float32Array(noteCount * 3);
  return {
    gl: renderer.getContext(),
    render(time) {
      uniforms.time.value = time;
      place(positions, time);
      const matrices = notes.instanceMatrix.array;
      for (let i = 0; i < noteCount; i += 1) { matrices[i * 16 + 12] = positions[i * 3]; matrices[i * 16 + 13] = positions[i * 3 + 1]; matrices[i * 16 + 14] = positions[i * 3 + 2]; }
      notes.instanceMatrix.needsUpdate = true;
      composer.render();
    },
  };
}
