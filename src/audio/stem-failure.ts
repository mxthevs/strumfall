/** A file that cannot be heard, or not from some place on. */
export type StemFailure = {
  /** Its position in the list that was given. */
  file: number;
  /** The browser can no longer read it. Choosing the folder again helps. */
  isGone: boolean;
};

export const isGone = (error: unknown) => {
  return error instanceof DOMException && ["NotFoundError", "NotReadableError"].includes(error.name);
};
