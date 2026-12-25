// Synthetic data and work used by the page and by the worker.
export function makeIndex(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: i, title: `Synthetic song ${i}`, artist: `Synthetic artist ${i % 400}`, album: `Synthetic album ${i % 900}`, charter: `Charter ${i % 70}`,
    genre: `Genre ${i % 20}`, year: 1970 + (i % 55), lengthMs: 180000 + (i % 90) * 1000, path: `Library/Pack ${i % 40}/Synthetic artist ${i % 400} - Synthetic song ${i}`,
    chart: { file: i % 2 ? "notes.chart" : "notes.mid", size: 90000 + i, modified: 1700000000000 + i, hash: (i * 2654435761 % 4294967296).toString(16).padStart(40, "0") },
    audio: Array.from({ length: 1 + (i % 6) }, (_, k) => ({ file: `track_${k}.ogg`, size: 4000000 + k })),
    parts: ["lead", "bass", "rhythm"].slice(0, 1 + (i % 3)).map((part) => ({ part, difficulties: ["easy", "medium", "hard", "expert"], notes: [120, 260, 480, 900], rating: i % 7 })),
  }));
}
export function makeChart(notes) {
  const lines = ["[Song]", "{", "  Resolution = 192", "}", "[SyncTrack]", "{", "  0 = TS 4", "  0 = B 120000", "}", "[ExpertSingle]", "{"];
  for (let i = 0; i < notes; i += 1) lines.push(`  ${i * 48} = N ${i % 5} ${i % 7 ? 0 : 96}`);
  return `${lines.join("\n")}\n}\n`;
}
export function readChart(text) {
  const notes = [];
  for (const [, tick, lane, length] of text.matchAll(/^\s*(\d+) = N (\d) (\d+)$/gm)) notes.push({ tick: Number(tick), lane: Number(lane), length: Number(length) });
  return notes;
}
