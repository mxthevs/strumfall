// Stands between the game and the sound device: hears everything, and can act as another device.
export type Block = { at: number; channels: Float32Array[] };
export type TestOutput = {
  context: AudioContext;
  /** Once it hears everything. */
  isListening: Promise<void>;
  /** Gets everything that is heard, 128 samples at a time, each with its place in the output. */
  onBlock: (block: Block) => void;
};

/** From now on, every output of the game is one of these. The loudness is for the person at the computer. */
export function replaceOutputs(loudness = 0) {
  const Original = AudioContext;
  const outputs: TestOutput[] = [];
  const spare: TestOutput[] = [];
  let current: TestOutput | null = null;
  const device: { rate: number | null } = { rate: null };

  async function listen(output: TestOutput, heard: AudioNode) {
    const { context } = output;
    await context.audioWorklet.addModule(new URL("./recorder.worklet.js", import.meta.url));
    const recorder = new AudioWorkletNode(context, "recorder", { numberOfOutputs: 0 });
    recorder.port.onmessage = ({ data }: MessageEvent<Block>) => output.onBlock(data);
    heard.connect(recorder);
  }
  function make(options?: AudioContextOptions) {
    const context = new Original({ ...options, ...(device.rate && { sampleRate: device.rate }) });
    const heard = new GainNode(context);
    heard.connect(new GainNode(context, { gain: loudness })).connect(context.destination);
    Object.defineProperty(context, "destination", { value: heard });
    const output: TestOutput = { context, isListening: Promise.resolve(), onBlock: () => {} };
    output.isListening = listen(output, heard);
    output.isListening.catch(() => {}); // It was closed before. Whoever needs it waits for it
    outputs.push(output);
    return output;
  }
  /** Only one with the rate of the device now. A song that pauses once more than planned would get another rate. */
  function takeSpare() {
    const index = spare.findIndex(({ context }) => device.rate === null || context.sampleRate === device.rate);
    return index < 0 ? undefined : spare.splice(index, 1)[0];
  }
  function Replaced(options?: AudioContextOptions) {
    current = takeSpare() ?? make(options);
    return current.context;
  }
  Replaced.prototype = Original.prototype;
  globalThis.AudioContext = Replaced as unknown as typeof AudioContext;

  return {
    /** All of them, in the order in which they were made. */
    outputs,
    /** The one that the game got last. */
    get current() {
      return current;
    },
    /** The rate of the sound device, for the next output. Null for the real one. */
    device,
    /** Makes and starts outputs that the game gets later. In Safari, only a click can do this. */
    prepare(count: number) {
      for (let i = 0; i < count; i++) {
        const output = make();
        spare.push(output);
        void output.context.resume();
      }
    },
    /** Closes what was prepared and not needed. */
    closeSpare() {
      for (const { context } of spare.splice(0)) void context.close();
    },
    restore() {
      globalThis.AudioContext = Original;
    },
  };
}
