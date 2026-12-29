// Safari starts sound only directly in a click or key press, and otherwise waits forever without an error (SPK-019).
const startLimit = 2000; // Milliseconds, an assumption (F-10)
// Below anything audible. Chromium switches a completely silent output off after 30 seconds, and its clock jumps
const almostSilent = 1e-5;

export type Output = {
  context: AudioContext;
  /** Milliseconds until the output ran, or null if it does not. */
  started: Promise<number | null>;
};

/**
 * Must run first in the click or key press. The game names no rate and gets the one of the sound device: where Chrome
 * had to convert from another one, its clock went up to 10 ms wrong (SPEC-001, F-11). Only checks name one.
 */
export function openOutput(sampleRate?: number): Output {
  const clicked = performance.now();
  const context = new AudioContext({ latencyHint: "interactive", ...(sampleRate && { sampleRate }) });
  const resumed = context.resume().catch(() => {});
  const noise = new ConstantSourceNode(context, { offset: almostSilent });
  noise.connect(context.destination);
  noise.start();
  const started = async () => {
    await Promise.race([resumed, new Promise((done) => setTimeout(done, startLimit))]);
    return context.state === "running" ? performance.now() - clicked : null;
  };
  return { context, started: started() };
}

/** Milliseconds that closing took, for the report. The sound can go on for that long. */
export const closing = { last: 0, longest: 0 };

export function closeOutput(context: AudioContext) {
  if (context.state === "closed") return;
  const asked = performance.now();
  void context.close().then(() => {
    closing.last = performance.now() - asked;
    closing.longest = Math.max(closing.longest, closing.last);
  });
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const nextFrame = () => new Promise((done) => requestAnimationFrame(done));
const catchUpLimit = 500; // Milliseconds

/**
 * Waits until the clocks are right again after the page was busy. Preparing the picture took about a second, and the
 * next reading was then just as old: of the audio clock in Firefox, and of the time of the frame in Edge.
 */
export async function catchUp(context: BaseAudioContext) {
  const old = context.currentTime;
  const begin = performance.now();
  // A hidden page gets no frames. The first one can still carry the old time
  await Promise.race([nextFrame().then(nextFrame), wait(catchUpLimit)]);
  while (context.currentTime === old && performance.now() - begin < catchUpLimit) await wait(5);
}
