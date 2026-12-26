// Exists in Node.js, browsers, and workers, but only in the browser's type definitions (RES-014)
declare class TextDecoder {
  constructor(label?: string, options?: { fatal?: boolean });
  decode(input?: Uint8Array): string;
}
