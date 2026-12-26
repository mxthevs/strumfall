// A dense made-up chart of 64 seconds that repeats, and the key presses of a simulated player.
export const LOOP = 64;
function random(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

// Eight strums per second. A third are chords, and every fourth bar begins with a sustain
export function denseChart() {
  const next = random(7);
  const notes = [];
  for (let step = 0; step < LOOP * 8; step += 1) {
    const t = step / 8;
    const bar = Math.floor(t / 2);
    const low = Math.floor(next() * 5);
    const chord = low < 4 && next() < 0.42;
    const note = { t, lanes: chord ? [low, low + 1] : [low], len: 0, star: bar % 6 === 3, id: notes.length };
    if (bar % 4 === 0 && step % 16 === 0) { note.len = 0.9; step += 7; }
    notes.push(note);
  }
  return notes;
}
// Presses come 5 to 55 ms early, so that a note is judged before it reaches the line. 3% never come
export function presses(notes, seconds) {
  const next = random(99);
  const list = [];
  for (let round = 0; round * LOOP < seconds; round += 1) for (const note of notes) {
    const early = 0.005 + next() * 0.05;
    const skipped = next() < 0.03;
    const at = round * LOOP + note.t - early;
    if (at > 0 && at < seconds && !skipped) list.push({ at, lanes: note.lanes });
  }
  return list;
}
// Finds the note that a strum belongs to
export function createJudge(notes, window = 0.07) {
  const hits = new Set();
  let strums = 0;
  return {
    get strums() { return strums; },
    get hits() { return hits.size; },
    strum(time, held) {
      strums += 1;
      const round = Math.floor(time / LOOP);
      for (const k of [round, round + 1]) for (const note of notes) {
        if (Math.abs(note.t + k * LOOP - time) > window || hits.has(k * 10000 + note.id)) continue;
        if (note.lanes.length === held.size && note.lanes.every((lane) => held.has(lane))) { hits.add(k * 10000 + note.id); return true; }
      }
      return false;
    },
    wasHit: (note, round) => hits.has(round * 10000 + note.id),
  };
}
