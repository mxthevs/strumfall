import type { SourceFile } from "./find-songs";
import type { FromImport, ToImport } from "./import-messages";
import { readPart } from "./read-song";
import type { Part, Song } from "./song";

export type LibraryState = {
  /** "searching" until the number of songs is known. */
  import: "none" | "searching" | "reading" | "done" | "failed";
  /** How many songs the folder has. */
  found: number;
  /** Those read so far, in the order of the folders. */
  songs: readonly Song[];
};

// Chromium looks at each file on the disk while it is copied to a worker, which stopped the page for 3.7 s with 20,000
// files (measured here on 2026-12-26). In small groups, the page stays usable
const filesAtOnce = 100;

/** The songs of the folder that was chosen last. They are gone when the page is closed. */
export function createLibrary(onChange: (state: LibraryState) => void) {
  let state: LibraryState = { import: "none", found: 0, songs: [] };
  let worker: Worker | null = null;
  let started = 0;
  let durationMs: number | null = null;
  let paths = new Map<string, File>();

  function change(next: Partial<LibraryState>) {
    state = { ...state, ...next };
    onChange(state);
  }
  function end(result: "done" | "failed") {
    durationMs = performance.now() - started;
    worker?.terminate();
    worker = null;
    change({ import: result });
  }

  async function send(files: readonly File[], to: Worker) {
    for (let start = 0; start < files.length; start += filesAtOnce) {
      await new Promise((done) => setTimeout(done));
      if (worker !== to) return; // Another folder was chosen meanwhile
      const group = files.slice(start, start + filesAtOnce);
      const message: ToImport = {
        files: group.map((file) => ({ path: pathOf(file), file })),
        last: start + filesAtOnce >= files.length,
      };
      to.postMessage(message);
    }
  }

  return {
    get state() {
      return state;
    },
    /** Forgets the songs of the folder before. Needs at least one file. */
    add(files: readonly File[]) {
      worker?.terminate();
      started = performance.now();
      durationMs = null;
      paths = new Map(files.map((file) => [pathOf(file), file]));
      change({ import: "searching", found: 0, songs: [] });
      worker = new Worker(new URL("./import.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<FromImport>) => {
        if (data.kind === "found") change({ import: "reading", found: data.songs });
        else if (data.kind === "songs") change({ songs: [...state.songs, ...data.songs].sort((a, b) => a.id - b.id) });
        else end(data.kind);
      };
      worker.onerror = () => end("failed");
      void send(files, worker);
    },
    audioOf({ folder, audio }: Song): File[] {
      return audio.flatMap((name) => paths.get(folder ? `${folder}/${name}` : name) ?? []);
    },
    /** The notes of a part, or a text for the player that says why there are none. */
    notesOf({ folder }: Song, part: Part) {
      const inside = new Map<string, SourceFile>();
      for (const [path, file] of paths) {
        const cut = path.lastIndexOf("/");
        if (path.slice(0, Math.max(0, cut)) !== folder) continue;
        inside.set(path.slice(cut + 1), { path, bytes: () => file.arrayBuffer() });
      }
      return readPart(inside, part);
    },
    /** The lines of the report (F-35): numbers and our own fixed words. */
    lines(): string[] {
      if (state.import === "none") return ["No folder chosen"];
      const problems = state.songs.flatMap(({ problem }) => problem ?? []);
      const notices = state.songs.flatMap((song) => song.notices);
      return [
        `Result: ${state.import}`,
        `Duration: ${durationMs === null ? "not finished" : `${Math.round(durationMs)} ms`}`,
        `Songs found: ${state.found}`,
        `Songs read: ${state.songs.length}`,
        `Songs with a problem: ${problems.length}`,
        ...countLines(problems),
        ...(notices.length ? ["Songs with a note:", ...countLines(notices)] : []),
      ];
    },
  };
}

const pathOf = (file: File) => file.webkitRelativePath || file.name;

function countLines(texts: readonly string[]) {
  const counts = new Map<string, number>();
  for (const text of texts) counts.set(text, (counts.get(text) ?? 0) + 1);
  return [...counts].sort(([, a], [, b]) => b - a).map(([text, count]) => `  ${text} ${count}`);
}
