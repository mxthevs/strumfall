const SETTLE = 555; // Milliseconds. In Edge the value flickers by up to 30 ms (SPK-020), which must not move the song

/** Follows the delay between the audio clock and the speakers slowly. All values are in milliseconds. */
export function createOutputDelay() {
  let smooth = 0;
  let last = 0;
  return (now: number, reported: number) => {
    // Edge first says 0, until it knows the delay
    if (smooth === 0) smooth = reported;
    else smooth += (reported - smooth) * (1 - Math.exp((last - now) / SETTLE));
    last = now;
    return smooth;
  };
}
