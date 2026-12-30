/** In ticks. The end is excluded. */
export type Span = { start: number; end: number };

/** Prepares the question whether a tick is inside any span, so that asking it for every note stays quick (SPEC-006, N-2). */
export function createSpanLookup(spans: readonly Span[]): (tick: number) => boolean {
  const joined: Span[] = [];
  for (const { start, end } of [...spans].sort((a, b) => a.start - b.start)) {
    const last = joined.at(-1);
    if (last && start <= last.end) last.end = Math.max(last.end, end);
    else joined.push({ start, end });
  }
  return (tick) => {
    let low = 0;
    let high = joined.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if ((joined[middle]?.end ?? 0) <= tick) low = middle + 1;
      else high = middle;
    }
    const span = joined[low];
    return span !== undefined && span.start <= tick;
  };
}
