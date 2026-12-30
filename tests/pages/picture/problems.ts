// A picture that the browser takes away, and every problem on its way to the log (AC-9, AC-13).
import { createLog } from "../../../src/app/log";
import { PICTURE_CODES } from "../../../src/rendering/picture-codes";
import type { Result } from "../check-page";
import { openTestPicture, openWorkingPicture, wish } from "./test-picture";

const MOMENT = { seconds: 2 };
const SLOW = 300; // Milliseconds between made-up frames, so that the speed of this computer does not matter

const difference = (one: Uint8ClampedArray, other: Uint8ClampedArray) => {
  return one.reduce((sum, value, i) => sum + Math.abs(value - (other[i] ?? 0)), 0) / one.length;
};

/** Takes it away as a restarted graphics driver would. */
async function lose(canvas: HTMLCanvasElement) {
  const lost = new Promise((done) => canvas.addEventListener("webglcontextlost", done));
  canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  await lost;
}

const LONGEST_WAIT = 10_000;

/**
 * Right after a loss, the graphics driver of CI now and then refuses the first new picture, and accepts the next one. The
 * game tells the player to try again, so this does too, and says how often it had to.
 */
async function openAfterLoss() {
  const begin = performance.now();
  for (let refused = 0; ; refused++) {
    const { picture, ...rest } = openTestPicture();
    if (picture) return { picture, ...rest, refused };
    if (performance.now() - begin > LONGEST_WAIT) throw new Error(`The new picture was refused: ${rest.refusal}`);
    await new Promise((done) => setTimeout(done, 100));
  }
}

export async function checkLostPicture(): Promise<Result[]> {
  const { canvas, picture, problems, look } = openWorkingPicture();
  await picture.prepare(wish({ resolution: 720 }));
  picture.draw(MOMENT, 0);
  const before = look();
  await lose(canvas);
  for (let i = 1; i < 20; i++) picture.draw(MOMENT, i * SLOW);
  picture.dispose();
  const next = await openAfterLoss();
  await next.picture.prepare(wish({ resolution: 720 }));
  next.picture.draw(MOMENT, 0);
  const change = difference(before, next.look());
  const isEmpty = difference(before, new Uint8ClampedArray(before.length)) < 70; // A black picture has 64
  next.picture.dispose();
  const codes = problems.map(({ code }) => code).join(", ");
  return [
    {
      passed: codes === "picture-lost" && change < 0.5 && !isEmpty,
      lines: [
        `Lost picture: reported ${codes || "nothing"}. The new one differs by ${change.toFixed(3)} of 255`,
        `  Refused before that: ${next.refused} times`,
      ],
    },
  ];
}

async function makeProblems() {
  const slow = openWorkingPicture();
  const { width } = wish();
  await slow.picture.prepare(wish({ known: { level: "high", width, height: 720 } }));
  for (let i = 0; i < 20; i++) slow.picture.draw(MOMENT, i * SLOW);
  await lose(slow.canvas);
  slow.picture.dispose();
  const { getContext } = HTMLCanvasElement.prototype;
  HTMLCanvasElement.prototype.getContext = () => null;
  try {
    return [...slow.problems, ...openTestPicture().problems];
  } finally {
    HTMLCanvasElement.prototype.getContext = getContext;
  }
}

export async function checkProblems(): Promise<Result[]> {
  const log = createLog({ now: () => 0, build: "check", browser: "check" });
  const problems = await makeProblems();
  for (const { code, lowered } of problems) log.add("rendering", code, lowered);
  const missing = PICTURE_CODES.filter((code) => !problems.some((each) => each.code === code));
  return [
    {
      passed: missing.length === 0 && problems.length === PICTURE_CODES.length,
      lines: [`Problems: ${missing.length ? `missing: ${missing.join(", ")}` : "each happened once"}`, log.text()],
    },
  ];
}
