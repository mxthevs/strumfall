// The arithmetic of calibration, without a browser. All times are in milliseconds of song time unless stated.
const sorted = (values) => [...values].sort((a, b) => a - b);
export const median = (values) => { const all = sorted(values); const half = all.length >> 1; return all.length % 2 ? all[half] : (all[half - 1] + all[half]) / 2; };
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const digits = (value) => Number(value.toFixed(2));

// Each strum belongs to the nearest beat, and a beat takes only its nearest strum
export function distances(strums, beats, reach) {
  return beats.map((beat) => strums.filter((strum) => beats.every((other) => Math.abs(strum - beat) <= Math.abs(strum - other)) && Math.abs(strum - beat) <= reach).map((strum) => strum - beat).sort((a, b) => Math.abs(a) - Math.abs(b))[0]).filter((value) => value !== undefined);
}
export function judge(strums, beats, reach) {
  const all = distances(strums, beats, reach);
  if (!all.length) return { valid: false, matched: 0, strums: strums.length };
  const middle = median(all);
  const average = mean(all);
  return { valid: all.length >= beats.length * 0.75, matched: all.length, strums: strums.length, median: digits(middle), mean: digits(average), deviation: digits(Math.sqrt(mean(all.map((value) => (value - average) ** 2)))), distances: all.map(digits) };
}

// ADR-0011: S is subtracted from every press. Notes are drawn earlier by P minus S, where the input delay cancels out
export const pressTime = (songTime, { sound }) => songTime - sound;
export const drawnTime = (songTime, { sound, picture }) => songTime + (picture - sound);
export const none = { sound: 0, picture: 0 };
export const spread = (values) => digits(Math.max(...values) - Math.min(...values));
