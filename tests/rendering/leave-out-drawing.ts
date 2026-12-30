import { vi } from "vitest";

/**
 * For tests of anything but the picture, because drawing is slow without a graphics chip. `vi.restoreAllMocks` brings
 * it back.
 */
export function leaveOutDrawing() {
  const drawing = ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"] as const;
  for (const name of [...drawing, "blitFramebuffer", "clear"] as const) {
    vi.spyOn(WebGL2RenderingContext.prototype, name).mockImplementation(() => {});
  }
}
