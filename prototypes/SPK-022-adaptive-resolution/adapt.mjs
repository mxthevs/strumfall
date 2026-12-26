// Chooses a drawing resolution from a short measurement at full speed. The arithmetic does not need a browser.
export const steps = [540, 720, 900, 1080, 1260, 1440].map((height) => [Math.round((height * 16) / 9), height]);
export const pixels = ([width, height]) => width * height;
export const available = (longest) => steps.filter(([width]) => width <= longest + 1).length ? steps.filter(([width]) => width <= longest + 1) : [steps[0]];

// The time of a frame grows with its pixels: a fixed part and a part per pixel, found from two sizes
export function predict([sizeA, msA], [sizeB, msB]) {
  const perPixel = Math.max(0, (msB - msA) / (pixels(sizeB) - pixels(sizeA)));
  const fixed = Math.max(0, msA - perPixel * pixels(sizeA));
  return (size) => fixed + perPixel * pixels(size);
}
export const largestWithin = (choices, time, allowedMs) => [...choices].reverse().find((size) => time(size) <= allowedMs) ?? choices[0];

// measure(size, ms) returns the milliseconds per frame at full speed
export async function choose({ choices, measure, frameMs = 1000 / 60, reserve = 0.75, now = () => performance.now() }) {
  const begin = now();
  const allowedMs = frameMs * reserve;
  const tried = [];
  const at = async (size, ms) => { const time = await measure(size, ms); tried.push({ height: size[1], ms: Number(time.toFixed(2)) }); return time; };
  const small = choices[0];
  const middle = choices[Math.min(choices.length - 1, Math.ceil(choices.length / 2))];
  let size = small;
  if (middle !== small) {
    size = largestWithin(choices, predict([small, await at(small, 300)], [middle, await at(middle, 300)]), allowedMs);
    // Checks the chosen size, and goes down while it is too slow and there is time
    while (size !== small && now() - begin < 1500 && (await at(size, 350)) > allowedMs) size = choices[choices.indexOf(size) - 1];
  }
  return { size, tried, allowedMs: Number(allowedMs.toFixed(2)), tookMs: Math.round(now() - begin) };
}
