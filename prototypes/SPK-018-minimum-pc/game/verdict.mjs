// Judges a run as the report says. No browser needed.
const digits = (value, count = 2) => Number(value.toFixed(count));
const at = (values, share) => { const sorted = Float64Array.from(values).sort(); return sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))]; };
export const spread = (values) => ({ median: digits(at(values, 0.5)), p99: digits(at(values, 0.99)), max: digits(at(values, 1)) });

export function judgeFrames(gaps) {
  const fps = (1000 * gaps.length) / gaps.reduce((sum, gap) => sum + gap, 0);
  const late = (100 * gaps.filter((gap) => gap > 25).length) / gaps.length;
  return { ok: fps >= 59.5 && late < 1, fps: digits(fps), latePercent: digits(late, 3), gapMs: spread(gaps), over50: gaps.filter((gap) => gap > 50).length };
}
// readings: [performance.now(), audio clock, song clock], in milliseconds. The average over the surrounding second is the true audio clock
export function judgeClock(readings) {
  const errors = [];
  let from = 0, to = 0, sum = 0;
  const [first] = readings[0], [end] = readings.at(-1);
  for (const [now, , song] of readings) {
    while (to < readings.length && readings[to][0] <= now + 500) { sum += readings[to][1] - readings[to][0]; to += 1; }
    while (readings[from][0] < now - 500) { sum -= readings[from][1] - readings[from][0]; from += 1; }
    if (now - first >= 500 && end - now >= 500) errors.push(Math.abs(song - now - sum / (to - from)));
  }
  const within2ms = (100 * errors.filter((error) => error <= 2).length) / errors.length;
  return { ok: within2ms >= 99, within2msPercent: digits(within2ms, 3), errorMs: spread(errors) };
}
// samples: [second, MB]. Null while the run is too short to tell
export function judgeMemory(samples, seconds) {
  const part = (from, until) => samples.filter(([second]) => second >= from && second < until).map(([, megabytes]) => megabytes);
  const early = part(60, 120), late = part(seconds - 60, seconds + 1);
  if (seconds < 180 || early.length < 3 || late.length < 3) return { ok: null, highestMB: samples.length ? Math.round(Math.max(...samples.map(([, megabytes]) => megabytes))) : null };
  const rise = at(late, 0.5) - at(early, 0.5);
  return { ok: rise <= 50, secondMinuteMB: Math.round(at(early, 0.5)), lastMinuteMB: Math.round(at(late, 0.5)), riseMB: Math.round(rise) };
}
