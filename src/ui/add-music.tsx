import { useRef } from "preact/hooks";

export type AddMusicProps = { addFiles: (files: readonly File[]) => void };

type FileButtonProps = {
  label: string;
  /** Says more than the label, for screen readers. */
  name?: string;
  isFolder: boolean;
  onFiles: AddMusicProps["addFiles"];
};

export function FileButton({ label, name = label, isFolder, onFiles }: FileButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  const take = ({ currentTarget }: { currentTarget: HTMLInputElement }) => {
    const files = [...(currentTarget.files ?? [])];
    currentTarget.value = ""; // So that the same folder can be chosen again
    if (files.length) onFiles(files);
  };
  return (
    <>
      <button type="button" data-needs-key aria-label={name} onClick={() => input.current?.click()}>
        {label}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        {...{ webkitdirectory: isFolder }}
        aria-label={name}
        onChange={take}
      />
    </>
  );
}

export function AddMusic({ addFiles }: AddMusicProps) {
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
