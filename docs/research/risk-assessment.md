# Assessment of the five main risks

Phase 1 must judge the five high-risk questions of the [roadmap](../development/roadmap.md) before Phase 2 can start
([M1](../development/milestones.md)). This page sums up the findings; the evidence is in the linked documents.

- **Date:** 2026-12-25; checked again on 2026-12-26
- **Overall:** nothing found so far threatens the project. **One important result is missing:** performance on the minimum
  tested PC, which the owner measures later.

| Question | Assessment | Confidence |
| --- | --- | --- |
| 1. Can we reliably access and manage chart libraries? | **Yes.** 5 GB libraries can be read without opening the audio. Only Chromium remembers the folder; in Firefox and Safari the player selects it again each session | High for Edge and Firefox; medium for Safari, which was not tested |
| 2. Can we synchronize audio accurately enough? | **Yes inside the browser:** within 1 ms for 99% of a whole song. The delay until the player hears and sees it is unknown, so calibration is required | High for the clocks; low for what the player perceives |
| 3. Can rendering reach the desired quality and performance? | **Yes on the typical PC. Not yet on the MacBook,** where the chosen look reaches 44 to 53 frames per second at 1920×1080 and 60 at 1280×720. The main cause was removed on 2026-12-26, and a new run there is pending. Unknown on the minimum tested PC. The [chosen look](../vision/visual-direction.md) runs at 180 frames per second on the typical PC as a [prototype](../../prototypes/SPK-017-moving-interface/README.md) | High for the computers measured; medium that the MacBook can reach 60; low for the minimum tested PC |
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
| Highway test on the minimum tested PC (RQ-018) | The owner | Yes, for the graphics library |
| The chosen look on the same PC (RQ-018). The highway test is older and has no stage, flames, or second smoothing pass, so it cannot answer this | The owner, with the [performance test](../../prototypes/SPK-017-moving-interface/README.md#on-other-computers) | Yes, for the same reason |
| What the player really hears and sees (RQ-015, RQ-017) | A playable spike and a person | No; hypotheses below |
| The guitar on the MacBook and the minimum tested PC (RQ-039) | The owner, with the guitar | No |

**Against the [M1 criteria](../development/milestones.md#m1-research-sufficient-for-decisions) on 2026-12-26:** all are met except the first, which asks that every P1 question is
answered or waits for a spike with a hypothesis. RQ-018 and RQ-039 are still in progress. Every P2 question has a finding or an owner's decision; the project license (RQ-030) is
chosen in Phase 2.

## Hypotheses for later spikes

- **RQ-015:** after calibration, a player who strums on the beat is judged within 10 ms of zero on average, on each of the
  owner's computers.
- **RQ-017:** unplugging headphones during a song either keeps the audio clock running or reports a state change, so the game
  can pause and continue from the same position.
