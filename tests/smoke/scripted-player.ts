// A player for the real build that runs on the page. It hears by the clock of the audio output and presses real keys.
// Both functions are passed to the page, so they may use nothing from outside.

/** Presses at seconds of the audio. "+KeyA" goes down, "-KeyA" goes up, "KeyA" does both. */
export type Script = readonly [seconds: number, ...keys: string[]][];
/** A new script begins with the next output. A pause in between does not begin it again. */
export type PlayerWindow = { script: Script };

export function installPlayer() {
  Object.assign(globalThis, { script: [] });
  const own = globalThis as unknown as PlayerWindow;
  let zero = 0; // Of the audio, on the clock of the output
  let output: AudioContext | null = null;
  let playing: Script = own.script;
  let done = 0;
  const hear = (context: BaseAudioContext, begin: number) => {
    if (!(context instanceof AudioContext)) return;
    output = context;
    zero = begin;
    if (playing === own.script) return;
    playing = own.script;
    done = 0;
  };
  // An output that was closed can go on for a moment, but nobody plays to it any more
  const { close } = AudioContext.prototype;
  AudioContext.prototype.close = function () {
    if (output === this) output = null;
    return close.call(this);
  };
  const { start } = AudioBufferSourceNode.prototype;
  AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, ...rest) {
    hear(this.context, when - offset);
    start.call(this, when, offset, ...rest);
  };
  // Files in pieces are played by a worklet, which is told the frames at which the song begins
  const Original = AudioWorkletNode;
  globalThis.AudioWorkletNode = class extends Original {
    constructor(context: BaseAudioContext, name: string, options?: AudioWorkletNodeOptions) {
      super(context, name, options);
      hear(context, (options?.processorOptions.start - options?.processorOptions.from) / context.sampleRate);
    }
  };
  const send = (type: string, code: string, time: number) => {
    const event = new KeyboardEvent(type, { code, bubbles: true, cancelable: true });
    Object.assign(event, { exactly: time }); // Only the imitated output reads it
    dispatchEvent(event);
  };
  setInterval(() => {
    if (output?.state !== "running") return;
    const ahead = output.currentTime - performance.now() / 1000;
    for (let next = playing[done]; next; next = playing[done]) {
      const [seconds, ...keys] = next;
      const at = zero + seconds + (output.outputLatency || 0);
      if (output.currentTime < at) return;
      done++;
      for (const key of keys) {
        const code = key.replace(/^[+-]/, "");
        if (!key.startsWith("-")) send("keydown", code, (at - ahead) * 1000);
        if (!key.startsWith("+")) send("keyup", code, (at - ahead) * 1000);
      }
    }
  }, 2);
}

/**
 * Replaces the sound output by an imitation that always runs, and whose clock can run several times as fast, so that a
 * whole calibration fits into a test. Nothing is heard.
 */
export function installOutput(speed: number) {
  const real = performance.now.bind(performance);
  let factor = speed;
  let since = real();
  let before = 0;
  let jump = 0;
  performance.now = () => before + (real() - since) * factor;
  Object.assign(globalThis, {
    setSpeed: (next: number) => {
      before = performance.now();
      since = real();
      factor = next;
    },
    jumpBy: (ms: number) => {
      jump += ms;
    },
  });
  const closed = new WeakSet();
  const { close } = AudioContext.prototype;
  AudioContext.prototype.close = function () {
    closed.add(this);
    return close.call(this);
  };
  AudioContext.prototype.resume = async () => {};
  const imitate = (target: object, name: string, get: (this: AudioContext) => unknown) => {
    Object.defineProperty(target, name, { get, configurable: true });
  };
  imitate(AudioContext.prototype, "state", function () {
    return closed.has(this) ? "closed" : "running";
  });
  imitate(AudioContext.prototype, "currentTime", () => (performance.now() + jump) / 1000);
  imitate(AudioContext.prototype, "outputLatency", () => 0);
  Object.defineProperty(Event.prototype, "timeStamp", {
    get() {
      return this.exactly ?? performance.now();
    },
  });
  const request = requestAnimationFrame;
  globalThis.requestAnimationFrame = (frame) => request(() => frame(performance.now()));
}
