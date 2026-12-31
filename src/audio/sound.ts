// Everything that sounds in one song: in pieces if possible, and otherwise as whole files (ADR-0010).
import type { DecoderDelays } from "./decoder-delays";
import { openPieces, type Pieces } from "./pieces";
import { isGone, type StemFailure } from "./stem-failure";
import { type InPieces, readStemInfo, type StemInfo } from "./stem-info";
import { decodeStem, lengthOf, type WholeStem } from "./whole-stems";

type Source<Info = StemInfo> = { index: number; file: Blob; info: Info };
export type Sound = {
  /** Files that are in memory as a whole. */
  whole: readonly WholeStem[];
  pieces: Pieces | null;
  seconds: number;
};
type Loaded = {
  sound: Sound;
  /** Files that cannot be played at all. They are silent (SPEC-003, F-4). */
  failures: readonly StemFailure[];
};

type LoadOptions = {
  files: readonly Blob[];
  /** The one of the output. */
  rate: number;
  delays: DecoderDelays;
  /** The place in the files, in seconds, that counts as the beginning of the song. */
  startAt?: number;
  /** A file turned out to be damaged after the song began. It is silent from there on. */
  onFailed: (failure: StemFailure) => void;
};

/** Does something with every file, and tells which ones failed. */
async function forEachFile<From extends { index: number }, To>(
  files: readonly From[],
  work: (file: From) => Promise<To>,
) {
  const results = await Promise.allSettled(files.map(work));
  const good: To[] = [];
  const failures: StemFailure[] = [];
  for (const [i, result] of results.entries()) {
    if (result.status === "fulfilled") good.push(result.value);
    else failures.push({ file: files[i]?.index ?? 0, isGone: isGone(result.reason) });
  }
  return { good, failures };
}

async function recognize({ index, file }: { index: number; file: Blob }): Promise<Source> {
  const info = await readStemInfo(file);
  if (!info) throw new Error("The file is of no known kind");
  return { index, file, info };
}

export async function loadSound({ files, rate, delays, startAt = 0, onFailed }: LoadOptions): Promise<Loaded> {
  const recognized = await forEachFile(
    files.map((file, index) => ({ index, file })),
    recognize,
  );
  const isForPieces = (source: Source): source is Source<InPieces> => {
    return source.info.kind !== "wav" && (source.info.kind !== "mp3" || delays.mp3InPieces !== null);
  };
  const sources = recognized.good.filter(isForPieces);
  const pieces = sources.length
    ? await openPieces({
        files: sources,
        rate,
        mp3DecoderDelay: delays.mp3InPieces ?? 0,
        startAt,
        onFailed: (stem, isGoneNow) => onFailed({ file: sources[stem]?.index ?? 0, isGone: isGoneNow }),
      })
    : null;
  const inPieces = new Set<Source>(sources.filter((_, stem) => (pieces?.seconds[stem] ?? null) !== null));
  const decoded = await forEachFile(
    recognized.good.filter((source) => !inPieces.has(source)),
    ({ file, info }) => decodeStem(file, info, { rate, delays, startAt }),
  );
  const seconds = Math.max(lengthOf(decoded.good), ...(pieces?.seconds ?? []).map((each) => each ?? 0));
  return { sound: { whole: decoded.good, pieces, seconds }, failures: [...recognized.failures, ...decoded.failures] };
}
