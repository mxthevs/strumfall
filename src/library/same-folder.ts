import { type FoundState, haveSameFiles } from "./scan";
import type { Folder, Song } from "./song";

/** With at least this share of its songs, a folder with the same name is the same one. An assumption (SPEC-007, F-4). */
const ENOUGH = 0.5;

export type Sameness = { kind: "new" } | { kind: "same" | "unclear"; folder: Folder };

const isUnplayable = (songs: readonly Song[]) => songs.length > 0 && songs.every(({ problem }) => problem !== null);

/** Whether the library has this folder already, as far as its name and its songs can tell. */
export function recognizeFolder(
  chosen: Pick<Folder, "name" | "isLoose">,
  found: readonly FoundState[],
  library: { folders: readonly Folder[]; songs: readonly Song[] },
): Sameness {
  const byPath = new Map(found.map((state) => [state.path, state]));
  let best: { folder: Folder; share: number } | null = null;
  for (const folder of library.folders) {
    if (folder.name !== chosen.name || folder.isLoose !== chosen.isLoose) continue;
    const known = library.songs.filter(({ folderId }) => folderId === folder.id);
    const matches = known.filter(({ path, files }) => haveSameFiles(files, byPath.get(path)?.files ?? [])).length;
    const expected = known.filter(({ isMissing }) => !isMissing).length;
    // Nothing is lost if a folder without songs, or a single song that never worked, is replaced
    const isReplaceable = !known.length || (folder.isLoose && isUnplayable(known));
    const share = isReplaceable ? ENOUGH : matches / Math.max(expected, matches, 1);
    if (!best || share > best.share) best = { folder, share };
  }
  if (!best?.share) return { kind: "new" };
  return { kind: best.share >= ENOUGH ? "same" : "unclear", folder: best.folder };
}
