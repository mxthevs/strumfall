import type { Environment } from "./report";

const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? null;

// The smallest step that the timer shows. Browsers make it coarser on pages without isolation
function measureTimerStep(): number | null {
  const steps: number[] = [];
  const begin = performance.now();
  let last = begin;
  while (steps.length < 20 && last - begin < 50) {
    const now = performance.now();
    if (now > last) steps.push(now - last);
    last = now;
  }
  return steps.length ? Math.min(...steps) : null;
}

// Resolves to null if the page draws nothing for a second, as in a hidden window
function measureRefreshRate(): Promise<number | null> {
  return new Promise((done) => {
    const gaps: number[] = [];
    let last: number | null = null;
    const giveUp = setTimeout(() => done(null), 1000);
    const frame = (now: number) => {
      if (last !== null) gaps.push(now - last);
      last = now;
      if (gaps.length < 30) {
        requestAnimationFrame(frame);
        return;
      }
      clearTimeout(giveUp);
      const gap = median(gaps);
      done(gap ? 1000 / gap : null);
    };
    requestAnimationFrame(frame);
  });
}

// Measures once. The window is read again for each report, because it can change
export async function measureEnvironment(): Promise<() => Environment> {
  const timerStepMs = measureTimerStep();
  const refreshHz = await measureRefreshRate();
  return () => {
    return {
      build: __BUILD__,
      browser: navigator.userAgent,
      refreshHz,
      timerStepMs,
      isolated: crossOriginIsolated,
      window: { width: innerWidth, height: innerHeight, pixelRatio: devicePixelRatio },
    };
  };
}
