// UTF-16 needs its mark. Everything else is UTF-8, or the encoding of older Windows programs (RES-003)
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export const linesOf = (text: string) => text.split(/\r\n|\r|\n/);

/** Global events are written with quotation marks, brackets, or neither. */
export const eventText = (text: string) => {
  return text
    .trim()
    .replace(/^"|"$/g, "")
    .replace(/^\[|\]$/g, "");
};

export const sectionName = (event: string) => event.match(/^(?:section|prc)[ _](.*)$/)?.[1] ?? null;
