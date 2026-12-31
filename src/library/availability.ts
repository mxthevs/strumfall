import type { FolderState, LibraryState } from "./library";
import type { Song } from "./song";

/** Whether the files of a song can be opened now, or what is in the way. */
export type Availability = FolderState["access"];

export function availabilityIn(folders: LibraryState["folders"]): (song: Song) => Availability {
  const access = new Map(folders.map(({ folder, access: state }) => [folder.id, state]));
  return ({ isMissing, folderId }) => (isMissing ? "missing" : (access.get(folderId) ?? "closed"));
}
