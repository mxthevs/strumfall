import { useState } from "preact/hooks";
import type { FolderState } from "../library/library";
import { type AddMusicProps, FileButton } from "./add-music";
import { focusNeighbor } from "./keep-focus";
import { resultWords } from "./scan-status";
import { countWords } from "./song-words";

export type FolderListProps = AddMusicProps & {
  folders: readonly FolderState[];
  openRemembered: () => void;
  /** Looks for what has changed. Only for folders that the browser can open by itself. */
  rescan: (folderId: string) => void;
  /** Reads every song again. */
  readCompletely: (folderId: string) => void;
  removeFolder: (folderId: string) => void;
};

/** Why songs cannot be opened now, and what the player can do. */
const ACCESS_WORDS = {
  open: "",
  asks: "The browser asks for your permission before the game can open it.",
  closed: "Add it again to open its songs. This browser does not let the game do that by itself.",
  missing: "It is not where it was. If you moved or renamed it, add it again.",
} as const;

type FolderRowProps = Omit<FolderListProps, "folders" | "openRemembered"> & { state: FolderState };

function FolderRow({ state, addFiles, rescan, readCompletely, removeFolder }: FolderRowProps) {
  const [isAsking, setIsAsking] = useState(false);
  const { folder, songs, access, result } = state;
  const { id, name, handles } = folder;
  const isRemembered = handles.length > 0;
  return (
    <li>
      <p>
        <strong>{name}</strong>: {access === "open" && result ? resultWords(result) : `${countWords(songs)}.`}{" "}
        {ACCESS_WORDS[access]}
        {access === "open" && !isRemembered && "To find new songs in it, add it again."}
      </p>
      {isAsking && <p>Remove this folder and its songs from the library? The files stay on your computer.</p>}
      {isAsking ? (
        <p>
          {/* First, so that a second click of a double click keeps the folder */}
          <button type="button" aria-label={`Keep it: ${name}`} onClick={() => setIsAsking(false)}>
            Keep it
          </button>
          <button
            type="button"
            aria-label={`Yes, remove: ${name}`}
            onClick={({ currentTarget }) => {
              focusNeighbor(currentTarget);
              removeFolder(id);
            }}
          >
            Yes, remove
          </button>
        </p>
      ) : (
        <p>
          {access === "open" && isRemembered && (
            <button type="button" aria-label={`Rescan: ${name}`} onClick={() => rescan(id)}>
              Rescan
            </button>
          )}
          {access !== "asks" && (
            <FileButton label="Add it again" name={`Add it again: ${name}`} isFolder onFiles={addFiles} />
          )}
          {access === "open" && (
            <button type="button" aria-label={`Read every song again: ${name}`} onClick={() => readCompletely(id)}>
              Read every song again
            </button>
          )}
          <button type="button" aria-label={`Remove: ${name}`} onClick={() => setIsAsking(true)}>
            Remove
          </button>
        </p>
      )}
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
          <button type="button" data-needs-key onClick={openRemembered}>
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
