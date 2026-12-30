import { chooseChart } from "../formats/read-chart";
import type { Chosen, ChosenFile } from "../storage/chosen-files";
import type { FolderContents } from "../storage/folder-files";
import type { Handles } from "../storage/remembered-folder";
import { isSng, isSongIni } from "./find-songs";
import type { Folder } from "./song";

/** Something to read songs from: a folder, or single files that are one song. */
export type Source = Pick<Folder, "name" | "isLoose"> & {
  list: () => Promise<FolderContents>;
  /** It may never arrive. */
  handles: Promise<Handles>;
};

async function handlesOf(files: readonly ChosenFile[]): Promise<Handles> {
  const all = await Promise.all(files.map(async ({ name, handles }) => ({ name, handles: await handles })));
  // Without one of its files, the song could not be opened. Its settings are saved, so a hidden song.ini may be missing
  const isWhole = all.every(({ name, handles }) => handles.length > 0 || isSongIni(name));
  return isWhole ? all.flatMap(({ handles }) => handles) : [];
}

const fromFiles = (name: string, files: readonly ChosenFile[]): Source => {
  return {
    name,
    isLoose: true,
    async list() {
      const opened = files.map(async ({ name: path, open }) => ({ path, file: await open() }));
      return { files: await Promise.all(opened), hasUnread: false };
    },
    handles: handlesOf(files),
  };
};

/** Each .sng is a song, and a chart is one together with everything else that was chosen beside it (SPEC-007, F-3). */
export function sourcesOf({ folders, files }: Chosen): Source[] {
  const containers = files.filter(({ name }) => isSng(name));
  const others = files.filter(({ name }) => !isSng(name));
  const chart = chooseChart(others.map(({ name }) => name));
  return [
    ...folders.map((folder) => ({ ...folder, isLoose: false })),
    ...containers.map((file) => fromFiles(file.name, [file])),
    ...(chart === null ? [] : [fromFiles(chart, others)]),
  ];
}
