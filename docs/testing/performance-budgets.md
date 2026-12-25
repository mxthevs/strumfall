# Performance budgets

**Status: preliminary.** Nothing has been measured. The only target set so far is 60 FPS, from
the project brief. Thresholds marked TBD will be set with evidence, not guessed.

## Metrics

| Metric | Why it matters | Threshold | Settled by |
| --- | --- | --- | --- |
| Frame rate during gameplay | Owner's target | 60 FPS sustained | Confirmed (NFR-201) |
| Frame time distribution (median, 95th and 99th percentile, maximum) | Averages hide stutter | About 16.7 ms per frame follows from 60 FPS; percentile limits TBD | RQ-018, RQ-031 |
| Missed frames per minute | What the player notices | TBD | RQ-031 |
| Audio-visual synchronization error | Core premise | TBD | RQ-015 |
| Drift over a long session | Core premise | TBD, as is the session length | RQ-015 |
| Input-to-judgment latency | Responsiveness and fairness | TBD | RQ-016 |
| Garbage collection pauses during gameplay | Visible stutter | None noticeable; numeric limit TBD | RQ-021 |
| Memory during gameplay | Stability | TBD | RQ-013, RQ-018 |
| Memory growth over a long session | Leaks | TBD | RQ-031 |
| Library scan time and index size | Usability at scale | TBD | RQ-010, RQ-035 |
| Time from song selection to play | Usability | TBD | RQ-013 |
| Longest main-thread block while importing | Responsive interface | TBD | RQ-024 |

## Reference environment

TBD with the owner under RQ-035: a minimum and a typical PC, operating systems, browsers, and
display refresh rates. Behavior on displays above 60 Hz also needs a decision.

## Measurement procedure

1. State the metric, threshold, and workload before measuring.
2. Use a synthetic workload that can be reproduced, including a worst case for note density
   and effects.
3. Record hardware, operating system, browser and version, display refresh rate, resolution,
   build, and any profiling tools attached.
4. Discard warm-up. Repeat runs, and report the count and the distribution.
5. Compare against a baseline from the same environment.
6. Store the results with the spike, spec, or finding they support.

Results from headless browsers, virtual machines, or CI do not establish gameplay performance
on reference hardware. The current development environment is WSL2, so it has the same
limitation.

## Changing a budget

Setting a threshold needs evidence. Relaxing an agreed one needs owner approval, with
measurements and the effect on the player.
