// Generates the test files in audio/, which Git ignores. Needs ffmpeg. Usage: node make-audio.mjs
import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { makeStem } from "./signal.mjs";
import { variants } from "./variants.mjs";

const folder = fileURLToPath(new URL("audio/", import.meta.url));
mkdirSync(folder, { recursive: true });
const encoders = execFileSync("ffmpeg", ["-hide_banner", "-encoders"]).toString();
console.log(execFileSync("ffmpeg", ["-version"]).toString().split("\n")[0]);
await Promise.all(variants.map(async ({ file, rate, channels, slot, encode }) => {
  if (!encoders.includes(` ${encode[1]} `)) { console.log(`${file}: skipped, this ffmpeg has no ${encode[1]}`); return; }
  const stem = makeStem(rate, channels, slot);
  const raw = new Float32Array(stem[0].length * channels);
  stem.forEach((samples, channel) => samples.forEach((value, i) => { raw[i * channels + channel] = value; }));
  const source = `${folder}${file}.raw`;
  writeFileSync(source, raw);
  await promisify(execFile)("ffmpeg", ["-y", "-v", "error", "-f", "f32le", "-ar", String(rate), "-ac", String(channels), "-i", source, "-map_metadata", "-1", ...encode, folder + file]);
  rmSync(source);
  console.log(`${file}: made`);
}));
