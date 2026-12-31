const REST_MS = 500;

/** Does the work when nobody has asked for it for a moment, for what changes many times in a second. */
export function rested(work: () => void) {
  let timer = 0;
  const cancel = () => clearTimeout(timer);
  return {
    ask() {
      cancel();
      timer = window.setTimeout(work, REST_MS);
    },
    cancel,
  };
}
