// Compares one song with the approved limits (docs/testing/performance-budgets.md).
import type { SongResult } from "../../../src/ui/song-result";
import type { ClockError } from "../../audio/clock-error";
import type { Result } from "../check-page";
import { describeFrames, holdsFrameLimits, type JudgedFrames } from "../frame-limits";

const CLOCK_LIMIT_MS = 2;

export type Measured = {
  /** What ended the song too early, or its result. */
  end: string | SongResult;
  /** How many notes the made-up player hits. */
  expectedHits: number;
  gaps: { late: number; missing: number };
  /** Since the last change of resolution. */
  frames: JudgedFrames | null;
  clock: ReturnType<ClockError["result"]>;
  /** The lines of the picture, from the first to the last. */
  lines: readonly number[];
};

function judgeEnd(end: Measured["end"], expectedHits: number): Result {
  if (typeof end === "string") return { passed: false, lines: [`The song did not reach its end: ${end}`] };
  const { notes, hits, wrongStrums } = end;
  return {
    passed: hits === expectedHits && notes === hits && wrongStrums === 0,
    lines: [`Notes: ${hits} of ${expectedHits} hit, ${wrongStrums} wrong strums`],
  };
}

export function judgeSong({ end, expectedHits, gaps, frames, clock, lines }: Measured): Result[] {
  return [
    judgeEnd(end, expectedHits),
    {
      passed: gaps.late === 0 && gaps.missing === 0,
      lines: [`Sound: ${gaps.late} late pieces, ${gaps.missing} missing samples`],
    },
    {
      passed: clock !== null && clock.p99Ms <= CLOCK_LIMIT_MS,
      lines: [
        clock
          ? `Song clock: 99% within ${clock.p99Ms.toFixed(2)} ms, largest error ${clock.longestMs.toFixed(2)} ms, ${clock.readings} readings`
          : "Song clock: not judged",
      ],
    },
    {
      passed: frames !== null && holdsFrameLimits(frames),
      lines: [...(frames ? describeFrames(frames) : ["No frame was drawn"]), `  Lines: ${lines.join(", then ")}`],
    },
  ];
}
