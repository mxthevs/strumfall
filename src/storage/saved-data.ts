// What the rest of the game knows about saved data (ADR-0014; SPEC-002, F-15). Nothing here mentions how it is saved.

/** Everything that can go wrong with saved data. */
export const SAVED_DATA_CODES = [
  "could-not-open",
  "could-not-read",
  "could-not-save",
  "could-not-delete",
  "could-not-convert",
  "newer-data",
  "busy-in-another-page",
  "newer-game-in-another-page",
  "deleted-in-another-page",
] as const;
export type SavedDataCode = (typeof SAVED_DATA_CODES)[number];

/** Of the data, before and after a conversion. */
export type Versions = { fromVersion: number; toVersion: number };

export type SavedDataReports = {
  onProblem: (code: SavedDataCode, versions?: Versions) => void;
  /** This problem is over, if it was reported at all. */
  onSolved: (code: SavedDataCode) => void;
};

/** What is saved as records, beside the settings. */
export const COLLECTIONS = ["songs", "folders"] as const;
export type Collection = (typeof COLLECTIONS)[number];
export type SavedRecord = { id: string };
export type RecordChanges = Partial<
  Record<Collection, { put: readonly SavedRecord[]; remove: readonly SavedRecord["id"][] }>
>;

/** No call fails: problems go to the reports instead. */
export type SavedData = {
  /** Undefined if nothing was saved. */
  read: (name: string) => Promise<unknown>;
  /** Resolves to whether the value will still be there when the page has been closed. */
  write: (name: string, value: unknown) => Promise<boolean>;
  /** Resolves to whether the value will still be gone when the page has been closed. */
  remove: (name: string) => Promise<boolean>;
  /** Null if this page cannot know them, which does not mean that there are none. */
  readRecords: (collection: Collection) => Promise<unknown[] | null>;
  /** All of the changes or none. Resolves to whether they will still be there when the page has been closed. */
  changeRecords: (changes: RecordChanges, signal?: AbortSignal) => Promise<boolean>;
  /** Resolves to whether nothing is left. */
  deleteEverything: () => Promise<boolean>;
};
