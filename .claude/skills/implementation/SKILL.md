---
name: implementation
description: Implement an approved specification incrementally, with tests and documentation. Use when building or changing product behavior in src/ once a specification is approved.
---

# Implementation

**Purpose:** turn an approved specification into verified, documented behavior.

**Use when** a spec is Approved, or the change is trivial as defined in
`docs/development/workflow.md`. For disposable experiments, use the `testing` skill and
`prototypes/README.md`.

**Inputs:** the approved spec, related ADRs, the affected code and tests, and the standard in
`docs/development/code-quality.md`.

## Workflow

1. Check `docs/development/definition-of-ready.md`. If it is not met, stop and say what is
   missing.
2. Read the spec, the related ADRs, and the existing code you will touch.
3. Identify affected components and check them against the architecture boundaries.
4. Fill in the spec's **Implementation plan**: ordered increments, components, tests,
   risks. If existing code from a spike or the feasibility application (tag `feasibility-final`) could serve, evaluate each part and
   record its outcome first: move, refactor, rewrite, or leave out. Ask for approval only if
   the plan reaches a gate in AGENTS.md.
5. Set the spec to **In progress**. For each increment, write or update tests, implement,
   run the relevant checks, and leave the repository working.
6. If the spec turns out wrong or incomplete, stop that part. Record the deviation, and get
   approval before changing approved scope or acceptance criteria.
7. Run the full relevant test suite and smoke tests. Measure performance if the change
   affects a budgeted area.
8. Update documentation using the `documentation` skill.
9. Run the bundled `/simplify`, read what it changed, and answer the review questions in
   `docs/development/code-quality.md`. Run the checks again if anything changed.
10. Review the change with Claude Code's bundled `/code-review`, at `medium` or higher. Fix
    what it finds, or explain to the owner why not.
11. Present the result: each acceptance criterion with its evidence, commands and results,
    deviations, and what the owner should try.

**Outputs:** code, tests, updated docs, a completed plan, and a validation report.

## Quality checks

- Every acceptance criterion has evidence.
- The code meets the quality standard: one responsibility per part, nothing defined twice, no
  structure without a present need.
- No scope was added beyond the spec, and no dependency or third-party code without
  approval.
- Reported results come from commands that ran on the final version.

**Complete when** `docs/development/definition-of-done.md` is met. Only the owner's
validation moves the spec to **Implemented**.
