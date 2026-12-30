// Song folders as a browser hands them over. All content is synthetic (docs/testing/test-fixtures.md).
import type { FolderFile } from "../../src/storage/folder-files";
import { bytesOf, chart, type Files } from "../formats/build-files";

export const DAY_ONE = 1_000_000;

/** By path inside the chosen folder. The date is part of what the library compares. */
export function folderOf(files: Files, modified = DAY_ONE): FolderFile[] {
  return Object.entries(files).map(([path, content]) => {
    const name = path.slice(path.lastIndexOf("/") + 1);
    return { path, file: new File([new Uint8Array(bytesOf(content))], name, { lastModified: modified }) };
  });
}

/** A chart with this many notes, so that different numbers give different charts. */
export const chartWith = (notes: number, song?: string) => {
  const lines = Array.from({ length: notes }, (_, i) => `${i * 192} = N ${i % 5} 0`);
  return chart({ ExpertSingle: lines.join("\n") }, song ? { song } : {});
};
export const iniOf = (values: Record<string, string>) => {
  return ["[song]", ...Object.entries(values).map(([key, value]) => `${key} = ${value}`)].join("\n");
};

/** Whatever reads this file fails, as after it was deleted. */
export function goneFile(path: string): FolderFile {
  const file = new File(["x"], path.slice(path.lastIndexOf("/") + 1), { lastModified: DAY_ONE });
  const fail = () => Promise.reject(new DOMException("secret/path", "NotFoundError"));
  Object.assign(file, { arrayBuffer: fail, slice: () => Object.assign(new Blob(), { arrayBuffer: fail }) });
  return { path, file };
}
