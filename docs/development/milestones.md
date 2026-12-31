# Milestones

This is the canonical record of project status. Only the owner can mark a milestone complete
(gate G8). An exit criterion counts as met only when its evidence is linked.

| Milestone | Phase | Status | Approved |
| --- | --- | --- | --- |
| M0 Foundation approved | 0 | **Complete** | 2026-12-25, by the owner, with changes |
| M1 Research sufficient for decisions | 1 | **Complete** | 2026-12-28, by the owner |
| M2 Candidate architecture agreed | 2 | **Complete** | 2026-12-28, by the owner |
| M3 Key risks tested | 3 | **Complete** | 2026-12-28, by the owner, with two conditions |
| M4 Feasibility proven | 4 | **Complete** | 2026-12-29, by the owner |
| M5 Production foundation ready | 5 | **Approved to start** on 2026-12-29, by the owner's [go decision](#m4-feasibility-proven) | |
| M6 Feature complete | 6 | Not started | |
| M7 Release quality | 7 | Not started | |

## M0: Foundation approved

**Objective:** people and agents can begin research with a shared understanding.

- Documentation is coherent, and the documentation check passes.
- Agent instructions, rules, and skills are usable.
- The development workflow is defined.
- The owner has approved the foundation.

**Approval record (2026-12-25).** Approved with these changes, all applied: use Claude Code's
bundled code review instead of a project skill;
target the most common engines by PC market share; choose a file name casing with the stack;
ask the owner for example files instead of guessing.

