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
- **Activities:** set up project structure, build tooling, tests, and CI; establish error
  handling, logging that excludes user content, and local persistence; build the initial
  rendering and audio subsystems.
- **Deliverables:** a buildable application skeleton; working [automation](automation.md);
  initial subsystems with tests.
- **Acceptance criteria:** [M5](milestones.md#m5-production-foundation-ready).
- **Approval gates:** specs (G7); substantial dependencies (G3); end of phase (G8).
- **Dependencies:** M4.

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
- **Deliverables:** implemented specs, with tests and documentation.
- **Acceptance criteria:** [M6](milestones.md#m6-feature-complete).
- **Approval gates:** each spec (G7) and its validation; end of phase (G8).
- **Dependencies:** M5.

Performance optimization comes last as dedicated work, but budgets apply from Phase 4 onward.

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
