// Files of the player, as the library sees them. They are only ever read (NFR-308).

/** The path begins inside the chosen folder, and its parts are separated by "/". */
export type FolderFile = { path: string; file: File };
export type FolderContents = {
  files: FolderFile[];
  /** Something inside could not be opened, such as a folder of the operating system. */
  hasUnread: boolean;
};
