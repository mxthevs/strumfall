// Follows performance.now(), corrected towards the audio clock, whose readings are coarse (ADR-0011). Milliseconds.
import { createJumpFinder } from "./clock-jumps";

const SETTLE = 555; // How long small errors take to be corrected, so that notes move smoothly
// The most time that one reading counts for. After Firefox was busy for 300 ms, the next reading was just as old
// (SPEC-003), and must not move the notes. At 50 frames per second and more, this changes nothing else
const LONGEST_STEP = 20;
const NO_JUMPS_BEFORE = 1000; // The clock is still finding its place

export function createSongClock() {
  const jumps = createJumpFinder();
  let offset = 0;
  let begin: number | null = null;
  let last = 0;
  return {
    /** The jump is the size of a sudden change of the audio clock, and negative if it lost time. */
    update(now: number, audio: number): { time: number; jump: number | null } {
      const reading = audio - now;
      if (begin === null) {
        begin = now;
        last = now;
        offset = reading;
      }
      // At the start, a plain average finds the right place sooner than the slow correction
      const slowness = Math.min(SETTLE, Math.max(now - begin, 1));
      const step = Math.min(now - last, LONGEST_STEP);
      offset += (reading - offset) * (1 - Math.exp(-step / slowness));
      jumps.add(audio, reading, now - last);
      last = now;
      return { time: now + offset, jump: now - begin > NO_JUMPS_BEFORE ? jumps.find() : null };
    },
  };
}
