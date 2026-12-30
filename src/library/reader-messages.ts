import type { FolderFile } from "../storage/folder-files";
import type { Handles } from "../storage/remembered-folder";
import type { SongFacts } from "./song";
import type { Listed, ReadSongs } from "./song-reader";

export type ToReader =
  | { kind: "files"; files: FolderFile[]; isLast: boolean; hasUnread: boolean }
  | { kind: "handles"; handles: Handles }
  | ({ kind: "read" } & ReadSongs);

export type FromReader =
  | ({ kind: "listed" } & Listed)
  | { kind: "facts"; facts: [path: string, facts: SongFacts][] }
  | { kind: "done" }
  /** Without the error, because it may contain a path. */
  | { kind: "failed" };
