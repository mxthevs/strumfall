// Makes the two sounds that the game measures decoders with, and the audio files of the tests. All are synthetic: short
// pulses at known times over a hum. Needs ffmpeg, so the results are committed. Usage: node scripts/make-audio.mjs [ffmpeg]
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { KNOWN_PULSES, KNOWN_RATE } from "../src/audio/known-sounds.ts";
import { makePulses } from "../tests/audio/make-pulses.ts";
import { audioFiles, pulseTimes, seconds } from "../tests/fixtures/audio/files.ts";

const root = resolve(import.meta.dirname, "..");
const ffmpeg = process.argv[2] ?? "ffmpeg";

function encode(path, rate, channels, options) {
  const input = Buffer.alloc(channels[0].length * channels.length * 4);
  channels.forEach((samples, channel) => {
    samples.forEach((value, i) => {
      input.writeFloatLE(value, (i * channels.length + channel) * 4);
    });
  });
  const from = ["-f", "f32le", "-ar", rate, "-ac", channels.length, "-i", "-"];
  // Ogg files hold a random number without this. MP3 files get another tag with it, which Firefox reads differently
  const same = path.endsWith(".mp3") ? [] : ["-fflags", "+bitexact"];
  const plain = ["-map_metadata", "-1", ...same];
  execFileSync(ffmpeg, ["-y", "-v", "error", ...from, ...plain, ...options, join(root, path)].map(String), { input });
  console.log(`made ${path}`);
}

const known = [makePulses(KNOWN_RATE, 1, KNOWN_PULSES)];
const untagged = ["-write_xing", "0", "-id3v2_version", "0"];
encode("src/audio/known-sound.mp3", KNOWN_RATE, known, ["-c:a", "libmp3lame", "-b:a", "64k", ...untagged]);
// Several pages, as in any song. Safari cuts 576 samples more from the start of a file with only one (SPEC-001)
const pages = ["-page_duration", 250_000];
encode("src/audio/known-sound.ogg", KNOWN_RATE, known, ["-c:a", "libvorbis", "-q:a", "4", ...pages]);
for (const [slot, { name, rate, channels, options }] of audioFiles.entries()) {
  const stem = Array.from({ length: channels }, (_, channel) => {
    return makePulses(rate, seconds, pulseTimes(slot, channel), 220 + 40 * slot);
  });
  encode(`tests/fixtures/audio/${name}`, rate, stem, options);
}
