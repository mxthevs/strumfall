# Research backlog

Questions to answer in Phase 1 and later. Use the `research`
skill, and record each answer as a [finding](findings/README.md).

**Priority:** **P1** could invalidate the project or blocks major decisions; **P2** is needed
for Phase 2 decisions; **P3** can wait until the related work begins.

**Status:** Open, In progress, Answered (link the finding), Needs spike, or Retired.

## Suggested order

The roadmap names five high-risk questions. These items address them:

| High-risk question | Items |
| --- | --- |
| 1. Can we reliably access and manage chart libraries? | RQ-009 to RQ-012 |
| 2. Can we synchronize audio accurately enough? | RQ-014 to RQ-017 |
| 3. Can rendering reach the desired quality and performance? | RQ-018 to RQ-021 |
| 4. Can we interpret the formats correctly? | RQ-001 to RQ-008 |
| 5. Can it all coexist in one application? | RQ-024, RQ-025, RQ-036 |

Start with RQ-035, which defines what "reasonably modern" and "reasonably large" mean, and
RQ-012, which sets the target browsers. Many other answers depend on them.

## Chart formats

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-001 | How is the Clone Hero `.chart` format structured: sections, timing, BPM and time signature changes, notes, sustains, special events, and metadata? | P1 | Answered: [RES-003](findings/RES-003-chart-formats.md) |
| RQ-002 | How do MIDI-based charts encode instruments, difficulties, notes, star power, sections, and forced or special notes? | P1 | Answered: [RES-003](findings/RES-003-chart-formats.md) |
| RQ-003 | What does YARG accept, and which behaviors or extensions are specific to it? | P2 | Answered: [RES-003](findings/RES-003-chart-formats.md) |
| RQ-004 | What does a Frets on Fire song consist of, and does a `.txt` *note chart* format exist? See the note below. | P1 | Answered: [RES-002](findings/RES-002-frets-on-fire-songs.md) |
| RQ-005 | What does FoFiX add to or change from Frets on Fire? | P2 | Answered: [RES-002](findings/RES-002-frets-on-fire-songs.md) |
| RQ-006 | Where do formats and games disagree on meaning: HOPO thresholds, sustain cutoffs, star power, chords, open and tap notes, timing windows? | P1 | Answered for five-fret: [RES-007](findings/RES-007-chart-model.md) |
| RQ-007 | Can one domain model represent all target formats without losing meaning? | P1 | Answered for five-fret: [RES-007](findings/RES-007-chart-model.md) |
| RQ-008 | In which file types do Guitar Hero and Rock Band charts reach users, and which can we support legally and practically? Include packaged song containers. | P2 | Answered; scope set by the owner: [RES-003](findings/RES-003-chart-formats.md#how-guitar-hero-and-rock-band-songs-reach-players) |
| RQ-038 | Which instruments should the game support, and what happens to charts for the others? | P2 | Answered by the owner: [scope](../vision/scope.md#later) |
| RQ-040 | What must the adapters handle to cover each accepted format completely, and what do our samples lack? | P2 | Answered: [RES-013](findings/RES-013-format-coverage-and-matching.md) |
| RQ-041 | How can the library reliably recognize duplicates and several charts of one song? | P2 | Answered, on a small sample: [RES-013](findings/RES-013-format-coverage-and-matching.md) |
| RQ-044 | How do Clone Hero and YARG handle Lefty Flip, the countdown before notes, solos, and lyrics, and can our design support them? | P3 | Answered: [RES-015](findings/RES-015-player-aids-in-reference-games.md) |
| RQ-045 | Which messages does Clone Hero show after a solo, and at which percentages? | P3 | Open. Somebody has to play it; needed for the specification of FR-035 |

**Note on RQ-004.** The project brief lists a "Frets on Fire .txt format". The game's code has no
such note format: its charts are MIDI files, and `script.txt` holds only timed text and pictures.
The owner decided on 2026-12-25 to trust the source.

**Note on RQ-008.** YARG's own packages are on hold. The owner supplied no samples because the official
setlist is for use in YARG only. Review the legal side (RQ-030) before examining that format.

## Browser file access

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-009 | Which web APIs can select files and directories, and what are their limits and permission models? | P1 | Answered: [RES-004](findings/RES-004-library-access.md) |
| RQ-010 | How does recursive traversal behave with large, deeply nested libraries? | P1 | Answered: [RES-004](findings/RES-004-library-access.md) |
| RQ-011 | Can access to a library persist across sessions, and what happens when files move or permission lapses? | P1 | Answered: [RES-004](findings/RES-004-library-access.md) |
| RQ-012 | Which engines are the most common by PC market share, which of their browsers and versions should we target, and what fallbacks suit those that lack a needed API? See the note below. | P1 | Answered: [RES-001](findings/RES-001-target-browsers.md) |

**Note on RQ-012.** On 2026-12-25 the owner decided that targets follow the most common engines by
PC market share, and approved the browsers and versions the finding recommends.

## Audio and input

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-013 | Which audio formats appear in target libraries, which can browsers decode, and what does decoding cost in time and memory? | P2 | Answered: [RES-008](findings/RES-008-whole-game-load.md); Safari: [RES-014](findings/RES-014-code-checks-and-safari-audio.md) |
| RQ-014 | How should playback be scheduled, and how does the audio clock relate to the animation clock? | P1 | Answered: [RES-005](findings/RES-005-audio-and-input-timing.md) |
| RQ-015 | How accurately can we synchronize and measure audio against visuals, including drift over long sessions? | P1 | Answered for one player: within 13 ms on average with sound and pictures, but a single calibration is not repeatable enough: [RES-005](findings/RES-005-audio-and-input-timing.md). Clocks: [RES-008](findings/RES-008-whole-game-load.md) |
| RQ-016 | What input latency and timestamp precision do keyboard and gamepad APIs provide? | P1 | Answered: [RES-005](findings/RES-005-audio-and-input-timing.md) |
| RQ-017 | How reliable is reported output latency, how should calibration work, and how do we recover from interruptions such as tab switches and device changes? | P1 | Answered: the reported delay is only an estimate, calibration needs several short songs, and a jump of the clock by 12 ms or more shows a changed device. One [hypothesis](risk-assessment.md#what-became-of-the-hypotheses) is left for the minimum tested PC: [RES-005](findings/RES-005-audio-and-input-timing.md) |
| RQ-039 | How can XInput guitars, which Chromium on Windows does not expose, be used there, and do Linux and macOS have the same gap? | P1 | Answered for Windows and macOS: WebHID works in Edge, WebUSB works in Chrome on macOS, and Safari has no way to read it. That Linux has no gap stays a hypothesis, which the owner accepted on 2026-12-26 ([ADR-0012](../decisions/0012-input.md)): [RES-005](findings/RES-005-audio-and-input-timing.md#guitars-in-chromium) |

## Rendering

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-018 | Can a note highway with post-processing and particles hold 60 FPS on reference hardware? | P1 | Answered: yes, for up to a minute on all three computers. For whole songs, it holds at 1080p on the typical PC and the minimum tested PC, and the MacBook needs a lower resolution: [RES-006](findings/RES-006-rendering-options.md) |
| RQ-019 | How do Three.js, Babylon.js, PixiJS, raw WebGL, and WebGPU-based options compare on shaders, post-processing, particles, performance, maturity, extensibility, and complexity? | P1 | Answered: [RES-006](findings/RES-006-rendering-options.md) |
| RQ-020 | How available is WebGPU on our target browsers and platforms, and what are its practical limits? | P2 | Answered: [RES-006](findings/RES-006-rendering-options.md) |
| RQ-021 | What causes noticeable garbage collection pauses in this kind of application, and how can we avoid them? | P2 | Answered: [RES-008](findings/RES-008-whole-game-load.md) |
| RQ-022 | What visual reference should define "sophisticated", so that rendering options can be judged against it? | P2 | Answered by the owner: [visual direction](../vision/visual-direction.md) |
| RQ-043 | Which HUD and menu layouts work best, judged with prototypes? | P2 | Answered by the owner on 2026-12-26: [visual direction](../vision/visual-direction.md), from [SPK-016](../../prototypes/SPK-016-interface-mockups/README.md) and [SPK-017](../../prototypes/SPK-017-moving-interface/README.md) |

## Application architecture

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-023 | Which local storage options suit the index and settings, given quotas, eviction, and durability? | P2 | Answered: [RES-009](findings/RES-009-storage-and-workers.md) |
| RQ-024 | Which work can run in workers, and at what cost for data transfer? | P2 | Answered: [RES-009](findings/RES-009-storage-and-workers.md) |
| RQ-025 | How can application UI and real-time rendering share a page without hurting frame times? | P2 | Answered for the typical PC: [RES-010](findings/RES-010-application-stack.md) |
| RQ-026 | Which language, UI framework (if any), and build tooling fit the requirements? Include TypeScript. | P2 | Answered; the choice belongs to Phase 2: [RES-010](findings/RES-010-application-stack.md) |
| RQ-027 | Which test tools support our strategy, including real-browser tests? | P2 | Answered: [RES-010](findings/RES-010-application-stack.md), [RES-014](findings/RES-014-code-checks-and-safari-audio.md) |
| RQ-034 | How should the application be served, and do any needed APIs require specific security headers? | P3 | Answered: [RES-012](findings/RES-012-serving-and-security-headers.md) |
| RQ-042 | Does it make sense to let players install the game as an app? | P3 | Answered: [RES-012](findings/RES-012-serving-and-security-headers.md#installing-the-game-as-an-app) |

## Existing projects and licensing

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-028 | What licenses cover YARG, FoFiX, Frets on Fire, and relevant Clone Hero ecosystem projects, including bundled assets, and what obligations would reuse in a browser application create? Initial notes: [policy](../licensing/policy.md#reference-projects). | P2 | Answered: [RES-011](findings/RES-011-reference-projects-and-licensing.md) |
| RQ-029 | How are those projects organized, and which parts are useful as compatibility references or reusable components? | P2 | Answered: [RES-011](findings/RES-011-reference-projects-and-licensing.md) |
| RQ-030 | Which project license should we choose, and are there trademark, naming, or other legal obstacles? | P2 | Answered: GPL-3.0 or later ([ADR-0016](../decisions/0016-project-license.md)). Search again for similar names before publishing: [RES-011](findings/RES-011-reference-projects-and-licensing.md#the-name) |

## Performance and testing

| ID | Question | Priority | Status |
| --- | --- | --- | --- |
| RQ-031 | How can we measure frame time and profile reliably, including in automation? | P2 | Answered: [RES-010](findings/RES-010-application-stack.md) |
| RQ-032 | How can we catch graphics regressions without fragile tests? | P3 | Answered: [RES-010](findings/RES-010-application-stack.md) |
| RQ-033 | How can we catch performance regressions when CI hardware varies? | P3 | Answered; count work, not time: [RES-010](findings/RES-010-application-stack.md) |
| RQ-035 | What reference hardware, displays, and library sizes should targets be based on? Needs owner input. | P1 | Answered: [reference environment](../testing/performance-budgets.md#reference-environment) |
| RQ-036 | Do file access, audio, rendering, and input work together under realistic load? Needs a spike or Phase 4 evidence. | P1 | Answered: yes for drawing and playback on the typical PC ([RES-008](findings/RES-008-whole-game-load.md)) and the minimum tested PC ([SPK-018](../../prototypes/SPK-018-minimum-pc/README.md)). The song clock missed its limit in one of four songs there, and memory was not measured |
| RQ-037 | How can agents and automated tests drive real browsers on the owner's PC from WSL2, and is a Chromium-based browser needed there? See [available browsers](../testing/strategy.md#available-browsers). | P1 | Answered: [SPK-001](../../prototypes/SPK-001-windows-browser-access/README.md) |
