import type { Camera, Scene, WebGLRenderer } from "three";
import type { GraphicsLevel } from "../settings/graphics-levels";

export type Layer = { readonly scene: Scene; readonly camera: Camera };

/** What a picture draws, such as the highway (SPEC-004, F-1). A moment is everything that it needs for one frame. */
export type View<Moment> = {
  /** Drawn one over the other, the first one at the back. */
  readonly layers: readonly Layer[];
  /** Before a song. What the level leaves out is not drawn. */
  setLevel(level: GraphicsLevel): void;
  /** Moves everything to where it is in this moment. */
  show(moment: Moment): void;
  /** Made-up moments that show everything at once. They differ a little, so that nothing can be reused. */
  rehearsal(frame: number): Moment;
  /** Nothing of the moments before may still move, such as sparks. */
  forget(): void;
};
/** The renderer is only for preparing, such as for reflections. */
export type CreateView<Moment> = (renderer: WebGLRenderer) => View<Moment>;
