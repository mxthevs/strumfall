export type Work = (signal: AbortSignal) => Promise<void>;
export type WorkQueueOptions = {
  /** Runs around each work, such as waiting for other pages. Not around one that is alone. */
  around: (signal: AbortSignal, work: () => Promise<void>) => Promise<void>;
  onStopped: () => void;
  onFailed: () => void;
  onEnd: () => void;
};

/** Does one thing after the other. No call fails. */
export function createWorkQueue({ around, onStopped, onFailed, onEnd }: WorkQueueOptions) {
  let last: Promise<void> = Promise.resolve();
  const running = new Set<AbortController>();
  return {
    /** `canStop` is false for what the player did meanwhile, such as removing a song. It must not get lost. */
    add(work: Work, { canStop = true, isAlone = false } = {}): Promise<void> {
      const controller = new AbortController();
      const { signal } = controller;
      if (canStop) running.add(controller);
      const run = async () => {
        try {
          if (isAlone) await work(signal);
          else {
            await around(signal, async () => {
              signal.throwIfAborted();
              await work(signal);
            });
          }
        } catch {
          if (signal.aborted) onStopped();
          else onFailed();
        } finally {
          running.delete(controller);
          onEnd();
        }
      };
      last = last.then(run);
      return last;
    },
    /** Also what still waits, if it can be stopped. */
    stop() {
      for (const controller of running) controller.abort();
    },
    /** Resolves when everything that was added so far has ended. */
    idle: () => last,
  };
}

/** Ends with the signal, whatever the work does. A worker that was closed, for example, never answers. */
export function untilStopped<T>(signal: AbortSignal, work: Promise<T>): Promise<T> {
  return new Promise((done, fail) => {
    signal.addEventListener("abort", () => fail(signal.reason), { once: true });
    if (signal.aborted) fail(signal.reason);
    work.then(done, fail);
  });
}
