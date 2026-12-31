# Roadmap

Phases are ordered by dependency and have no dates. Each phase ends with the milestone of the
same number. That milestone's exit criteria, in [milestones.md](milestones.md), are the phase's
acceptance criteria. The owner approves the end of every phase (gate G8).

## How evidence flows between phases 2 and 3

Architecture decisions come before spikes in this plan, yet decisions must rest on evidence.
So Phase 2 selects *candidates*: ADRs that rely on unproven performance, timing, or
integration stay Proposed. Phase 3 spikes test them, and Phase 4 tests them together. The
owner can accept an ADR as soon as its evidence is sufficient. A small experiment may also run
in Phase 1 if documentation alone cannot answer a question.

## Phase 0: Repository and process initialization

- **Objectives:** a coherent foundation for research-driven, specification-driven work.
- **Activities:** write project documentation, agent instructions, rules, skills, and
  templates; check them for consistency.
- **Deliverables:** repository structure; AGENTS.md, CLAUDE.md, rules, and skills; vision and
  requirements; roadmap; research backlog; ADR and spec templates; testing strategy;
  licensing policy.
- **Acceptance criteria:** [M0](milestones.md#m0-foundation-approved).
- **Approval gates:** the foundation as a whole (G8).
- **Dependencies:** none.

## Phase 1: Discovery and technical research

- **Objectives:** answer the questions that could invalidate the project, and gather the
  evidence Phase 2 needs.
- **Activities:** work through the [research backlog](../research/research-backlog.md), P1
  first; agree on reference hardware and target browsers with the owner; propose spikes for
  what reading cannot settle.
- **Deliverables:** findings with sources; an updated backlog; a list of spike candidates;
  performance thresholds where evidence supports them.
- **Acceptance criteria:** [M1](milestones.md#m1-research-sufficient-for-decisions).
- **Approval gates:** target browsers and reference hardware (G6); end of phase (G8).
- **Dependencies:** M0.

## Phase 2: Architecture decisions

- **Objectives:** turn research into a small set of well-argued candidate decisions.
- **Activities:** compare stacks; define boundaries and the domain model; propose rendering,
  audio, chart compatibility, persistence, and testing approaches; define the file naming
  convention; review licensing; choose among the still mockups of the HUD and menus, which were drawn early
  ([visual direction](../vision/visual-direction.md)).
- **Deliverables:** ADRs with evidence; a file name casing rule in
  `.claude/rules/general.md`, set with the stack; an updated system overview; a spike plan with
  hypotheses; a project license proposal; tooling choices for the
  [automation plan](automation.md).
- **Acceptance criteria:** [M2](milestones.md#m2-candidate-architecture-agreed).
- **Approval gates:** each ADR (G1, G2); dependencies (G3); licensing (G9); end of phase (G8).
- **Dependencies:** M1.

## Phase 3: Technical spikes

- **Objectives:** confirm or refute the riskiest assumptions with small, isolated prototypes.
- **Activities:** run the [planned spikes](../../prototypes/README.md#planned-for-phase-3) under the
  [spike rules](../../prototypes/README.md). They cover:
  - *Chart parsing:* parse representative `.chart`, MIDI-based, and Frets on Fire input
    (also MIDI, see [RES-002](../research/findings/RES-002-frets-on-fire-songs.md)); normalize it into a candidate domain model.
  - *File access:* select files and directories; traverse nested directories; build an index.
  - *Audio synchronization:* schedule audio and note events; measure synchronization; evaluate
    calibration.
  - *Rendering:* a perspective highway, a custom shader, glow and post-processing, particles;
    measure performance.
  - *Input:* capture keyboard input; evaluate its timing; try hit detection.
  - *Interface:* moving prototypes of the best HUD and menu mockups, compared by the owner.
- **Deliverables:** a report per spike; ADRs updated with evidence.
- **Acceptance criteria:** [M3](milestones.md#m3-key-risks-tested).
- **Approval gates:** ADRs ready for acceptance (G2); any reuse of spike code (G5); end of
  phase (G8).
- **Dependencies:** M2.

## Phase 4: Integration and feasibility verification

- **Objectives:** prove that the selected stack works as one application. This is a
  feasibility proof, not the game.
- **Activities:** combine successful spikes into a minimal application; write smoke tests;
  measure against the [budgets](../testing/performance-budgets.md); playtest with the owner.
- **Deliverables:** an application that loads a local chart and its audio, renders a highway,
  plays in sync, takes input, and detects basic hits; smoke tests; measurements; playtest
  notes.
- **Acceptance criteria:** [M4](milestones.md#m4-feasibility-proven).
- **Approval gates:** final technology stack (G1); go or no-go for production (G8).
- **Dependencies:** M3.

## Phase 5: Production foundation

- **Objectives:** a production codebase that features can be built on safely.
- **Activities:** [clean up](#cleanup-before-production-code) the spikes and the feasibility
  application first; set up project structure, build tooling, tests, and CI; establish error
  handling, logging that excludes user content, and local persistence; build the initial
  rendering and audio subsystems.
- **Deliverables:** a buildable application skeleton; working [automation](automation.md);
  initial subsystems with tests.
- **Acceptance criteria:** [M5](milestones.md#m5-production-foundation-ready).
- **Approval gates:** specs (G7); substantial dependencies (G3); end of phase (G8).
- **Dependencies:** M4.

### Cleanup before production code

Agreed with the owner on 2026-12-26. It is the first work of Phase 5, after the go decision (G8). Nothing was removed before then, because Phase 4 still built on the spikes.

**Why the code does not stay.** Its size is not the problem. Its upkeep is:

- **Dependencies:** every spike with a `package.json` belongs to the pnpm workspace. Rejected options, such as Babylon.js, stay in the shared lockfile, need updates, and can
  raise security alerts for code nobody ships.
- **Confusion:** a search finds several clocks, highways, and chart readers. A person or an agent can read or copy the wrong one.
- **Decay:** spikes stop working as browsers and tools change, unless someone maintains them.

**Spikes: keep the documentation, remove the code. Done on 2026-12-29.** Two files of `prototypes/shared/` moved to `feasibility/scripts/`, because its checks of the
installed browsers use them: `windows-browser.mjs` and `relay.ps1`. They stay disposable ([ADR-0008](../decisions/0008-test-tools.md)).

1. Merge every branch that still holds spike work, so that the history of `main` contains all of it.
2. Complete the [reports](../../prototypes/README.md): every section of the template, and a correct **Last result**. Take missing content from the code, the history, and
   recorded results. Write "not recorded" where nothing supports it. SPK-019, 020, and 021 were completed on 2026-12-27, and SPK-018 and 022 on
   2026-12-28.

3. Mark that commit with the annotated tag `spikes-final`, and push the tag. **The code stays available in the project's history**, and the tag makes it easy to find and run.
4. Delete the code from `prototypes/`, and keep every `README.md`. `prototypes/shared/` goes too, once nothing uses it
   ([ADR-0008](../decisions/0008-test-tools.md) plans a new tool for production).
5. Add a line to each report that links to its folder at the tag, because its commands no longer work on `main`.
6. Remove `prototypes/*` and approvals only spikes need from `pnpm-workspace.yaml`, and update the lockfile with `pnpm install`.

**Feasibility application: promote or remove, never duplicate.** The owner decides at the go or no-go which parts are approved for production.

- **Approved parts move** to `src/` with their tests, one part at a time. Each is
  [evaluated, and refactored or rewritten where needed](code-quality.md#bringing-existing-code-to-src), then reviewed. The move deletes the original in the same change,
  so there are never two copies.
- **Everything else is removed** once the approved parts have moved, and stays available in the history. Mark the last commit that holds the whole application with the tag
  `feasibility-final` before the first refactoring or move.

**Done on 2026-12-31.** `feasibility/` is gone from `main`. The tag `feasibility-final` holds the whole application as it was at the end of Phase 4, and the history what changed after it.
Its measurement page, the checks of the installed browsers, and the tests that the game lacked moved to `tests/` and `scripts/windows/` ([record](milestones.md#cleanup-of-the-feasibility-application)).

## Phase 6: Incremental feature development

- **Objectives:** a complete, playable game, one specified feature at a time.
- **Activities:** follow the [workflow](workflow.md) for each feature, in this provisional
  order:
  1. Chart format parsing and normalization
  2. Local library discovery and indexing
  3. Setlist interface
  4. Song selection
  5. Audio playback and synchronization
  6. Note highway
  7. Input handling and hit detection
  8. Scoring
  9. Gameplay mechanics
  10. Visual effects and customization
  11. Compatibility improvements
  12. Performance optimization

  Step 6 begins with the [design of the notes](#note-design-before-the-highway). **It started early:** on 2026-12-30 the owner approved building
  [SPEC-005](../specifications/features/SPEC-005-note-highway.md) before M5 is complete and before the steps above, limited to that specification.
  Step 1 followed on the same day with [SPEC-006](../specifications/features/SPEC-006-chart-formats.md), also before M5 is complete, step 2 with [SPEC-007](../specifications/features/SPEC-007-local-library.md), steps 3 and 4 with [SPEC-008](../specifications/features/SPEC-008-setlist.md), steps 5 and 7 with [SPEC-009](../specifications/features/SPEC-009-playing-a-song.md), and the rest of step 7 with [SPEC-010](../specifications/features/SPEC-010-controls-and-calibration.md).

  Requested by the owner on 2026-12-28:

  | Requirement | Belongs to |
  | --- | --- |
  | FR-033, Lefty Flip | Steps 6 and 7. The highway places everything through one lane function from the start |
  | FR-034, countdown | Step 9 |
  | FR-035, solo counter and message | Steps 8 and 9 |
  | FR-036, lyrics | After the steps above. It first needs a change to the chart model ([ADR-0006](../decisions/0006-chart-model.md)) |

  The last three are Proposed, so they need the owner's confirmation with their specification.
- **Deliverables:** implemented specs, with tests and documentation.
- **Acceptance criteria:** [M6](milestones.md#m6-feature-complete).
- **Approval gates:** each spec (G7) and its validation; end of phase (G8).
- **Dependencies:** M5.

Performance optimization comes last as dedicated work, but budgets apply from Phase 4 onward.

### Note design before the highway

Agreed with the owner on 2026-12-28. It comes after the go decision (G8) and before the specification of the highway, so the notes of the
feasibility application stay as they were measured.

1. **Build a catalog page** for development only, which is never part of the published game. It shows every kind of note in every state, still and moving, with the
   code that draws the game. Components of the menus can join it later. It needs no new package. Storybook was considered and left out: most of the game
   is drawn in WebGL, the menus are few, and it would be another large dependency to maintain. **Built on 2026-12-30.** It is now the check page of the [highway](../specifications/features/SPEC-005-note-highway.md).
2. **Make two or three versions** of the notes that follow the [direction](../vision/visual-direction.md#kinds-of-notes). **Three were made on 2026-12-30.**
3. **Measure** the frame time of each version on the reference computers. **Done on the typical PC.** The MacBook and the minimum tested PC are open.
4. **The owner chooses** one. **[Done on 2026-12-30](../vision/visual-direction.md#the-chosen-notes).** The choice goes into the visual direction, and its details into the specification of the highway.

There is no single design specification for all screens. The [visual direction](../vision/visual-direction.md) holds what they share, and the specification of each screen
holds its details. A short guide to colors, text, buttons, and focus is written with the first specification of a menu.

## Phase 7: Compatibility, optimization, and polish

- **Objectives:** make the game dependable with real libraries and long sessions.
- **Activities:** broaden chart compatibility; fix edge cases and timing errors; test
  long-session stability and library scale; refine visuals, responsiveness, and usability;
  run regression tests and structured playtests.
- **Deliverables:** an evidence-backed
  [compatibility matrix](../testing/compatibility-matrix.md); budget results; playtest
  reports; resolved defects.
- **Acceptance criteria:** [M7](milestones.md#m7-release-quality).
- **Approval gates:** known limitations and release readiness (G8).
- **Dependencies:** M6.