**Working title (2026-12-25).** The owner chose Strumfall
([RES-011](../research/findings/RES-011-reference-projects-and-licensing.md#the-name)).

This approval covers the foundation. Items marked Proposed, such as the inferred requirements
and the quality attribute ranking, stay Proposed until the owner confirms them.

## M1: Research sufficient for decisions

**Objective:** the main risks are understood well enough to choose candidates.

- Every P1 question is Answered, or marked Needs spike with a stated hypothesis.
- Every P2 question that a Phase 2 decision depends on has a finding.
- Each of the five high-risk questions has a written assessment with its confidence.
- Target browsers and reference hardware are agreed with the owner.

**Owner decisions (2026-12-25).** The owner answered every proposed requirement, set the accepted file types, gave the visual direction, and
added the mockup step. The results are in [requirements](../vision/requirements.md) and the
[visual direction](../vision/visual-direction.md).

**Early start of Phase 2 (2026-12-26).** The owner approved merging the research into `main` and starting Phase 2 while M1 was still open. M1 was **not**
complete at that time: the tests on the minimum tested PC were missing (RQ-018), and
[some decisions waited for them](../research/risk-assessment.md#what-phase-2-can-decide-without-them).

**Approval record (2026-12-28).** The owner approved completing Phase 1 and merging it into `main`. Every criterion is met. This does not decide
[ADR-0017](../decisions/0017-rendering.md).

| Criterion | State |
| --- | --- |
| P1 questions answered, or waiting for a spike with a hypothesis | Met: [backlog](../research/research-backlog.md). The guitar on Linux stays an untested hypothesis, which the owner accepted on 2026-12-26 |
| P2 questions have findings | Met: [findings](../research/findings/README.md) |
| Five high-risk questions assessed | Met: [risk assessment](../research/risk-assessment.md) |
| Browsers and hardware agreed | Met on 2026-12-25: [RES-001](../research/findings/RES-001-target-browsers.md), [reference environment](../testing/performance-budgets.md#reference-environment) |

## M2: Candidate architecture agreed

**Objective:** one coherent candidate design, with its unproven parts identified.

- ADRs cover the stack, boundaries, rendering, audio, chart compatibility, persistence, and
  testing.
- Every unverified assumption in an ADR maps to a planned spike.
- The file name casing convention is defined together with the stack and written into the
  project rules.
- Licensing implications are reviewed and the project license is proposed.
- The owner has compared the HUD and menu mockups and picked those to prototype. Done early, on 2026-12-25.
- The owner has reviewed every ADR and approved the spike plan.

**Approval record (2026-12-28).** The owner approved completing Phase 2, with the known gaps below and with ADR-0010 still Proposed. Every criterion is met. The owner has reviewed all 17 ADRs and approved the [spike plan](../../prototypes/README.md#planned-for-phase-3).

| Criterion | State |
| --- | --- |
| ADRs cover every listed topic | Met: [decision index](../decisions/README.md). At that time, 16 were Accepted, and ADR-0010 stayed Proposed until SPK-018, as the [roadmap](roadmap.md#how-evidence-flows-between-phases-2-and-3) allows. It was accepted later that day |
| Unverified assumptions map to spikes | Met: each one continues in a spike or in SPEC-001, or is a gap that the owner accepted. See [below](#what-the-adrs-still-leave-unproven) |
| File name casing | Met: [ADR-0004](../decisions/0004-kebab-case-file-names.md) |
| License | Met: [ADR-0016](../decisions/0016-project-license.md) |
| Mockups compared | Met on 2026-12-25 |
| ADRs reviewed, spike plan approved | Met on 2026-12-26 |

The owner's two further conditions are met: the results from the minimum tested PC are in, and [ADR-0017](../decisions/0017-rendering.md) was accepted on 2026-12-28.

### What the ADRs still leave unproven

Accepted by the owner on 2026-12-28. These have a place to continue:

| Unproven | ADRs | Continues in |
| --- | --- | --- |
| The whole game for whole songs on the minimum tested PC: audio in pieces, scripts, and drawing | 0001, 0010, 0017 | SPK-018 and SPK-022 |
| Lowering the resolution during a song, and the whole game on the MacBook below 1920×1080 | 0017 | [SPEC-001](../specifications/features/SPEC-001-feasibility-application.md), increments 10 and 11 |
| Slow frames in Safari, and gaps at a change of resolution | 0017 | SPEC-001, increment 11 |
| The limit of 12 ms for a changed sound device on slower computers | 0011 | SPEC-001, AC-11 and AC-26 |
| Whether calibration is repeatable, and why its picture value is negative | 0011 | SPEC-001, its open questions |

These have none. They are **known gaps**: the game claims nothing about them until somebody has tried them, and they are looked at again before the release (Phase 7).

| Known gap | ADR |
| --- | --- |
| The guitar on Linux (accepted by the owner on 2026-12-26) and other guitar models | 0012 |
| Clone Hero's real behavior, known from documentation only | 0007 |
| Other players, wireless headphones, and televisions | 0011 |
| Menus on larger screens | 0003 |
| Slow disks | 0013 |
| How long Safari keeps the library, and whether a new version waits there while a page is open | 0014, 0015 |
| The look without multisampling, to be judged by the owner when the quality levels are specified | 0017 |

**Early start of Phase 3 (2026-12-26).** The owner approved merging Phase 2 into `main` and starting the
[spikes that do not need the minimum tested PC](../../prototypes/README.md#what-can-start-without-the-minimum-tested-pc) while M1 and M2 were still open. Both were
completed on 2026-12-28.

## M3: Key risks tested

**Objective:** the riskiest assumptions are replaced by evidence.

- Every planned spike has a complete report, including negative results.
- Each affected ADR is accepted, revised, or replaced in light of the results.
- The owner has chosen a HUD and menu direction from moving prototypes, and the choice is recorded. Done early, on 2026-12-26:
  [visual direction](../vision/visual-direction.md).
- No known risk without a mitigation would prevent the Phase 4 application.

**Approval record (2026-12-28).** The owner approved completing Phase 3, with these conditions for later tests:

- **Memory is not measured on the minimum tested PC.** The typical PC or the MacBook is used instead.
- **The song clock is measured there again only if that is short.** Sessions of 30 minutes are ruled out.

| Criterion | State |
| --- | --- |
| Every spike has a complete report | Met: [SPK-018 to SPK-025](../../prototypes/README.md), including the refuted parts |
| Affected ADRs are accepted, revised, or replaced | Met: all 17 are Accepted. ADR-0010 followed on 2026-12-28, after SPK-018 |
| HUD and menu direction chosen | Met on 2026-12-26 |
| No known risk without a mitigation prevents Phase 4 | Met: see the open points below |

**Open points that continue in Phase 4:**

- **The song clock on the minimum tested PC,** which missed its limit in one of four songs, with the clock of the test and not that of the game.
- **False jumps of the clock** when the sound buffer is 20 ms or more, which would pause the game. Can be examined on the typical PC.
- **Memory over a long session** of the real game, on the typical PC or the MacBook.
- **The whole game on the MacBook** below 1920×1080.

Drawing and playback held for whole songs on the minimum tested PC, so ADR-0017 is not reopened.

**Earlier status, on 2026-12-26: not complete.** The owner approved merging Phase 3 into `main` while M1, M2, and M3 are still open. That merge did not start Phase 4, which has its
own [early start](#m4-feasibility-proven).

## M4: Feasibility proven

**Objective:** the whole chain works together in a browser.

- The minimal application demonstrates every capability listed for Phase 4 in the roadmap.
- Automated smoke tests pass.
- Frame time and synchronization are measured on reference hardware against agreed
  thresholds.
- The owner has playtested it and judged the timing and feel acceptable.
- A successful build alone satisfies none of these.

**Early start of Phase 4 (2026-12-26).** The owner approved starting Phase 4 while M1, M2, and M3 are still open, **limited to writing the specification of the
feasibility application.** Writing code needs the owner's separate approval of that specification (G7). If it comes before the results from the minimum tested PC,
only the increments that the specification marks as independent of that computer may start. The work is on the branch `phase-4-feasibility`. This completes none of the
earlier milestones.

**Specification approved (2026-12-26).** The owner approved [SPEC-001](../specifications/features/SPEC-001-feasibility-application.md) and with it increments 1 to 8, which do not
need the minimum tested PC. Increments 9 to 11 wait for its results and for ADR-0010 and ADR-0017. Both were accepted on 2026-12-28.

**Status on 2026-12-27: not complete.** Increments 1 to 8 are built and checked by the owner on the typical PC and the MacBook. The owner approved merging them into `main` while M1 to M4 are still open. The branch `phase-4-feasibility` stays open for
increments 9 to 11 and is merged again afterwards.

**Increments 9 and 10 approved to start (2026-12-28).** The owner approved starting increment 9 (audio in pieces), and increment 10 (highway, effects, and adaptive resolution) after the owner has seen the result of increment 9.
Increment 11 is not approved yet. The limits for frame time stay TBD: they are proposed from measurements, and the owner approves them. So does any change of the 12 ms limit for a jump of the song clock.

**Increment 9 accepted (2026-12-28).** The owner approved going on with increment 10, and a [new limit for jumps of the song clock](../specifications/features/SPEC-001-feasibility-application.md#false-jumps-with-long-sound-buffers): 12 ms, or the
steps of the audio clock if they are larger.

**Increment 10 built (2026-12-28).** The manual checks on the typical PC and the MacBook are done and meet all limits. The owner found the look right there too. So does the way back after a pause, and a resolution that goes down during a song showed no blink. **The owner approved the [limits for frame times](../specifications/features/SPEC-001-feasibility-application.md#limits-for-n-5) on 2026-12-28.** 

**Increment 11 approved to start (2026-12-28),** after the owner found the way back after a pause right: final measurements, the playtest, and the decision to go on or not.

**Measured and played (2026-12-29).** The whole game meets all limits on the typical PC, the MacBook, and the minimum tested PC. The owner [playtested it](../specifications/features/SPEC-001-feasibility-application.md#playtest-by-the-owner-ac-27) with the guitar and the keyboard, found
timing and feel right, and saw nothing that stands in the way of production. A song in Safari met the limits too.

**Approval record (2026-12-29): complete, and go for production.** The owner approved four items (G8):

1. **Phase 4 is complete, and production starts.** [SPEC-002](../specifications/features/SPEC-002-production-foundation.md) may be built, beginning with the [cleanup](roadmap.md#cleanup-before-production-code).
2. **What is promoted:** the files that [SPEC-002 lists](../specifications/features/SPEC-002-production-foundation.md#what-feasibility-could-serve-as-a-base) may move to `src/` and its tools, one part at a time, reviewed and to the
   [standard for production code](code-quality.md). The rest, such as audio, the highway, and hits, stays in `feasibility/` until the specification of each part decides.
3. **Deviations:** the minimum tested PC was measured for two minutes instead of five (AC-26), and the open points below move to later specifications.
4. **The merge** of `phase-4-feasibility` into `main`.

| Criterion | State |
| --- | --- |
| Every capability of Phase 4 | Met: [progress](../specifications/features/SPEC-001-feasibility-application.md#progress) |
| Automated smoke tests | Met: they pass on the typical PC and on GitHub |
| Frame time and synchronization against agreed thresholds | Met on all three computers: [measurements](../specifications/features/SPEC-001-feasibility-application.md#the-measurement-page-ac-26) |
| Playtest by the owner | Met on 2026-12-29: [playtest](../specifications/features/SPEC-001-feasibility-application.md#playtest-by-the-owner-ac-27) |

**Open points for later specifications:** whether the picture value of the calibration fits the highway and shows the delay of a display, a shorter calibration, sound devices at 96 or 192 kHz, and when a kept resolution is measured again. They are among the
[open questions](../specifications/features/SPEC-001-feasibility-application.md#open-questions). The guitar on Linux and other guitar models stay untested.

## M5: Production foundation ready

**Objective:** features can be added safely and routinely.

- The production structure follows the Accepted ADRs.
- The [cleanup](roadmap.md#cleanup-before-production-code) is done: spike reports are complete, spike code is only in the history, and no feasibility code exists twice.
- One documented command runs all checks, and CI runs the same checks.
- Unit, integration, and browser tests each run at least one meaningful test.
- Error handling and logging are in place, with a test showing that logs exclude user content.
- Initial persistence, rendering, and audio subsystems meet their specs.

**Early start of Phase 5 (2026-12-27).** The owner approved starting Phase 5 while M1 to M4 are still open, **limited to three items:**

1. Checks on GitHub for every change, with one command that runs them all
2. The missing sections of the finished spike reports (SPK-019, SPK-020, and SPK-021)
3. The specification of the production foundation

This was **not** the go decision for production (G8), and it approved no production code: `src/` stayed empty, and nothing was moved or removed from `prototypes/` or `feasibility/`.
Building what the specification describes needs its approval (G7) and, unless the owner says otherwise, also the go decision. Results from the minimum tested PC take priority over this work.
It is on the branch `phase-5-foundation`, and completes no milestone.

**Specification approved (2026-12-27).** The owner approved [SPEC-002](../specifications/features/SPEC-002-production-foundation.md). Building it waited for the go decision, which came on 2026-12-29.

**Quality standard (2026-12-28).** The owner also approved NFR-606 and the [standard for production code](code-quality.md), written before the go decision so that it can inform which code is promoted.

**Status on 2026-12-27: not complete.** The three items are done, and the checks pass on GitHub ([first runs](automation.md#first-runs)). The owner approved merging them into `main` while M1 to M4 are still open.

**Production started (2026-12-29).** The owner approved the plan for the cleanup and for SPEC-002, with these decisions:

- The feasibility application keeps running, and stays in the checks, until each of its parts is promoted or removed. It uses the tools and files that move to
  the root. Of the files that SPEC-002 rewrites or leaves out, the old version stays there until nothing uses it any more. This is an exception to the
  [rule against two copies](roadmap.md#cleanup-before-production-code).
- `windows-browser.mjs` and `relay.ps1` move from the spikes to `feasibility/scripts/`, and stay disposable.
- The tags `spikes-final` and `feasibility-final` are published, and `phase-5-foundation` is pushed after each increment. Each merge into `main` is still asked for.

| Part | State |
| --- | --- |
| Cleanup of the spikes | Done on 2026-12-29 |
| [Cleanup of the feasibility application](#cleanup-of-the-feasibility-application) | Done on 2026-12-31 |
| [SPEC-002](../specifications/features/SPEC-002-production-foundation.md) | Implemented. Validated by the owner on 2026-12-29 |
| Audio subsystem | [SPEC-003](../specifications/features/SPEC-003-audio-subsystem.md) approved by the owner on 2026-12-29 (G7). Built and measured on the typical PC. The [manual checks](../specifications/features/SPEC-003-audio-subsystem.md#testing-strategy) are open |
| Rendering subsystem | [SPEC-004](../specifications/features/SPEC-004-rendering-subsystem.md) approved by the owner on 2026-12-29 (G7). Built and measured on the typical PC in hidden windows. The [manual checks](#manual-checks-saved-for-later) are open |

#### Cleanup of the feasibility application

**Plan approved by the owner on 2026-12-31:** `feasibility/` is removed after its measurements, its tools for the installed browsers, and the tests that the game lacked have moved. The guided check of the guitar and the diagnostic report go without a replacement. A private hosted copy of the measurement page stays possible, for the minimum tested PC. The tag `feasibility-final` keeps the application of the end of Phase 4.

| What it had | Now |
| --- | --- |
| Measurement page | Rewritten: [`/checks/playing/`](automation.md#commands-of-the-game). It runs the song, the devices, and the screen of the game without its menus, so it can read the clocks directly instead of from a report |
| Tools for the installed browsers | Rewritten: [`scripts/windows/`](automation.md#checks-in-the-installed-browsers), as ADR-0008 asks. Only the check of the library moved almost unchanged |
| Tests of WebHID and WebUSB in the worker, of a browser that refuses to look for guitars, and of Safari's text | Moved to `tests/smoke/guitar-readers.spec.ts` |
| Tests of a lost picture and of a browser without WebGL 2, during a song | Moved to `tests/smoke/playing.spec.ts` |
| Tests of the measurement page and its limits | Rewritten: `tests/smoke/measurement.spec.ts` and `tests/pages/playing/judge.test.ts` |
| Tests of playing, pausing, the sound and its problems, and of the library, settings, calibration, protections, and error counts | The game had its own already: `tests/app/`, `tests/audio/`, `tests/library/`, `tests/rendering/`, and `tests/smoke/` |
| Guided guitar check | Left out. The [list of controls](../specifications/features/SPEC-010-controls-and-calibration.md) shows what is pressed, but it does not notice by itself when a press counts twice |
| Diagnostic report, and the recording of the audio clock | Left out. The game has its log, and the measurement page judges the song clock |

**Measured with the new tools on 2026-12-31,** on the typical PC, in the installed Edge and Firefox with hidden windows:

- One song of 20 s: all 100 notes hit, no gap in the sound, 99% of the song clock within 0.10 ms (Edge) and 0.30 ms (Firefox), 180 and 179 frames per second, no late frame. With 40 ms of extra work in every frame, the page reports a failure, as it should.
- Ten songs of 20 s in a row, each with a pause, with both browsers open at once:

| Memory of the whole browser | Edge | Firefox |
| --- | --- | --- |
| Highest | 966 MB, after one minute | 1,412 MB, after four and a half minutes |
| From the fifth song on | 830 to 851 MB | 1,363 to 1,412 MB |
| 20 s after the last song | 436 MB | 771 MB |

It stays nearly level while songs follow each other, and falls by about half afterwards. There is no limit to pass or fail. The numbers cannot be compared with those of [SPEC-001](../specifications/features/SPEC-001-feasibility-application.md#memory-in-a-long-session-n-6), whose songs were longer and other ones. A session of 20 longer songs was not measured again.

In that Firefox run, two of the ten songs had no presses at all. The mistake was in the made-up player, which played to an output that the game had closed already. It is corrected and has a test, and 14 short songs in a row passed afterwards.

Code in `src/input` that only the report used, which measured how long presses wait and which systems were tested, is removed too.

#### Manual checks saved for later

The owner does all of them in one round, on the typical PC and the MacBook, when work cannot go on without them (decided on 2026-12-29). Until then the criteria stay open. Each uses the current build with
`pnpm install`, `pnpm run build`, and `pnpm run serve`.

| | Where | What to do | Proves |
| --- | --- | --- | --- |
| 1 | Safari on the MacBook | `/checks/audio/`, buttons 1 to 5, one after the other. The fourth takes five minutes | [SPEC-003](../specifications/features/SPEC-003-audio-subsystem.md#acceptance-criteria), AC-1, AC-6, AC-7 |
| 2 | Chrome on the MacBook | The same page, button 4 | SPEC-003, AC-6 |
| 3 | Safari on the MacBook, with headphones | The same page, button 6. Pull the headphones out within 30 seconds | SPEC-003, AC-7 |
| 4 | Edge or Chrome on the typical PC, with headphones | The same as 3 | SPEC-003, AC-7 |
| 5 | Safari and Chrome on the MacBook, full screen | `/checks/picture/`, buttons 1 to 4, one after the other | [SPEC-004](../specifications/features/SPEC-004-rendering-subsystem.md#acceptance-criteria), AC-9, AC-10, AC-13 |
| 6 | Safari and Chrome on the MacBook, full screen | `/checks/playing/`: press "Full screen", then "A song of 120 s" | SPEC-004, AC-15, and SPEC-005, AC-15 |
| 7 | Edge and Firefox on the typical PC, full screen | The same as 5 and 6 | SPEC-004, N-1 in a visible window |
| 8 | Safari on the MacBook | `/checks/highway/`: press "Measure" once at each of the three levels | [SPEC-005](../specifications/features/SPEC-005-note-highway.md#acceptance-criteria), AC-15, and the [cost of the chosen notes](../vision/visual-direction.md#the-chosen-notes) |
| 9 | Any of these browsers, full screen | The same page with "A moving song". Look at each level, at reduced motion, at mirrored lanes, and through the three filters: can every kind of note be told apart at full speed? | SPEC-005, AC-17 |
| 10 | Edge, Chrome, and Firefox on the typical PC, and Safari on the MacBook | The game itself, `/`. Drop a real folder with songs, and add another one with "Add a folder". Close the whole browser and open the game again: is the list there? Then follow what the page says until the folders are open. Copy a new song into one of them and reload | [SPEC-007](../specifications/features/SPEC-007-local-library.md#acceptance-criteria), AC-16 |
| 11 | Safari and Chrome on the MacBook, and any browser on the typical PC, full screen | The game itself. Go through every screen, from the main menu to the last step before a song, with the keyboard alone and with the mouse. Hold an arrow key in the song list: is it always smooth? Do you like how it looks and feels? | [SPEC-008](../specifications/features/SPEC-008-setlist.md#acceptance-criteria), AC-17 and AC-18 |
| 12 | Safari on the MacBook, and Edge and Firefox on the typical PC | "Songs", with songs that have several audio files. Rest on some of them: does the preview begin, sound right, repeat, and stop when you move on or leave? In the main menu, does the music begin after the first click, and do its volume and the change to another song feel right? | SPEC-008, AC-22 and F-38 |
| 13 | Edge and Firefox on the typical PC, and Safari and Chrome on the MacBook | The game itself. Play whole songs, with the keyboard and with the guitar where it works. Do hits, long notes, HOPOs, and taps feel right? Pause and go on, unplug the guitar once, leave and play another song with it, and set the timing by the average in the result | [SPEC-009](../specifications/features/SPEC-009-playing-a-song.md#acceptance-criteria), AC-18 |
| 14 | Edge and Firefox on the typical PC, and Safari and Chrome on the MacBook. The PS3 controller in one of them | The game itself, with the guitar in your hands: go from the main menu to a song, play it, and come back without the keyboard. Do the steps of the menus feel right? In "Settings", assign a control, try Lefty Flip, and calibrate twice in a row with sound, and once with pictures. Note each value and how the game feels with it. Let a long song play with the guitar only: does the display stay on? | [SPEC-010](../specifications/features/SPEC-010-controls-and-calibration.md#acceptance-criteria), AC-18 |

## M6: Feature complete

**Objective:** a player can go from their own files to a full, scored song.

- Every Confirmed functional requirement is implemented or explicitly deferred by the owner.
- Each feature's spec is Implemented.
- The critical path from import to results has automated smoke coverage.
- Budgets are met on reference hardware, or exceptions are approved.

## M7: Release quality

**Objective:** the game is dependable on real libraries and over long sessions.

- Each target game has evidence-backed entries in all three compatibility columns, with known
  limitations documented.
- Long-session and large-library tests meet their thresholds.
- Structured playtests are complete, and no release-blocking defect is open.
- License and third-party notices are complete and reviewed.
