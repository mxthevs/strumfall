import type { Song } from "./song";

/** Paths are sent along, because a copied file may lose its own. */
export type ToImport = { files: { path: string; file: File }[]; last: boolean };
export type FromImport =
  { kind: "found"; songs: number } | { kind: "songs"; songs: Song[] } | { kind: "done" } | { kind: "failed" };
