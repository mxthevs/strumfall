// Safari starts sound only directly in a click or key press, and otherwise waits forever without an error (SPK-019).
const startLimit = 2000; // Milliseconds, an assumption (F-10)
// Below anything audible. Chromium switches a completely silent output off after 30 seconds, and its clock jumps
const almostSilent = 1e-5;

export type Output = {
  context: AudioContext;
  /** Milliseconds until the output ran, or null if it does not. */
  started: Promise<number | null>;
};

/** Must run first in the click or key press. */
export function openOutput(sampleRate: number): Output {
  const clicked = performance.now();
  const context = new AudioContext({ sampleRate, latencyHint: "interactive" });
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
