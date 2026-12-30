import type { LibraryState } from "../library/library";
import { AddMusic, type AddMusicProps } from "./add-music";
import { FolderList, type FolderListProps } from "./folder-list";
import { ScanStatus } from "./scan-status";
import { SongLists, type SongListsProps } from "./song-lists";

export type LibraryActions = AddMusicProps &
  Omit<FolderListProps, "folders"> &
  Omit<SongListsProps, "listing"> & { stop: () => void };
export type LibraryPanelProps = { state: LibraryState; actions: LibraryActions };

/** A plain view of the library. Its design comes with the setlist (SPEC-007, D-2). */
export function LibraryPanel({ state, actions }: LibraryPanelProps) {
  const { addFiles, addDropped, stop, openRemembered, readCompletely, removeFolder, ...songActions } = actions;
  const isEmpty = state.isLoaded && !state.folders.length;
  return (
    <section aria-labelledby="library-title">
      <h2 id="library-title">Your songs</h2>
      {isEmpty && <p>You have not added any songs yet.</p>}
      <AddMusic addFiles={addFiles} addDropped={addDropped} />
      <ScanStatus {...state} stop={stop} />
      <FolderList folders={state.folders} {...{ openRemembered, readCompletely, removeFolder }} />
      <SongLists listing={state.listing} {...songActions} />
    </section>
  );
}
