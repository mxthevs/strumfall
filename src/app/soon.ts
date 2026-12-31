/**
 * Gives a function that does the work once, right after the code that is running. Many calls in a row become one. A page
 * must not be drawn from inside its own effects either: Preact then put the same screen on it again and again.
 */
export function soon(work: () => void) {
  let isWaiting = false;
  return () => {
    if (isWaiting) return;
    isWaiting = true;
    queueMicrotask(() => {
      isWaiting = false;
      work();
    });
  };
}
