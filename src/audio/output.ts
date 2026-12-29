// The sound output of the browser. Safari starts one only directly in a click or key press, and otherwise waits forever
// without an error (SPK-019).
const START_LIMIT = 2000; // Milliseconds, an assumption (SPEC-003, F-8)
// Below anything audible. Chromium switches a completely silent output off after 30 seconds, and its clock jumps
const ALMOST_SILENT = 1e-5;
const CATCH_UP_LIMIT = 500; // Milliseconds

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const nextFrame = () => new Promise((done) => requestAnimationFrame(done));

export type Output = {
  context: AudioContext;
  /** Whether the output runs. */
  started: Promise<boolean>;
};

/**
 * Must run first in the click or key press. The game names no rate and gets the one of the sound device: where Chrome
 * had to convert from another one, its clock went up to 10 ms wrong (SPEC-001). Only checks name one.
 */
export function openOutput(sampleRate?: number): Output {
  const context = new AudioContext({ latencyHint: "interactive", ...(sampleRate && { sampleRate }) });
  const resumed = context.resume().catch(() => {});
  const noise = new ConstantSourceNode(context, { offset: ALMOST_SILENT });
  noise.connect(context.destination);
  noise.start();
  const started = async () => {
    await Promise.race([resumed, wait(START_LIMIT)]);
    return context.state === "running";
  };
  return { context, started: started() };
}

export function closeOutput(context: AudioContext) {
  // Firefox takes a moment to say that it is closed, and refuses a second time. There is nothing left to do then
  if (context.state !== "closed") context.close().catch(() => {});
}

/**
 * Waits until the clocks are right again after the page was busy. Preparing the picture took about a second, and the
 * next reading was then just as old: of the audio clock in Firefox, and of the time of the frame in Edge.
 */
export async function catchUp(context: BaseAudioContext) {
  const old = context.currentTime;
  const begin = performance.now();
  // A hidden page gets no frames. The first one can still carry the old time
  await Promise.race([nextFrame().then(nextFrame), wait(CATCH_UP_LIMIT)]);
  while (context.currentTime === old && performance.now() - begin < CATCH_UP_LIMIT) await wait(5);
}
