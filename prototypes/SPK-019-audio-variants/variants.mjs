// Every file of the test. "tagless" MP3 files do not say how much silence their encoder added.
export const variants = [
  { file: "vorbis-44-stereo.ogg", rate: 44100, channels: 2, slot: 0, encode: ["-c:a", "libvorbis", "-q:a", "6"] },
  { file: "vorbis-48-mono.ogg", rate: 48000, channels: 1, slot: 0, encode: ["-c:a", "libvorbis", "-q:a", "6"] },
  { file: "opus-48-stereo.opus", rate: 48000, channels: 2, slot: 1, encode: ["-c:a", "libopus", "-b:a", "160k"] },
  { file: "opus-48-mono.opus", rate: 48000, channels: 1, slot: 1, encode: ["-c:a", "libopus", "-b:a", "96k"] },
  { file: "mp3-44-stereo.mp3", rate: 44100, channels: 2, slot: 2, encode: ["-c:a", "libmp3lame", "-b:a", "192k"] },
  { file: "mp3-44-stereo-tagless.mp3", rate: 44100, channels: 2, slot: 2, tagless: true, encode: ["-c:a", "libmp3lame", "-b:a", "192k", "-write_xing", "0"] },
  { file: "mp3-48-mono-tagless.mp3", rate: 48000, channels: 1, slot: 3, tagless: true, encode: ["-c:a", "libmp3lame", "-b:a", "96k", "-write_xing", "0", "-id3v2_version", "0"] },
  { file: "mp3-44-stereo-vbr.mp3", rate: 44100, channels: 2, slot: 3, encode: ["-c:a", "libmp3lame", "-q:a", "2"] },
  { file: "mp3-22-mono-tagless.mp3", rate: 22050, channels: 1, slot: 3, tagless: true, encode: ["-c:a", "libmp3lame", "-b:a", "64k", "-write_xing", "0"] },
  { file: "mp3-44-stereo-shine.mp3", rate: 44100, channels: 2, slot: 2, tagless: true, encode: ["-c:a", "libshine", "-b:a", "192k", "-write_xing", "0"] },
  { file: "wav-44-stereo-16.wav", rate: 44100, channels: 2, slot: 4, encode: ["-c:a", "pcm_s16le"] },
  { file: "wav-22-mono-16.wav", rate: 22050, channels: 1, slot: 4, encode: ["-c:a", "pcm_s16le"] },
  { file: "wav-48-stereo-24.wav", rate: 48000, channels: 2, slot: 4, encode: ["-c:a", "pcm_s24le"] },
  { file: "wav-44-mono-float.wav", rate: 44100, channels: 1, slot: 4, encode: ["-c:a", "pcm_f32le"] },
];
// Songs for playback: the first stem sets the sample rate of the output
export const songs = {
  "one rate": ["vorbis-44-stereo.ogg", "mp3-44-stereo.mp3", "mp3-44-stereo-vbr.mp3", "wav-44-stereo-16.wav"],
  "mixed rates": ["vorbis-44-stereo.ogg", "opus-48-stereo.opus", "mp3-44-stereo-tagless.mp3", "mp3-48-mono-tagless.mp3", "wav-22-mono-16.wav"],
  "another MP3 encoder": ["mp3-44-stereo-shine.mp3", "wav-44-stereo-16.wav"],
  "mixed rates at 48 kHz": ["opus-48-mono.opus", "vorbis-44-stereo.ogg", "mp3-44-stereo-tagless.mp3", "mp3-22-mono-tagless.mp3", "wav-44-mono-float.wav"],
};
