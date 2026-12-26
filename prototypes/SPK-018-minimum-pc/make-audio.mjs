// Makes two made-up songs of eight stereo stems in game/audio/, which Git ignores: Vorbis at 44.1 kHz and Opus at 48 kHz.
// Each stem is a pulsing chord with some noise, so that its bit rate is like that of music. Usage: node make-audio.mjs [ffmpeg]
import { execFile } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const ffmpeg = process.argv[2] ?? "ffmpeg";
const folder = fileURLToPath(new URL("game/audio/", import.meta.url));
mkdirSync(folder, { recursive: true });
const seconds = 300;
const formats = [["vorbis", "ogg", 44100, "libvorbis"], ["opus", "opus", 48000, "libopus"]];
await Promise.all(Array.from({ length: 8 }, async (_, stem) => {
  for (const [name, extension, rate, codec] of formats) {
    const root = 55 * 2 ** ((stem * 5) / 12);
    const side = (channel) => [
      `sine=f=${root.toFixed(2)}:r=${rate}:d=${seconds}`, `sine=f=${(root * 1.5 + channel).toFixed(2)}:r=${rate}:d=${seconds}`,
      `anoisesrc=c=pink:a=0.12:r=${rate}:d=${seconds}:seed=${stem * 2 + channel + 1}`,
    ];
    const inputs = [...side(0), ...side(1)].map((source, i) => `${source}[s${i}]`).join(";");
    const graph = `${inputs};[s0][s1][s2]amix=3[l];[s3][s4][s5]amix=3[r];[l][r]join=inputs=2:channel_layout=stereo,tremolo=f=${1 + (stem % 4)}:d=0.7,volume=0.5[out]`;
    const file = `${folder}${name}-${stem}.${extension}`;
    await promisify(execFile)(ffmpeg, ["-y", "-v", "error", "-filter_complex", graph, "-map", "[out]", "-map_metadata", "-1", "-c:a", codec, "-b:a", "96k", file]);
    console.log(`${name}-${stem}: ${(statSync(file).size / 1e6).toFixed(1)} MB`);
  }
}));
