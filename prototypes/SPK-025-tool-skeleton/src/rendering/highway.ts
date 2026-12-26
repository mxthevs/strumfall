import {
  AmbientLight,
  BoxGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";
export function createHighway(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  const scene = new Scene(),
    camera = new PerspectiveCamera(50, canvas.clientWidth / canvas.clientHeight, 0.1, 50);
  scene.background = new Color("#171226");
  scene.add(new AmbientLight("#ffffff", 3));
  camera.position.set(0, 3, 4);
  camera.lookAt(0, 0, -4);
  const notes = new InstancedMesh(new BoxGeometry(0.7, 0.2, 0.3), new MeshLambertMaterial({ color: "#f4b860" }), 40);
  scene.add(notes);
  const place = new Matrix4();
  return {
    draw(songTime: number) {
      for (let i = 0; i < 40; i += 1)
        notes.setMatrixAt(i, place.makeTranslation((i % 5) - 2, 0, ((((songTime * 4 + i * 0.5) % 20) + 20) % 20) - 18));
      notes.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
      return renderer.info.render.calls;
    },
  };
}
