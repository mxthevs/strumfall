// The highway of one song on a canvas of its own (SPEC-005). A canvas whose picture was lost cannot be used again.
import { createHighway } from "../rendering/highway/highway";
import type { HighwayMoment } from "../rendering/highway/highway-state";
import { createPicture, type LoweredStep, type Picture } from "../rendering/picture";
import type { PictureCode } from "../rendering/picture-codes";
import type { GraphicsLevel } from "../settings/graphics-levels";
import type { ResolutionMemory } from "./resolution-memory";

const LEVEL: GraphicsLevel = "high"; // Until there is a setting for it (SPEC-009, out of scope)

/** The picture fills the window as far as 16:9 allows. In pixels of the display. */
const widthInWindow = () => Math.round(Math.min(innerWidth, (innerHeight * 16) / 9) * devicePixelRatio);

type Options = {
  memory: Pick<ResolutionMemory, "known" | "keep" | "lower">;
  onProblem: (code: PictureCode, lowered?: LoweredStep) => void;
};

export function createHighwayPicture({ memory, onProblem }: Options) {
  let canvas = document.createElement("canvas");
  let picture: Picture<HighwayMoment> | null = null;
  let width = 0;

  function onPictureProblem(code: PictureCode, lowered?: LoweredStep) {
    if (code === "picture-lost" || code === "could-not-draw") {
      close();
      canvas = document.createElement("canvas"); // For the next try
    }
    if (lowered) memory.lower({ level: LEVEL, width, height: lowered.toLines });
    onProblem(code, lowered);
  }
  function close() {
    picture?.stopPreparing();
    picture?.dispose();
    picture = null;
  }

  return {
    /** Changes when the browser takes the picture away. */
    get canvas() {
      return canvas;
    },
    /** Chooses the resolution and draws every effect once. False if this browser cannot draw it, which is reported. */
    async prepare(isPaused: boolean): Promise<boolean> {
      picture ??= createPicture(canvas, { createView: createHighway, onProblem: onPictureProblem });
      if (!picture) return false;
      width = widthInWindow();
      const wish = {
        level: LEVEL,
        resolution: "automatic",
        width,
        known: memory.known,
        refreshHz: null,
        isPaused,
      } as const;
      const measured = await picture.prepare(wish);
      if (measured) memory.keep(measured);
      return true;
    },
    stopPreparing: () => picture?.stopPreparing(),
    draw: (moment: HighwayMoment, frame: number | null) => picture?.draw(moment, frame),
    close,
  };
}
export type HighwayPicture = ReturnType<typeof createHighwayPicture>;
