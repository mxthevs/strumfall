/** An audio file as packets for the browser's decoder. All numbers of samples are at the rate of the file. */
export type PackedStem = {
  config: AudioDecoderConfig;
  /** How many decoded samples come before the true start. */
  skip: number;
  /** From the true start to the true end. */
  samples: number;
  /** Begins at the start of the file each time. */
  packets: () => AsyncGenerator<Uint8Array>;
};

/** The file may be fine, but only the browser can decode it, as a whole (ADR-0010). */
export class NotInPieces extends Error {}
