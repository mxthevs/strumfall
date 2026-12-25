// Compares two pictures. Usage: node compare.mjs <a.png> <b.png>
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
const [a, b] = process.argv.slice(2).map((file) => PNG.sync.read(readFileSync(file)));
let worst = 0; let over8 = 0; let same = 0;
for (let i = 0; i < a.data.length; i += 4) { const d = Math.max(...[0, 1, 2].map((k) => Math.abs(a.data[i + k] - b.data[i + k]))); worst = Math.max(worst, d); if (d > 8) over8 += 1; if (!d) same += 1; }
const total = a.data.length / 4;
console.log({ size: [a.width, a.height], largestDifference: worst, percentIdentical: +(100 * same / total).toFixed(2), percentOver8: +(100 * over8 / total).toFixed(4) });
