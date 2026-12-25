import * as spec from "./scene.mjs";

export function create(canvas, noteCount, particleCount) {
  const { BABYLON } = window;
  canvas.width = spec.width;
  canvas.height = spec.height;
  const engine = new BABYLON.Engine(canvas, false, { powerPreference: "high-performance", audioEngine: false }, false);
  engine.setSize(spec.width, spec.height, true);
  const scene = new BABYLON.Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new BABYLON.Color4(0, 0, 0, 1);
  const camera = new BABYLON.FreeCamera("camera", new BABYLON.Vector3(...spec.camera.position), scene);
  camera.fov = (spec.camera.fov * Math.PI) / 180;
  camera.minZ = spec.camera.near;
  camera.maxZ = spec.camera.far;
  camera.setTarget(new BABYLON.Vector3(...spec.camera.target));

  Object.assign(BABYLON.Effect.ShadersStore, { roadVertexShader: spec.highwayVertex, roadFragmentShader: spec.highwayFragment, sparkVertexShader: spec.particleVertex, sparkFragmentShader: spec.particleFragment });
  const shader = (name) => { const material = new BABYLON.ShaderMaterial(name, scene, name, { attributes: ["position"], uniforms: ["viewProjection", "time"] }); material.backFaceCulling = false; return material; };
  const road = BABYLON.MeshBuilder.CreateGround("road", { width: 5, height: spec.length + 2 }, scene);
  road.position.z = 0;
  road.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, 0, -spec.length / 2 + 1));
  road.material = shader("road");

  const note = BABYLON.MeshBuilder.CreateCylinder("note", { diameterTop: 0.6, diameterBottom: 0.84, height: 0.2, tessellation: 24 }, scene);
  const surface = new BABYLON.PBRMetallicRoughnessMaterial("note", scene);
  surface.roughness = 0.3;
  surface.metallic = 0.2;
  note.material = surface;
  note.alwaysSelectAsActiveMesh = true;
  const matrices = new Float32Array(noteCount * 16);
  const colors = new Float32Array(noteCount * 4);
  for (let i = 0; i < noteCount; i += 1) { matrices[i * 16] = matrices[i * 16 + 5] = matrices[i * 16 + 10] = matrices[i * 16 + 15] = 1; colors.set([...spec.laneColors[i % 5], 1], i * 4); }
  note.thinInstanceSetBuffer("matrix", matrices, 16, false);
  note.thinInstanceSetBuffer("color", colors, 4, true);
  const sun = new BABYLON.DirectionalLight("sun", new BABYLON.Vector3(-2, -5, -3), scene);
  sun.intensity = 4;
  const sky = new BABYLON.HemisphericLight("sky", new BABYLON.Vector3(0, 1, 0), scene);
  sky.intensity = 0.6;

  const sparks = new BABYLON.Mesh("sparks", scene);
  const data = new BABYLON.VertexData();
  data.positions = spec.particleSeeds(particleCount);
  data.indices = Array.from({ length: particleCount }, (_, i) => i);
  data.applyToMesh(sparks);
  sparks.material = shader("spark");
  sparks.material.pointsCloud = true;
  sparks.material.alphaMode = BABYLON.Engine.ALPHA_ONEONE;
  sparks.material.needAlphaBlending = () => true;
  sparks.material.disableDepthWrite = true;
  sparks.alwaysSelectAsActiveMesh = true;

  const pipeline = new BABYLON.DefaultRenderingPipeline("effects", true, scene, [camera]);
  pipeline.bloomEnabled = true;
  pipeline.bloomThreshold = 0.8;
  pipeline.bloomWeight = 0.6;
  pipeline.imageProcessing.toneMappingEnabled = true;
  pipeline.imageProcessing.toneMappingType = BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;

  const positions = new Float32Array(noteCount * 3);
  return {
    gl: canvas.getContext("webgl2"),
    ready: () => scene.whenReadyAsync(),
    render(time) {
      road.material.setFloat("time", time);
      sparks.material.setFloat("time", time);
      spec.placeNotes(positions, time);
      for (let i = 0; i < noteCount; i += 1) { matrices[i * 16 + 12] = positions[i * 3]; matrices[i * 16 + 13] = positions[i * 3 + 1]; matrices[i * 16 + 14] = positions[i * 3 + 2]; }
      note.thinInstanceBufferUpdated("matrix");
      engine.beginFrame();
      scene.render();
      engine.endFrame();
    },
  };
}
