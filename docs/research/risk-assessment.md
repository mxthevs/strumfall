# Assessment of the five main risks

Phase 1 must judge the five high-risk questions of the [roadmap](../development/roadmap.md) ([M1](../development/milestones.md)). This page sums up the findings, including later results from the spikes of Phase 3; the evidence is in the linked documents.

- **Date:** 2026-12-25; updated on 2026-12-28
- **Overall:** nothing found so far threatens the project. The minimum tested PC holds 60 frames per second in Chrome, in runs of up to a
  minute. **Still missing there:** Three.js in Firefox, and the whole game for a whole song. The MacBook already shows that weaker computers need a lower drawing resolution or fewer effects.

| Question | Assessment | Confidence |
| --- | --- | --- |
| 1. Can we reliably access and manage chart libraries? | **Yes.** 5 GB libraries can be read without opening the audio, and added, changed, removed, and moved songs are recognized. Only Chromium remembers the folder; in Firefox and Safari the player selects it again each session | High for Edge and Firefox; medium for Safari, which was restarted only once with 5,000 songs |
| 2. Can we synchronize audio accurately enough? | **Yes inside the browser:** 99% of clock readings are within 1.3 ms over a whole song, on the typical PC and the MacBook. **With sound and pictures together,** one player was judged within 13 ms of zero on average. A single calibration is not repeatable enough: three in a row differed by 20 to 44 ms | High for the clocks; low for what players perceive, with one player tested |
| 3. Can rendering reach the desired quality and performance? | **Yes on the typical PC,** where the [chosen look](../vision/visual-direction.md) runs at 180 frames per second. **On the MacBook, not reliably at 1920×1080:** short tests reach 59 to 60, but some songs of three minutes fell to 46 to 56. Multisampling alone takes more than half of each frame there. **On the minimum tested PC, yes in Chrome** for up to a minute, in a third of the time available for a frame. Firefox did not run the chosen look | High for the typical PC; medium for the MacBook and for Chrome on the minimum tested PC; low for Firefox there |
| 4. Can we interpret the formats correctly? | **Yes for five-fret charts.** Our reader agreed with YARG on every note compared in the samples. Every documented feature is read and fits the model; nine rare cases differ from YARG. Clone Hero's behavior comes from documentation only | High for YARG; medium for Clone Hero |
| 5. Can it all coexist in one application? | **Yes on the typical PC,** at 180 frames per second in Edge and Firefox. **On the MacBook,** sound and clock hold for songs of five minutes, but the frame rate falls to 42 to 49 at 1920×1080. A lower resolution was not tried there with the whole game | High for the typical PC; medium for sound and clock on the MacBook; low for the frame rate on weaker computers |

Evidence:

| Question | Findings | Spikes of Phase 3 |
| --- | --- | --- |
| 1 | [RES-004](findings/RES-004-library-access.md), [RES-009](findings/RES-009-storage-and-workers.md) | [SPK-024](../../prototypes/SPK-024-library-life-cycle/README.md) |
| 2 | [RES-005](findings/RES-005-audio-and-input-timing.md), [RES-008](findings/RES-008-whole-game-load.md) | [SPK-018](../../prototypes/SPK-018-minimum-pc/README.md), [SPK-020](../../prototypes/SPK-020-playable-timing/README.md) |
| 3 | [RES-006](findings/RES-006-rendering-options.md), [SPK-017](../../prototypes/SPK-017-moving-interface/README.md) | [SPK-022](../../prototypes/SPK-022-adaptive-resolution/README.md) |
| 4 | [RES-003](findings/RES-003-chart-formats.md), [RES-007](findings/RES-007-chart-model.md), [RES-013](findings/RES-013-format-coverage-and-matching.md) | [SPK-023](../../prototypes/SPK-023-format-coverage/README.md) |
| 5 | [RES-008](findings/RES-008-whole-game-load.md), [RES-010](findings/RES-010-application-stack.md) | [SPK-018](../../prototypes/SPK-018-minimum-pc/README.md) |

## What is left before Phase 1 can close

| Item | Needs | Blocks Phase 2? |
| --- | --- | --- |
| Highway test on the minimum tested PC (RQ-018). Done in Chrome on 2026-12-28. In Firefox, the Three.js cases are missing because of [a fault of the page](../../prototypes/SPK-006-note-highway/README.md#minimum-tested-pc) | The owner, in Firefox | Only the final choice of the graphics library |
| The chosen look on the same PC (RQ-018). Done in Chrome, missing in Firefox. The highway test is older and has no stage, flames, or second smoothing pass, so it cannot answer this | The owner, with the [performance test](../../prototypes/SPK-017-moving-interface/README.md#on-other-computers) | The same |
| Noticing a changed sound device (RQ-017). No event reports it, but a jump of the clock by 12 ms or more does, on the typical PC and in Chrome on the MacBook ([SPEC-001](../specifications/features/SPEC-001-feasibility-application.md), AC-11) | The minimum tested PC, where a false alarm would pause a song without need | No |
| The guitar on Linux (RQ-039) | A person who tries it on a computer running Linux | No |

**Against the [M1 criteria](../development/milestones.md#m1-research-sufficient-for-decisions) on 2026-12-27:** all are met except the first, which asks that every P1 question is
answered or waits for a spike with a hypothesis. RQ-017, RQ-018, and RQ-039 are still in progress. Every P2 question has a finding or an owner's decision.

### What Phase 2 can decide without them

Phase 2 started on 2026-12-26 with these tests open, by the owner's
[exception](../development/milestones.md#m1-research-sufficient-for-decisions).

| Phase 2 decision | Waits for the minimum tested PC? |
| --- | --- |
| Language, build tools, UI framework, and file name casing | No |
| Boundaries between components, and the domain model | No |
| Chart compatibility | No |
| Audio playback and synchronization | No |
| Local persistence | No |
| Testing tools | No |
| Project license | No |
| Rendering: graphics library and effects | The ADR can be written; it stays Proposed until the results are in |
| Performance thresholds marked TBD that depend on frame time | Yes |

**Assumption:** a poor result would lead to a lower drawing resolution or fewer effects before another library. On the MacBook, the three library versions differed by at
most 1.5 ms per frame, while multisampling and the drawing size changed the time by 6 ms and more.

The two tests cover graphics only. Audio decoding and the whole game together are measured on the minimum tested PC by
[SPK-018](../../prototypes/SPK-018-minimum-pc/README.md), which belongs to Phase 3.

## What became of the hypotheses

Phase 1 left two hypotheses for a playable spike. [SPK-020](../../prototypes/SPK-020-playable-timing/README.md) tested both with one player, in Edge and Firefox on
the Windows PC and in Chrome and Safari on the MacBook. Both are refuted as written:

| Question | Hypothesis | Result |
| --- | --- | --- |
| RQ-015 | After calibration, a player who strums on the beat is judged within 10 ms of zero on average, on each of the owner's computers | Held in three of four setups with sound and pictures together. In Safari, the average was 11 to 13 ms |
| RQ-017 | Unplugging headphones during a song either keeps the audio clock running or reports a state change, so the game can pause and continue from the same position | The clock lost 49 to 70 ms and no event told the page. The jump itself shows the change, and pausing and continuing from the same position works |

**Still open:** other players, wireless headphones, televisions, and the minimum tested PC ([ADR-0011](../decisions/0011-song-clock.md)).
