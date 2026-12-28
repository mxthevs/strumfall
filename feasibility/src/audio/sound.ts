// Everything that sounds in one song: in pieces if possible, and otherwise as whole files (ADR-0010).
import type { DecoderDelays } from "./decoder-delays";
import { openPieces, type Pieces } from "./pieces";
import type { StemInfo } from "./stem-info";
import { decodeStem, lengthOf, type Stem } from "./stems";

export type Source = { file: File | Blob; info: StemInfo };
export type Sound = {
  /** Files that are in memory as a whole. */
  whole: readonly Stem[];
  pieces: Pieces | null;
  seconds: number;
};
type Loaded = {
  sound: Sound;
  /** Why files could not be decoded at all. They are silent (F-6). */
  failures: unknown[];
};

type Options = { sources: readonly Source[]; rate: number; delays: DecoderDelays; onFailed: () => void };

export async function loadSound({ sources, rate, delays, onFailed }: Options): Promise<Loaded> {
  const { mp3InPieces } = delays;
  const isPossible = ({ info }: Source) => info.kind !== "mp3" || mp3InPieces !== null;
  const files = sources.filter(isPossible);
  const pieces = files.length ? await openPieces({ files, rate, mp3DecoderDelay: mp3InPieces ?? 0, onFailed }) : null;
  const others = sources.filter((source) => {
    const place = files.indexOf(source);
    return place < 0 || (pieces?.seconds[place] ?? null) === null;
  });
  const results = await Promise.allSettled(others.map(({ file, info }) => decodeStem(file, info, rate, delays)));
  const whole = results.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
  const failures = results.flatMap((result) => (result.status === "rejected" ? [result.reason] : []));
  const seconds = Math.max(lengthOf(whole), ...(pieces?.seconds ?? []).map((each) => each ?? 0));
  return { sound: { whole, pieces, seconds }, failures };
}
