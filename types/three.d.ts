// Three.js brings no types. Only what the game and the feasibility application use is described here (ADR-0017)
declare module "three" {
  type Color3 = string | number | Color;
  export class Color {
    constructor(r?: Color3, g?: number, b?: number);
    r: number;
    g: number;
    b: number;
    set(color: Color3): this;
    copy(color: Color): this;
    lerp(color: Color, share: number): this;
  }
  export class Vector2 {
    readonly x: number;
    readonly y: number;
    constructor(x?: number, y?: number);
  }
  export class Vector3 {
    constructor(x?: number, y?: number, z?: number);
    x: number;
    y: number;
    z: number;
    set(x: number, y: number, z: number): this;
    setScalar(value: number): this;
    project(camera: Camera): this;
  }
  export class Sphere {
    constructor(center: Vector3, radius: number);
  }
  export class Matrix4 {
    makeRotationY(angle: number): this;
    makeScale(x: number, y: number, z: number): this;
    setPosition(x: number, y: number, z: number): this;
  }
  export class Object3D {
    readonly position: Vector3;
    readonly rotation: { x: number; y: number; z: number };
    readonly scale: Vector3;
    visible: boolean;
    renderOrder: number;
    frustumCulled: boolean;
    add(...objects: Object3D[]): this;
    lookAt(x: number, y: number, z: number): void;
    traverse(visit: (object: Object3D) => void): void;
    updateMatrixWorld(): void;
  }
  export class Group extends Object3D {}
  export class Scene extends Object3D {
    background: Color | null;
    environment: Texture | null;
  }
  export class Camera extends Object3D {}
  export class PerspectiveCamera extends Camera {
    constructor(fov: number, aspect: number, near: number, far: number);
  }
  export class OrthographicCamera extends Camera {
    constructor(left: number, right: number, top: number, bottom: number, near: number, far: number);
  }
  export class DirectionalLight extends Object3D {
    constructor(color: Color3, intensity: number);
  }

  export class BufferAttribute {
    constructor(array: Float32Array, itemSize: number);
    needsUpdate: boolean;
    setUsage(usage: number): this;
  }
  export class BufferGeometry {
    setAttribute(name: string, attribute: BufferAttribute): this;
    rotateX(angle: number): this;
    rotateZ(angle: number): this;
    translate(x: number, y: number, z: number): this;
  }
  export class PlaneGeometry extends BufferGeometry {
    constructor(width: number, height: number);
  }
  export class BoxGeometry extends BufferGeometry {
    constructor(width: number, height: number, depth: number);
  }
  export class CircleGeometry extends BufferGeometry {
    constructor(radius: number, segments: number);
  }
  export class CylinderGeometry extends BufferGeometry {
    constructor(top: number, bottom: number, height: number, radial: number, rows: number, isOpen: boolean);
  }
  export class LatheGeometry extends BufferGeometry {
    constructor(points: Vector2[], segments: number);
  }
  export class Shape {
    constructor(points?: Vector2[]);
    readonly holes: Shape[];
    getPoints(): Vector2[];
    moveTo(x: number, y: number): this;
    lineTo(x: number, y: number): this;
    quadraticCurveTo(controlX: number, controlY: number, x: number, y: number): this;
  }
  type Extrusion = {
    depth: number;
    bevelEnabled: boolean;
    bevelSize: number;
    bevelThickness: number;
    bevelSegments: number;
  };
  export class ExtrudeGeometry extends BufferGeometry {
    constructor(shape: Shape, options: Extrusion);
  }

  export type Uniforms = Record<string, { value: unknown }>;
  type Shader = { uniforms: Uniforms; vertexShader: string; fragmentShader: string };
  type MaterialOptions = {
    transparent?: boolean;
    depthWrite?: boolean;
    depthTest?: boolean;
    blending?: number;
    side?: number;
    opacity?: number;
  };
  type Surface = MaterialOptions & {
    color?: Color3;
    map?: Texture;
    metalness?: number;
    roughness?: number;
    envMapIntensity?: number;
    emissive?: Color3;
    emissiveIntensity?: number;
  };
  export class Material {
    transparent: boolean;
    customProgramCacheKey: () => string;
    onBeforeCompile: (shader: Shader) => void;
    clone(): this;
  }
  export class MeshBasicMaterial extends Material {
    constructor(options?: Surface);
  }
  export class MeshStandardMaterial extends Material {
    constructor(options?: Surface);
    readonly emissive: Color;
    emissiveIntensity: number;
  }
  export class MeshPhysicalMaterial extends MeshStandardMaterial {
    constructor(options?: Surface & { clearcoat?: number; clearcoatRoughness?: number });
  }
  export class PointsMaterial extends Material {
    constructor(options: Surface & { size: number; vertexColors: boolean });
  }
  export class ShaderMaterial<Values extends Uniforms = Uniforms> extends Material {
    constructor(options: MaterialOptions & { uniforms: Values; vertexShader: string; fragmentShader: string });
    readonly uniforms: Values;
  }

