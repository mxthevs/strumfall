// Decodes all files of a song a few seconds ahead of the playback, and sends the pieces straight to the audio worklet
// (ADR-0010). It keeps what was heard last, so that a paused song continues without decoding from its beginning.
import { decodePieces, openStem } from "./decode-pieces";
import type { PackedStem } from "./packed-stem";
import type { FromDecoder, FromWorklet, ToDecoder, ToWorklet } from "./piece-messages";

const ahead = 3; // Pieces, each of one second
const behind = 2; // More than the output's delay and a jump of its clock

const send = (message: FromDecoder) => postMessage(message);
let rate = 0;
let port: MessagePort | null = null;
let stems: (ReturnType<typeof createStem> | null)[] = []; // Null for a file that is not decoded here

function createStem(packed: PackedStem, stem: number) {
  const pieces = new Map<number, Float32Array[]>();
  const spare: Float32Array[] = []; // Memory that the worklet gave back
  let next = 0; // The piece that is decoded next
  let playing = 0;
  let end: number | null = null; // Frames, once everything is decoded
  let run = 0; // Counts up when decoding begins again
  let wake = () => {};

  const post = (message: ToWorklet, memory: Transferable[] = []) => port?.postMessage(message, memory);
  function give(index: number) {
    const piece = pieces.get(index);
    if (!piece || !port) return;
    const copy = piece.map((samples) => {
      const target =
        samples.length === rate ? (spare.pop() ?? new Float32Array(rate)) : new Float32Array(samples.length);
      target.set(samples);
      return target;
    });
    post(
      { stem, from: index * rate, piece: copy },
      copy.map((samples) => samples.buffer),
    );
  }
  const giveEnd = () => {
    if (end !== null) post({ stem, end });
  };
  function forget() {
    for (const index of pieces.keys()) if (index < playing - behind) pieces.delete(index);
  }

  /** Resolves when the first pieces are ready, and rejects if there are none. */
  function decode() {
    const mine = ++run;
    let isReady = false;
    pieces.clear();
    next = 0;
    end = null;
    wake();
    return new Promise<void>((ready, failed) => {
      const go = async () => {
        let frames = 0;
        for await (const piece of decodePieces(packed, rate)) {
          if (mine !== run) return;
          const index = next++;
          frames += piece[0]?.length ?? 0;
          if (index >= playing - behind) {
            pieces.set(index, piece);
            if (index >= playing) give(index);
          }
          if (next >= playing + ahead) {
            isReady = true;
            ready();
          }
          while (next >= playing + ahead && mine === run) {
            await new Promise<void>((done) => {
              wake = done;
            });
          }
          if (mine !== run) return;
        }
        if (!frames) throw new Error("There is no sound");
        end = frames;
        giveEnd();
        ready();
      };
      go().catch((error) => {
        if (mine !== run) return;
        end = next * rate; // Silent from here on
        giveEnd();
        if (isReady) send({ kind: "failed" });
        else failed(error);
      });
    });
  }

  return {
    decode,
    play(from: number) {
      playing = Math.max(0, Math.floor(from / rate));
      const oldest = Math.min(next, ...pieces.keys());
      if (playing < oldest) {
        decode().catch(() => send({ kind: "failed" }));
        return;
      }
      forget();
      for (const index of [...pieces.keys()].sort((a, b) => a - b)) if (index >= playing) give(index);
      giveEnd();
      wake();
    },
    played(message: FromWorklet) {
      const isUnused = "unused" in message;
      for (const samples of isUnused ? message.unused.flat() : message.piece) {
        if (samples.length === rate) spare.push(samples);
      }
      if (isUnused) return; // The song did not get there
      playing = Math.max(playing, message.from / rate + 1);
      forget();
      wake();
    },
  };
}

async function open({ files, rate: wanted, mp3DecoderDelay }: Extract<ToDecoder, { kind: "open" }>) {
  rate = wanted;
  const opened = await Promise.all(
    files.map(async ({ file, info }, i) => {
      try {
        const packed = await openStem(file, info, mp3DecoderDelay);
        const stem = createStem(packed, i);
        await stem.decode();
        return { stem, seconds: packed.samples / packed.config.sampleRate };
      } catch {
        return null; // Whatever is wrong, the browser can still try the whole file
      }
    }),
  );
  stems = opened.map((each) => each?.stem ?? null);
  send({ kind: "opened", seconds: opened.map((each) => each?.seconds ?? null) });
}

addEventListener("message", ({ data }: MessageEvent<ToDecoder>) => {
  if (data.kind === "open") void open(data);
  if (data.kind === "stop") port = null; // The worklet closes the channel, after it has given the memory back
  if (data.kind !== "play") return;
  port = data.port;
  port.onmessage = ({ data: played }: MessageEvent<FromWorklet>) => stems[played.stem]?.played(played);
  for (const [i, stem] of stems.entries()) {
    if (stem) stem.play(data.from);
    else port.postMessage({ stem: i, end: 0 } satisfies ToWorklet);
  }
});
