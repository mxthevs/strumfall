// Compares the diagnostic report of one song with the approved limits (SPEC-001, N-3 to N-5)
export type Verdict = { what: string; holds: boolean };

/** In the slowed ones, frames were missed on purpose, so the limits for frames and for the song clock cannot hold. */
export type Kind = "steady" | "slowed" | "slowed at a fixed step";

export function judgeReport(report: string, hits: number, kind: Kind): Verdict[] {
  const number = (pattern: RegExp) => Number(report.match(pattern)?.[1] ?? Number.NaN); // Then no limit holds
  const verdicts = [
    { what: "all notes hit", holds: report.includes(`To the end: Hits: ${hits}, Misses: 0`) },
    { what: "no pause", holds: report.includes("  Pauses: 0\n") },
    { what: "no late piece and no missing sample (N-4)", holds: report.includes("Late pieces: 0, missing samples: 0") },
  ];
  const changes = number(/Changes of resolution: (\d+)/);
  if (kind === "slowed") return [...verdicts, { what: "the resolution went down (AC-25)", holds: changes > 0 }];
  if (kind !== "steady") return [...verdicts, { what: "the fixed step stayed (AC-25)", holds: changes === 0 }];
  const judged = "Last song, since its last change of resolution: [\\d.]+ s, ";
  return [
    ...verdicts,
    { what: "99% of clock errors within 2 ms (N-3)", holds: number(/Error: .*99% below ([\d.]+)/) <= 2 },
    { what: "60 frames per second", holds: number(new RegExp(`${judged}([\\d.]+) frames`)) >= 59.5 },
    { what: "99% of frames below 25 ms", holds: number(new RegExp(`${judged}.*99% below ([\\d.]+)`)) < 25 },
    { what: "at most 6 late frames in a minute", holds: number(/Longer than 25 ms: \d+, ([\d.]+)/) <= 6 },
    { what: "no gap above 50 ms at the start", holds: number(/after a start: ([\d.]+)/) <= 50 },
  ];
}
