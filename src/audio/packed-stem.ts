/**
 * An audio file as packets for the browser's decoder, from its start or a later place on. All numbers of samples are at the
 * rate of the file.
 */
export type PackedStem = {
  config: AudioDecoderConfig;
  /** How many decoded samples come before that place. */
  skip: number;
  /** From there to the true end. */
  samples: number;
  /** Begins again each time. */
  packets: () => AsyncGenerator<Uint8Array>;
};

/** The file may be fine, but only the browser can decode it, as a whole (ADR-0010). */
export class NotInPieces extends Error {}
