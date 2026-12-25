---
name: spec
description: Write or update a feature specification before implementation. Use when a meaningful feature or behavior change needs defined scope, requirements, and testable acceptance criteria.
---

# Specification

**Purpose:** agree on what a feature must do before building it.

**Use when** the work is not trivial as defined in `docs/development/workflow.md`.

**Inputs:** the problem and desired outcome, related requirement IDs, ADRs, and findings.

## Workflow

1. Read the related requirements, ADRs, findings, and neighboring specs.
2. If a needed decision or fact is missing, use the `adr` or `research` skill first, or
   record it as an open question.
3. Copy `docs/specifications/templates/feature-spec.md` to
   `docs/specifications/features/SPEC-NNN-slug.md` with status **Draft**.
4. Write the objective, scope, and out of scope. Split the spec if it covers more than one
   independently useful outcome.
5. Write requirements and user scenarios. Describe behavior; leave implementation to the
   plan.
6. Write numbered acceptance criteria (`AC-1`, `AC-2`, ...) with observable results.
7. Cover edge cases: malformed content, missing files, revoked permissions, empty and very
   large inputs, interruption.
8. Map each acceptance criterion to a test level or a manual check.
9. Resolve blocking open questions. Assign the rest to someone.
10. Check the Definition of Ready, set the status to **In review**, add the spec to the
    index, and ask the owner for approval (gate G7).

**Outputs:** a spec containing objective, scope, out of scope, functional and
non-functional requirements, scenarios, acceptance criteria, edge cases, dependencies,
testing strategy, and open questions.

## Quality checks

- Someone unfamiliar with the discussion could decide pass or fail for each criterion.
- Numbers have a source or are marked TBD with what will settle them.
- Nothing contradicts a requirement or an Accepted ADR.
- Length fits the feature. Write "None" for sections that do not apply.

**Complete when** the owner has approved it and the approval is recorded in the spec.
