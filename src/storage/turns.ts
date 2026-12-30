/** Waits until no other page of the game changes the library. Fails if the signal is aborted before its turn comes. */
export function takeTurn(signal: AbortSignal, work: () => Promise<void>): Promise<void> {
  return navigator.locks.request("strumfall-library", { signal }, work);
}
