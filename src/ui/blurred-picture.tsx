import { useEffect, useRef } from "preact/hooks";

const SIZE = 256; // Pixels. The page enlarges it, and nobody can tell behind a blur
/** Halving mixes neighboring pixels, and doubling again spreads them softly. */
const SIZES = [SIZE, 128, 64, 32, 16, 32, 64, 128, SIZE];
const DARKNESS = 0.65;
/** Between these shares of the width, it appears from the left. */
const FADE = { from: 0.08, to: 0.58 };

/** The middle of the picture as a square, blurred, dark, and fading out to the left. */
function drawBlurred(canvas: HTMLCanvasElement, picture: HTMLImageElement) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { naturalWidth: width, naturalHeight: height } = picture;
  const side = Math.min(width, height);
  context.globalCompositeOperation = "copy"; // Each step replaces the one before
  context.drawImage(picture, (width - side) / 2, (height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  for (const [i, size] of SIZES.slice(1).entries()) {
    const before = SIZES[i] ?? SIZE;
    context.drawImage(canvas, 0, 0, before, before, 0, 0, size, size);
  }
  context.globalCompositeOperation = "source-over";
  context.fillStyle = `rgb(0 0 0 / ${DARKNESS})`;
  context.fillRect(0, 0, SIZE, SIZE);
  const fade = context.createLinearGradient(FADE.from * SIZE, 0, FADE.to * SIZE, 0);
  fade.addColorStop(0, "#0000");
  fade.addColorStop(1, "#000");
  context.globalCompositeOperation = "destination-in";
  context.fillStyle = fade;
  context.fillRect(0, 0, SIZE, SIZE);
}

/**
 * A picture that is blurred once. A blur and a mask of the page itself are made again in every frame of a transition, and
 * took the list in Firefox from 180 to 40 frames per second (SPEC-008, N-2).
 */
export function BlurredPicture({ address, className }: { address: string; className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let isOver = false;
    const picture = new Image();
    picture.src = address;
    const draw = () => {
      if (!isOver && canvas.current) drawBlurred(canvas.current, picture);
    };
    picture.decode().then(draw, () => {}); // The cover says that there is no picture
    return () => {
      isOver = true;
    };
  }, [address]);
  return <canvas ref={canvas} className={className} width={SIZE} height={SIZE} />;
}
