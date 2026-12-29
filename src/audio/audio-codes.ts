/** Everything that can go wrong with the sound of a song (SPEC-003, F-20). */
export const AUDIO_CODES = [
  "output-did-not-start",
  "could-not-measure-decoders",
  "could-not-load-player",
  "file-gone",
  "file-silent",
  "no-file-playable",
  "sound-had-gaps",
  "clock-jumped",
  "output-stopped",
  "devices-changed",
] as const;
export type AudioCode = (typeof AUDIO_CODES)[number];

/** Why a song does not start. */
export type StartFailure = Extract<
  AudioCode,
  "output-did-not-start" | "could-not-measure-decoders" | "could-not-load-player" | "file-gone" | "no-file-playable"
>;
/** Why a song pauses by itself. */
export type InterruptionCode = Extract<AudioCode, "clock-jumped" | "output-stopped" | "devices-changed">;
