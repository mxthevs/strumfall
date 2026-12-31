// Decodes all files of a song in a worker, and sends the pieces straight to the audio worklet (ADR-0010).
import { openMp3 } from "./mp3-stem";
import { openOgg } from "./ogg-stem";
import type { FromDecoder, FromWorklet, ToDecoder, ToWorklet } from "./piece-messages";
import { createStemDecoder, type StemDecoder } from "./stem-decoder";
import { isGone } from "./stem-failure";

type OpenMessage = Extract<ToDecoder, { kind: "open" }>;
type PlayMessage = Extract<ToDecoder, { kind: "play" }>;

const send = (message: FromDecoder) => postMessage(message);
let stems: (StemDecoder | null)[] = []; // Null for a file that is not decoded here

async function open({ files, rate, mp3DecoderDelay, startAt }: OpenMessage) {
  const opened = await Promise.all(
    files.map(async ({ file, info }, stem) => {
      try {
        const packed = await (info.kind === "mp3" ? openMp3(file, mp3DecoderDelay, startAt) : openOgg(file, startAt));
        const onFailed = (error: unknown) => send({ kind: "failed", stem, isGone: isGone(error) });
        const decoder = createStemDecoder({ packed, stem, rate, onFailed });
        await decoder.decode();
        return { decoder, seconds: packed.samples / packed.config.sampleRate };
      } catch {
        return null; // Whatever is wrong, the browser can still try the whole file
      }
    }),
  );
  stems = opened.map((each) => each?.decoder ?? null);
  send({ kind: "opened", seconds: opened.map((each) => each?.seconds ?? null) });
}

function play({ from, port }: PlayMessage) {
  port.onmessage = ({ data }: MessageEvent<FromWorklet>) => stems[data.stem]?.takeBack(data);
  for (const [stem, decoder] of stems.entries()) {
    if (decoder) decoder.play(from, port);
    else port.postMessage({ stem, end: 0 } satisfies ToWorklet);
  }
}

addEventListener("message", ({ data }: MessageEvent<ToDecoder>) => {
  if (data.kind === "open") void open(data);
  else if (data.kind === "play") play(data);
  else for (const decoder of stems) decoder?.stop(); // The worklet closes the port, after it has given the memory back
});
