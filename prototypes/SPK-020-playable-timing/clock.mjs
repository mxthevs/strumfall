// Copied from SPK-008, so that this folder runs by itself.
// Song clock: follows performance.now() and corrects towards the audio clock, whose readings are coarse.
// Small errors are corrected slowly, so notes move smoothly. A lasting error means that the audio clock jumped, and is
// corrected at once. All times are in milliseconds.
export function createSongClock({ settleMs = 555, watchMs = 200, jumpMs = 4 } = {}) {
  let offset = null;
  let begin;
  let last;
  let recent = []; // [time, error] of the latest readings
  let jumps = 0;
  return {
    get jumps() { return jumps; },
    update(now, audio) {
      if (offset === null) { offset = audio - now; begin = now; last = now; return audio; }
      const error = audio - now - offset;
      // At the start, a plain average finds the right place sooner than the slow correction
      const settled = Math.min(settleMs, Math.max(now - begin, 1));
      const share = 1 - Math.exp((last - now) / settled);
      last = now;
      recent.push([now, error]);
      while (recent[0][0] < now - watchMs) recent.shift();
      const lasting = recent.reduce((sum, [, value]) => sum + value, 0) / recent.length;
      if (now - begin > 1000 && now - recent[0][0] > watchMs * 0.8 && Math.abs(lasting) > jumpMs) {
        offset += lasting;
        recent = [];
        jumps += 1;
      } else {
        offset += error * share;
        for (const reading of recent) reading[1] -= error * share; // Keeps errors relative to the current offset
      }
      return now + offset;
    },
  };
}
