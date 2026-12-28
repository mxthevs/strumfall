/** Reads a file from its start to its end, a block at a time, so that it is never in memory as a whole. */
export function createFileReader(file: Blob) {
  let bytes = new Uint8Array();
  let from = 0;
  return {
    /** What was read and not dropped yet. */
    get bytes() {
      return bytes;
    },
    /** Whether so many bytes are left. They are then in `bytes`. */
    async need(count: number) {
      while (bytes.length < count && from < file.size) {
        const more = new Uint8Array(await file.slice(from, from + Math.max(65536, count - bytes.length)).arrayBuffer());
        from += more.length;
        const all = new Uint8Array(bytes.length + more.length);
        all.set(bytes);
        all.set(more, bytes.length);
        bytes = all;
      }
      return bytes.length >= count;
    },
    drop(count: number) {
      bytes = bytes.subarray(count);
    },
  };
}
export type FileReading = ReturnType<typeof createFileReader>;
