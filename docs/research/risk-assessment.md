# Assessment of the five main risks

Phase 1 must judge the five high-risk questions of the [roadmap](../development/roadmap.md) ([M1](../development/milestones.md)). This page sums up the findings; the evidence is in the linked documents.

- **Date:** 2026-12-25; checked again on 2026-12-26
- **Overall:** nothing found so far threatens the project. **One important result is missing:** performance on the minimum
  tested PC, which the owner measures later.

| Question | Assessment | Confidence |
| --- | --- | --- |
| 1. Can we reliably access and manage chart libraries? | **Yes.** 5 GB libraries can be read without opening the audio. Only Chromium remembers the folder; in Firefox and Safari the player selects it again each session | High for Edge and Firefox; medium for Safari, which was not tested |
| 2. Can we synchronize audio accurately enough? | **Yes inside the browser:** within 1 ms for 99% of a whole song. The delay until the player hears and sees it is unknown, so calibration is required | High for the clocks; low for what the player perceives |
| 3. Can rendering reach the desired quality and performance? | **Yes on the typical PC, and on the MacBook up to 1920×1080.** There, Chrome holds 60 frames per second and Safari 59 to 60 with rare single gaps, but 2560×1440 reaches only 41 to 47. Unknown on the minimum tested PC. The [chosen look](../vision/visual-direction.md) runs at 180 frames per second on the typical PC as a [prototype](../../prototypes/SPK-017-moving-interface/README.md) | High for the computers measured; low for the minimum tested PC |
| 4. Can we interpret the formats correctly? | **Yes for five-fret charts.** Our reader agreed with YARG on every note compared. Clone Hero's behavior comes from documentation only. Some documented features are not read yet ([RES-013](findings/RES-013-format-coverage-and-matching.md)) | High for YARG; medium for Clone Hero |
| 5. Can it all coexist in one application? | **Yes on the typical PC,** at 180 frames per second in Edge and Firefox | High there; low for weaker computers |

Evidence: 1 in [RES-004](findings/RES-004-library-access.md) and [RES-009](findings/RES-009-storage-and-workers.md); 2 in
[RES-005](findings/RES-005-audio-and-input-timing.md) and [RES-008](findings/RES-008-whole-game-load.md); 3 in
[RES-006](findings/RES-006-rendering-options.md); 4 in [RES-003](findings/RES-003-chart-formats.md) and
[RES-007](findings/RES-007-chart-model.md); 5 in [RES-008](findings/RES-008-whole-game-load.md) and
[RES-010](findings/RES-010-application-stack.md).

## What is left before Phase 1 can close

| Item | Needs | Blocks Phase 2? |
| --- | --- | --- |
| Highway test on the minimum tested PC (RQ-018) | The owner | Only the final choice of the graphics library |
| The chosen look on the same PC (RQ-018). The highway test is older and has no stage, flames, or second smoothing pass, so it cannot answer this | The owner, with the [performance test](../../prototypes/SPK-017-moving-interface/README.md#on-other-computers) | The same |
| What the player really hears and sees (RQ-015, RQ-017) | A playable spike and a person | No; hypotheses below |
| The guitar on Linux (RQ-039) | A person who tries it on a computer running Linux | No |

**Against the [M1 criteria](../development/milestones.md#m1-research-sufficient-for-decisions) on 2026-12-26:** all are met except the first, which asks that every P1 question is
answered or waits for a spike with a hypothesis. RQ-018 and RQ-039 are still in progress. Every P2 question has a finding or an owner's decision; the project license (RQ-030) is
chosen in Phase 2.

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

The two tests cover graphics only. Audio decoding and the whole game together were measured on the typical PC only
([RES-008](findings/RES-008-whole-game-load.md)), so Phase 3 needs a spike for them on the minimum tested PC.

## Hypotheses for later spikes

- **RQ-015:** after calibration, a player who strums on the beat is judged within 10 ms of zero on average, on each of the
  owner's computers.
- **RQ-017:** unplugging headphones during a song either keeps the audio clock running or reports a state change, so the game
  can pause and continue from the same position.
