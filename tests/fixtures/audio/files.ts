// The audio files of the tests, made by scripts/make-audio.mjs. Expected interpretation: every pulse is heard at the time
// given here, whatever delay the encoder and the browser's decoder add (SPK-019, SPEC-001 AC-8).
const lame = ["-c:a", "libmp3lame", "-b:a"];
const untagged = ["-write_xing", "0", "-id3v2_version", "0"]; // Does not say how much silence the encoder added
export const seconds = 3;
export const audioFiles = [
  { name: "song.ogg", rate: 44100, channels: 2, options: ["-c:a", "libvorbis", "-q:a", "4"] },
  { name: "guitar.opus", rate: 48000, channels: 2, options: ["-c:a", "libopus", "-b:a", "96k"] },
  { name: "rhythm.mp3", rate: 44100, channels: 2, options: [...lame, "128k"] },
  { name: "bass.mp3", rate: 44100, channels: 2, options: [...lame, "128k", ...untagged] },
  { name: "keys.mp3", rate: 22050, channels: 1, options: [...lame, "48k", ...untagged] },
  { name: "crowd.ogg", rate: 48000, channels: 1, options: ["-c:a", "libvorbis", "-q:a", "4"] },
];

/** Every file and channel has times of its own, so that each can be found when all play together. */
export const pulseTimes = (slot: number, channel: number) => {
  return [0.25, 0.9, 1.7, 2.35].map((time) => time + slot * 0.02 + channel * 0.2);
};
