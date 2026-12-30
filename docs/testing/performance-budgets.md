# Performance budgets

**Status: preliminary.** Library import, audio clocks, a first highway, and a combined run have been measured, in
[RES-004](../research/findings/RES-004-library-access.md), [RES-005](../research/findings/RES-005-audio-and-input-timing.md),
[RES-006](../research/findings/RES-006-rendering-options.md), and [RES-008](../research/findings/RES-008-whole-game-load.md). The targets set so far are 60 FPS, from
the project brief, and the song clock. Thresholds marked TBD will be set with evidence, not guessed.

## Metrics

| Metric | Why it matters | Threshold | Settled by |
| --- | --- | --- | --- |
| Frame rate during gameplay | Owner's target | 60 FPS sustained | Confirmed (NFR-201) |
| Frame time distribution (median, 95th and 99th percentile, maximum) | Averages hide stutter | 99% below 25 ms, and no gap above 50 ms in the first two seconds. Limits for the median, the 95th percentile, and the maximum TBD | Approved by the owner on 2026-12-28 for the feasibility application, and on 2026-12-29 for the game ([SPEC-004](../specifications/features/SPEC-004-rendering-subsystem.md#non-functional-requirements)) ([SPEC-001](../specifications/features/SPEC-001-feasibility-application.md#limits-for-n-5)); RQ-018, RQ-031 |
| Missed frames per minute | What the player notices | At most 6 longer than 25 ms | As above; RQ-031 |
| Song clock against the audio clock | Core premise | 99% of readings within 2 ms over a song of five minutes | Approved by the owner on 2026-12-26 ([SPEC-001](../specifications/features/SPEC-001-feasibility-application.md#non-functional-requirements)) |
| Audio-visual synchronization error, as the player perceives it | Core premise | TBD | RQ-015 |
| Drift over a long session | Core premise | TBD, as is the session length | RQ-015 |
| Input-to-judgment latency | Responsiveness and fairness | TBD | RQ-016 |
| Garbage collection pauses during gameplay | Visible stutter | None noticeable; numeric limit TBD. Longest measured in Edge on the typical PC: 4 ms ([RES-008](../research/findings/RES-008-whole-game-load.md)) | RQ-021 |
| Memory during gameplay | Stability | TBD | RQ-013, RQ-018 |
| Memory growth over a long session | Leaks | TBD. First measurements in [SPEC-001](../specifications/features/SPEC-001-feasibility-application.md#memory-in-a-long-session-n-6) | RQ-031 |
| Library scan time and index size | Usability at scale | TBD; first measurements in [RES-004](../research/findings/RES-004-library-access.md), and of the game itself in [SPEC-007](../specifications/features/SPEC-007-local-library.md#results) | A slower disk |
| Time from song selection to play | Usability | TBD | RQ-013 |
| Longest main-thread block while importing | Responsive interface | TBD | RQ-024 |

## Reference environment

The owner supplied the hardware and the library size, and set the minimum tested PC, on 2026-12-25
(RQ-035).

| Item | Value | Basis |
| --- | --- | --- |
| Typical PC | The owner's: Ryzen 5 5600X, 32 GB RAM, GeForce RTX 5060, 1920x1080 at about 180 Hz, Windows 11 | The only hardware available to measure on |
| Minimum tested PC | A less powerful laptop with integrated graphics, running Linux | The weakest graphics available. Tests there use hosted pages |
| Also available | MacBook Air M1 | The only way to test Safari |
| Frame rate | At least 60 FPS on the minimum tested PC. On faster displays, follow the refresh rate and never drop below 60 FPS | NFR-201 |
| Library size | 5 GB. 5,000 songs is used as a stress case | NFR-206; [RES-004](../research/findings/RES-004-library-access.md) |

At 180 Hz a frame lasts about 5.6 ms instead of 16.7 ms, so following the display is a much
stricter goal than 60 FPS.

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
on reference hardware. Measure in a visible Windows browser, which agents can control from WSL2
([SPK-001](../../prototypes/SPK-001-windows-browser-access/README.md)). Record page visibility and
reject runs where the page was hidden, because browsers then suspend animation frames. The window must also be in
front: behind another window, it draws at about half the rate of a 180 Hz display
([SPK-006](../../prototypes/SPK-006-note-highway/README.md#window-state)).

## Changing a budget

Setting a threshold needs evidence. Relaxing an agreed one needs owner approval, with
measurements and the effect on the player.
