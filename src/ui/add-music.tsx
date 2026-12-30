import { useEffect, useRef } from "preact/hooks";

export type AddMusicProps = {
  addFiles: (files: readonly File[]) => void;
  /** Must read the data in the event itself. */
  addDropped: (data: DataTransfer) => void;
};

/** Files can be dropped anywhere on the page. Without this, the browser would open them instead of the game. */
function useDrop(addDropped: AddMusicProps["addDropped"]) {
  useEffect(() => {
    const holdsFiles = ({ dataTransfer }: DragEvent) => dataTransfer?.types.includes("Files") ?? false;
    const allow = (event: DragEvent) => {
      if (holdsFiles(event)) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      if (!event.dataTransfer || !holdsFiles(event)) return;
      event.preventDefault();
      addDropped(event.dataTransfer);
    };
    addEventListener("dragover", allow);
    addEventListener("drop", drop);
    return () => {
      removeEventListener("dragover", allow);
      removeEventListener("drop", drop);
    };
  }, [addDropped]);
}

type FileButtonProps = { label: string; isFolder: boolean; onFiles: AddMusicProps["addFiles"] };

function FileButton({ label, isFolder, onFiles }: FileButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  const take = ({ currentTarget }: { currentTarget: HTMLInputElement }) => {
    const files = [...(currentTarget.files ?? [])];
    currentTarget.value = ""; // So that the same folder can be chosen again
    if (files.length) onFiles(files);
  };
  return (
    <>
      <button type="button" onClick={() => input.current?.click()}>
        {label}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        {...{ webkitdirectory: isFolder }}
        aria-label={label}
        onChange={take}
      />
    </>
  );
}

export function AddMusic({ addFiles, addDropped }: AddMusicProps) {
  useDrop(addDropped);
  return (
    <>
      <p>
        Drop a folder with songs anywhere on this page, or choose one. For a single chart, choose it together with its
        audio.
      </p>
      <p>
        <FileButton label="Add a folder" isFolder onFiles={addFiles} />
        <FileButton label="Add single files" isFolder={false} onFiles={addFiles} />
      </p>
      <p>Everything stays on your computer, and your files are never changed.</p>
    </>
  );
}