  export class Mesh<Paint extends Material = Material> extends Object3D {
    constructor(geometry: BufferGeometry, material: Paint);
    readonly material: Paint;
  }
  export class InstancedMesh extends Mesh {
    constructor(geometry: BufferGeometry, material: Material, most: number);
    count: number;
    boundingSphere: Sphere | null;
    readonly instanceMatrix: BufferAttribute;
    readonly instanceColor: BufferAttribute | null;
    setMatrixAt(index: number, matrix: Matrix4): void;
    setColorAt(index: number, color: Color): void;
  }
  export class Points extends Object3D {
    constructor(geometry: BufferGeometry, material: Material);
  }

  export class Texture {
    colorSpace: string;
    anisotropy: number;
  }
  export class CanvasTexture extends Texture {
    constructor(canvas: HTMLCanvasElement);
  }
  export class WebGLRenderTarget {
    constructor(
      width: number,
      height: number,
      options: { type: number; samples?: number; resolveDepthBuffer?: boolean },
    );
    readonly texture: Texture;
    samples: number;
    setSize(width: number, height: number): void;
    dispose(): void;
  }
  export class WebGLRenderer {
    constructor(options: { canvas: HTMLCanvasElement; powerPreference?: string });
    autoClear: boolean;
    toneMapping: number;
    readonly debug: {
      onShaderError:
        | ((gl: WebGL2RenderingContext, program: WebGLProgram, vertex: WebGLShader, fragment: WebGLShader) => void)
        | null;
    };
    getContext(): WebGL2RenderingContext;
    setPixelRatio(ratio: number): void;
    setSize(width: number, height: number, updateStyle: boolean): void;
    setRenderTarget(target: WebGLRenderTarget | null): void;
    clear(): void;
    clearDepth(): void;
    render(scene: Scene, camera: Camera): void;
    dispose(): void;
    forceContextLoss(): void;
  }
  export class PMREMGenerator {
    constructor(renderer: WebGLRenderer);
    fromScene(scene: Scene, blur: number): WebGLRenderTarget;
    dispose(): void;
  }

  export function setConsoleFunction(write: (type: string, message: string) => void): void;
  export const ShaderChunk: Record<string, string>;
  export const MathUtils: { degToRad(degrees: number): number };
  export const AdditiveBlending: number;
  export const DoubleSide: number;
  export const DynamicDrawUsage: number;
  export const HalfFloatType: number;
  export const NeutralToneMapping: number;
  export const SRGBColorSpace: string;
}

declare module "three/addons/postprocessing/Pass.js" {
  import type { Material, WebGLRenderer, WebGLRenderTarget } from "three";
  export class Pass {
    enabled: boolean;
    needsSwap: boolean;
    setSize(width: number, height: number): void;
    render(renderer: WebGLRenderer, write: WebGLRenderTarget, read: WebGLRenderTarget): void;
  }
  export class FullScreenQuad {
    constructor(material: Material);
    render(renderer: WebGLRenderer): void;
  }
}
declare module "three/addons/postprocessing/EffectComposer.js" {
  import type { WebGLRenderer, WebGLRenderTarget } from "three";
  import type { Pass } from "three/addons/postprocessing/Pass.js";
  export class EffectComposer {
    constructor(renderer: WebGLRenderer, target: WebGLRenderTarget);
    addPass(pass: Pass): void;
    setPixelRatio(ratio: number): void;
    setSize(width: number, height: number): void;
    render(seconds: number): void;
  }
}
declare module "three/addons/postprocessing/UnrealBloomPass.js" {
  import type { Vector2 } from "three";
  import { Pass } from "three/addons/postprocessing/Pass.js";
  export class UnrealBloomPass extends Pass {
    constructor(size: Vector2, strength: number, radius: number, threshold: number);
  }
}
declare module "three/addons/postprocessing/FXAAPass.js" {
  import { Pass } from "three/addons/postprocessing/Pass.js";
  export class FXAAPass extends Pass {}
}
declare module "three/addons/postprocessing/OutputPass.js" {
  import { Pass } from "three/addons/postprocessing/Pass.js";
  export class OutputPass extends Pass {}
}
declare module "three/addons/shaders/CopyShader.js" {
  export const CopyShader: { vertexShader: string; fragmentShader: string };
}
