// Opens a picture of the game with the synthetic scene, and keeps every problem that it reports.
import { createPicture, type LoweredStep, type PictureWish } from "../../../src/rendering/picture";
import type { PictureCode } from "../../../src/rendering/picture-codes";
import { createTestView, type TestMoment } from "../../rendering/test-view";

type Problem = { code: PictureCode; lowered: LoweredStep | undefined };

export function openTestPicture() {
  const canvas = document.createElement("canvas");
  document.getElementById("place")?.replaceChildren(canvas);
  const problems: Problem[] = [];
  let refusal = ""; // The browser's own reason
  canvas.addEventListener("webglcontextcreationerror", (event) => {
    if (event instanceof WebGLContextEvent) refusal = event.statusMessage;
  });
  const picture = createPicture<TestMoment>(canvas, {
    createView: createTestView,
    onProblem: (code, lowered) => problems.push({ code, lowered }),
  });
  /** Only right after drawing. */
  const look = () => {
    const copy = new OffscreenCanvas(320, 180).getContext("2d");
    if (!copy) throw new Error("No 2D canvas");
    copy.drawImage(canvas, 0, 0, 320, 180);
    return copy.getImageData(0, 0, 320, 180).data;
  };
  return { canvas, picture, problems, look, refusal };
}
/** The name says which picture failed. */
export function openWorkingPicture(name = "picture") {
  const { picture, refusal, ...rest } = openTestPicture();
  if (!picture) throw new Error(`The browser refused to draw the ${name}: ${refusal || "no reason given"}`);
  return { picture, ...rest };
}

/** As on a full screen of this display. */
export const wish = (parts: Partial<PictureWish> = {}): PictureWish => {
  const width = Math.round(Math.min(screen.width, (screen.height * 16) / 9) * devicePixelRatio);
  return { resolution: "automatic", width, known: null, refreshHz: null, ...parts };
};
export const nextFrame = () => new Promise<number>((done) => requestAnimationFrame(done));
