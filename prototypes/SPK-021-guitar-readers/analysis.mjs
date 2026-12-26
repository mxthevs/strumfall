// The arithmetic of the check, separate from the page so that Node.js can test it.
export const percentile = (values, share) => { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))]; };

// How long a press at a random moment waits for the next reading, from the times of all readings.
// A gap of length g holds g / total of all moments, and a press in it waits evenly between 0 and g
export function waiting(times) {
  const gaps = times.slice(1).map((time, i) => Math.max(0, time - times[i]));
  const total = gaps.reduce((sum, gap) => sum + gap, 0);
  const above = (wait) => gaps.reduce((sum, gap) => sum + Math.max(0, gap - wait), 0) / total;
  const at = (share) => { let low = 0; let high = Math.max(...gaps); for (let i = 0; i < 40; i += 1) { const middle = (low + high) / 2; if (above(middle) > 1 - share) low = middle; else high = middle; } return high; };
  return { readings: times.length, perSecond: Math.round((1000 * gaps.length) / total), waitMs: { median: +at(0.5).toFixed(2), p99: +at(0.99).toFixed(2), longest: +Math.max(...gaps).toFixed(2) } };
}

// Pairs the presses that two readers saw. Both see the same guitar, so the order of the actions must be the same
export function pair(one, other) {
  const presses = (actions) => actions.filter(({ control }) => control !== "whammy");
  const [a, b] = [presses(one), presses(other)];
  const name = ({ control, down }) => `${control} ${down}`;
  // Readers do not start at the same moment, so the first actions of one may be missing in the other
  for (const [skipA, skipB] of [[0, 0], [1, 0], [0, 1], [2, 0], [0, 2], [3, 0], [0, 3]]) {
    const [left, right] = [a.slice(skipA), b.slice(skipB)];
    const count = Math.min(left.length, right.length);
    if (count < 5 || Math.abs(left.length - right.length) > 3 || !left.slice(0, count).every((action, i) => name(action) === name(right[i]))) continue;
    const differences = left.slice(0, count).map((action, i) => Math.abs(action.time - right[i].time));
    return { pairs: count, medianMs: +percentile(differences, 0.5).toFixed(2), p99Ms: +percentile(differences, 0.99).toFixed(2), longestMs: +Math.max(...differences).toFixed(2) };
  }
  return { pairs: 0, first: a.length, second: b.length };
}

// Whether the recorded actions are exactly the prompted ones, whatever the order within a chord
export function judge(step, actions) {
  if (step.whammy) {
    const values = actions.filter(({ control }) => control === "whammy").map(({ value }) => value);
    const other = actions.filter(({ control }) => control !== "whammy").length;
    return { ok: Math.max(0, ...values) > 0.95 && values.at(-1) < 0.05 && other === 0, highest: +Math.max(0, ...values).toFixed(3), last: values.at(-1) === undefined ? null : +values.at(-1).toFixed(3), steps: values.length, other };
  }
  const counts = {};
  for (const { control, down } of actions) if (control !== "whammy") counts[`${control} ${down ? "down" : "up"}`] = (counts[`${control} ${down ? "down" : "up"}`] ?? 0) + 1;
  const wanted = {};
  for (const control of step.controls) for (const way of ["down", "up"]) wanted[`${control} ${way}`] = step.times ?? 1;
  const keys = new Set([...Object.keys(counts), ...Object.keys(wanted)]);
  return { ok: [...keys].every((key) => counts[key] === wanted[key]), counts };
}
export const steps = [
  ...["green", "red", "yellow", "blue", "orange", "strum up", "strum down"].map((control) => ({ say: `Press and release: ${control}`, controls: [control] })),
  { say: "Hold together, then release: green + red", controls: ["green", "red"] },
  { say: "Hold together, then release: red + yellow + blue", controls: ["red", "yellow", "blue"] },
  { say: "Hold together, then release: green + orange", controls: ["green", "orange"] },
  { say: "Hold together, then release: all five frets", controls: ["green", "red", "yellow", "blue", "orange"] },
  { say: "Hold green + yellow, strum down once, let go", controls: ["green", "yellow", "strum down"] },
  { say: "Strum down exactly 10 times, quickly, no frets", controls: ["strum down"], times: 10 },
  { say: "Tap green exactly 10 times, quickly", controls: ["green"], times: 10 },
  { say: "Push the whammy bar all the way, then let it go", whammy: true, controls: [] },
];
