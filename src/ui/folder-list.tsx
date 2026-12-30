import { useState } from "preact/hooks";
import type { FolderState } from "../library/library";
import { focusNeighbor } from "./keep-focus";
import { resultWords } from "./scan-status";
import { countWords } from "./song-words";

export type FolderListProps = {
  folders: readonly FolderState[];
  openRemembered: () => void;
  /** Reads every song again. */
  readCompletely: (folderId: string) => void;
  removeFolder: (folderId: string) => void;
};

const ACCESS = {
  open: "",
  asks: "The browser asks for your permission before the game can open it.",
  closed: "Add it again to open its songs. This browser does not let the game do that by itself.",
  missing: "It is not where it was. If you moved or renamed it, add it again.",
} as const;

type FolderRowProps = Omit<FolderListProps, "folders" | "openRemembered"> & { state: FolderState };

function FolderRow({ state, readCompletely, removeFolder }: FolderRowProps) {
  const [isAsking, setIsAsking] = useState(false);
  const { folder, songs, access, result } = state;
  const { id, name } = folder;
  return (
    <li>
      <p>
        <strong>{name}</strong>: {access === "open" && result ? resultWords(result) : `${countWords(songs)}.`}{" "}
        {ACCESS[access]}
      </p>
      {isAsking && <p>Remove this folder and its songs from the library? The files stay on your computer.</p>}
      <p>
        {access === "open" && !isAsking && (
          <button type="button" aria-label={`Read every song again: ${name}`} onClick={() => readCompletely(id)}>
            Read every song again
          </button>
        )}
        <button
          type="button"
          aria-label={`${isAsking ? "Yes, remove" : "Remove"}: ${name}`}
          onClick={({ currentTarget }) => {
            if (!isAsking) {
              setIsAsking(true);
              return;
            }
            focusNeighbor(currentTarget);
            removeFolder(id);
          }}
        >
          {isAsking ? "Yes, remove" : "Remove"}
        </button>
        {isAsking && (
          <button type="button" onClick={() => setIsAsking(false)}>
            Keep it
          </button>
        )}
      </p>
    </li>
  );
}

/** Single files have no folder that the player knows, so they appear only as songs. */
export function FolderList({ folders, openRemembered, ...actions }: FolderListProps) {
  const shown = folders.filter(({ folder }) => !folder.isLoose);
  const mustAsk = folders.some(({ access }) => access === "asks");
  const hasClosedFiles = folders.some(({ folder, access }) => folder.isLoose && access !== "open" && access !== "asks");
  if (!shown.length && !mustAsk && !hasClosedFiles) return null;
  return (
    <section aria-labelledby="folders-title">
      <h2 id="folders-title" tabIndex={-1}>
        Folders
      </h2>
      {mustAsk && (
        <p>
          <button type="button" onClick={openRemembered}>
            Open my folders
          </button>
        </p>
      )}
      {hasClosedFiles && <p>You added some songs as single files. Add those files again to open the songs.</p>}
      <ul>
        {shown.map((state) => {
          return <FolderRow key={state.folder.id} state={state} {...actions} />;
        })}
      </ul>
    </section>
  );
}
