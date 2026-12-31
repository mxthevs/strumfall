/**
 * Asks the browser not to turn the display off while notes move, because a guitar does not count as using the computer
 * (SPEC-010, F-27). The browser may refuse, and takes it back while the page is hidden.
 */
export function keepDisplayOn(onRefused: () => void) {
  let isWanted = false;
  let lock: WakeLockSentinel | null = null;
  let isAsking = false;

  const letGo = () => {
    void lock?.release();
    lock = null;
  };
  async function ask() {
    if (!isWanted || isAsking || document.hidden || (lock && !lock.released)) return;
    isAsking = true;
    try {
      lock = await navigator.wakeLock.request("screen");
    } catch {
      onRefused(); // Also where the browser does not know it
    }
    isAsking = false;
    if (!isWanted) letGo(); // The song was over sooner
  }
  document.addEventListener("visibilitychange", () => void ask());
  return (next: boolean) => {
    if (next === isWanted) return;
    isWanted = next;
    if (isWanted) void ask();
    else letGo();
  };
}
