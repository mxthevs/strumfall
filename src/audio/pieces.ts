// The page's side of decoding in pieces (ADR-0010): a worker decodes, and an audio worklet plays.
import type { FromDecoder, FromPage, Gaps, ToDecoder, WorkletOptions } from "./piece-messages";
import workletUrl from "./pieces.worklet.ts?worker&url";
import type { InPieces } from "./stem-info";

export type Pieces = {
  /** The length of each file, or null if it can only be decoded as a whole. */
  seconds: readonly (number | null)[];
  /**
   * The output must have run `preparePieces`. The options say when and where the song goes on. The gaps are the totals
   * since this call.
   */
  play: (to: AudioNode, options: Omit<WorkletOptions, "stems">, onGaps: (gaps: Gaps) => void) => { stop(): void };
  /** Ends the decoder and gives its memory back. */
  close: () => void;
};

export const preparePieces = ({ audioWorklet }: BaseAudioContext) => audioWorklet.addModule(workletUrl);

type OpenOptions = {
  files: { file: Blob; info: InPieces }[];
  rate: number;
  mp3DecoderDelay: number;
  /** The place in the files, in seconds, that counts as their beginning. */
  startAt?: number | undefined;
  /** A file turned out to be damaged or gone after the song began. It is silent from there on. */
  onFailed: (stem: number, isGone: boolean) => void;
};

/** Null if none of the files can be decoded in pieces. */
export async function openPieces(options: OpenOptions): Promise<Pieces | null> {
  const { files, rate, mp3DecoderDelay, startAt = 0, onFailed } = options;
  const worker = new Worker(new URL("./pieces.worker.ts", import.meta.url), { type: "module" });
  const send = (message: ToDecoder, memory: Transferable[] = []) => worker.postMessage(message, memory);
  const seconds = await new Promise<(number | null)[]>((done) => {
    let opened: (number | null)[] | null = null;
    worker.onmessage = ({ data }: MessageEvent<FromDecoder>) => {
      if (data.kind === "failed") {
        onFailed(data.stem, data.isGone);
        return;
      }
      opened = data.seconds;
      done(opened);
    };
    worker.onerror = (event) => {
      event.preventDefault(); // Its message could name a file
      done(files.map(() => null));
      for (const [stem, each] of (opened ?? []).entries()) if (each !== null) onFailed(stem, false);
    };
    send({ kind: "open", files: files.map(({ file, info }) => ({ file, info })), rate, mp3DecoderDelay, startAt });
  });
  if (seconds.every((each) => each === null)) {
    worker.terminate();
    return null;
  }
  return {
    seconds,
    play(to, options, onGaps) {
      const processorOptions: WorkletOptions = { stems: files.length, ...options };
      const node = new AudioWorkletNode(to.context, "pieces", {
        numberOfInputs: 0,
        outputChannelCount: [2],
        processorOptions,
      });
      node.port.onmessage = ({ data }: MessageEvent<Gaps>) => onGaps(data);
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
