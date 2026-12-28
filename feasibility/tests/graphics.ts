// Test computers have no graphics chip, and drawing one frame of the highway takes them a fifth of a second. Tests of
// anything but the picture leave the drawing out. Everything else of the highway still runs.
import { test } from "@playwright/test";

/** Passed to the page, so it may use nothing from outside. */
export function installNoDrawing() {
  const gl = WebGL2RenderingContext.prototype;
  for (const name of [
    "drawArrays",
    "drawElements",
    "drawArraysInstanced",
    "drawElementsInstanced",
    "blitFramebuffer",
    "clear",
  ]) {
    Object.defineProperty(gl, name, { value: () => {}, configurable: true });
  }
}
/** Advice of the browser to developers about its graphics. Which of it appears depends on the computer. */
export const isGraphicsAdvice = (text: string) => /GL Driver Message|WebGL warning|this WebGL context/.test(text);

export function leaveOutDrawing() {
  test.beforeEach(({ page }) => page.addInitScript(installNoDrawing));
}
