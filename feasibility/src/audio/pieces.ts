// The page's side of decoding in pieces (ADR-0010): a worker decodes, and an audio worklet plays.
import type { Faults, FromDecoder, FromPage, ToDecoder, WorkletOptions } from "./piece-messages";
import workletUrl from "./pieces.worklet.ts?worker&url";
import type { StemInfo } from "./stem-info";

export type Pieces = {
  /** The length of each file, or null if it can only be decoded as a whole. */
  seconds: readonly (number | null)[];
  /** The output must have run `preparePieces`. The options say when and where the song goes on. */
  play: (to: AudioNode, options: Omit<WorkletOptions, "stems">, onFaults: (faults: Faults) => void) => { stop(): void };
  /** Ends the decoder and gives its memory back. */
  close: () => void;
};

export const preparePieces = ({ audioWorklet }: BaseAudioContext) => audioWorklet.addModule(workletUrl);

type Options = {
  files: { file: Blob; info: StemInfo }[];
  rate: number;
  mp3DecoderDelay: number;
  /** A file turned out to be damaged after the song began. It is silent from there on. */
  onFailed: () => void;
};

/** Null if none of the files can be decoded in pieces. */
export async function openPieces({ files, rate, mp3DecoderDelay, onFailed }: Options): Promise<Pieces | null> {
  const worker = new Worker(new URL("./pieces.worker.ts", import.meta.url), { type: "module" });
  const send = (message: ToDecoder, memory: Transferable[] = []) => worker.postMessage(message, memory);
  const seconds = await new Promise<(number | null)[]>((done) => {
    worker.onmessage = ({ data }: MessageEvent<FromDecoder>) => {
      if (data.kind === "opened") done(data.seconds);
      else onFailed();
    };
    worker.onerror = (event) => {
      event.preventDefault(); // Its message could name a file
      done([]);
    };
    send({ kind: "open", files, rate, mp3DecoderDelay });
  });
  if (seconds.every((each) => each === null)) {
    worker.terminate();
    return null;
  }
  return {
    seconds,
    play(to, options, onFaults) {
      const processorOptions: WorkletOptions = { stems: files.length, ...options };
      const node = new AudioWorkletNode(to.context, "pieces", {
        numberOfInputs: 0,
        outputChannelCount: [2],
        processorOptions,
      });
      node.port.onmessage = ({ data }: MessageEvent<Faults>) => onFaults(data);
      const { port1, port2 } = new MessageChannel();
      const tell = (message: FromPage, memory: Transferable[] = []) => node.port.postMessage(message, memory);
      tell({ decoder: port1 }, [port1]);
      send({ kind: "play", from: options.from, port: port2 }, [port2]);
      node.connect(to);
      return {
        // An open port would keep the player and its pieces in memory, also after its output is closed (SPK-018)
        stop() {
          send({ kind: "stop" });
          tell("stop");
          node.port.close();
          node.disconnect();
        },
      };
    },
    close: () => worker.terminate(),
  };
}
