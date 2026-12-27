# Development workflow

The standard lifecycle for meaningful work. Approval gates are defined in
[AGENTS.md](../../AGENTS.md#approval-gates).

## Lifecycle

| Step | Activity | Result |
| --- | --- | --- |
| 1 | Identify the problem and desired outcome | Problem statement |
| 2 | Review existing requirements | Requirement IDs, or a proposed new one (G6) |
| 3 | Identify affected architecture components | List of domains |
| 4 | Review relevant ADRs | Known constraints |
| 5 | Research further if needed | Finding, or an ADR (G1, G2) |
| 6 | Write or update the specification | Draft spec |
| 7 | Define acceptance criteria | Testable criteria; spec In review |
| 8 | Outline the implementation approach | Known risks, dependencies, and gates |
| 9 | Obtain approval | Approved spec (G7) |
| 10 | Implement incrementally | Plan section completed; working increments |
| 11 | Run automated tests | Recorded results |
| 12 | Run relevant smoke tests | Recorded results |
| 13 | Update documentation | Docs agree with behavior |
| 14 | Review the code | Findings fixed, or explained to the owner |
| 15 | Present for owner validation | Spec Implemented, or feedback |

Skip steps that clearly do not apply, and return to an earlier step when you learn something
that invalidates it. Steps 1 to 9 satisfy the [Definition of Ready](definition-of-ready.md);
steps 10 to 15 satisfy the [Definition of Done](definition-of-done.md).

## Trivial changes

A change is trivial if it does not alter intended behavior, requirements, domain boundaries,
dependencies, or performance-sensitive code. Typical examples are typos, small refactors, and
fixes that restore behavior already specified.

Trivial changes need no spec. They still need relevant tests, accurate docs, and honest
reporting. A bug fix also needs a regression test where practical.

## Other kinds of work

- **Research** ends in a [finding](../research/findings/README.md).
- **Spikes** end in a [report](../../prototypes/README.md) and need no feature spec. The report stays; the code is
  [removed](roadmap.md#cleanup-before-production-code) before production starts.
- **Decisions** end in an [ADR](../decisions/README.md).

## Owner involvement

The owner approves gates, validates results by using the product, and judges how the game
feels. Agents prepare that moment by saying what changed, how to try it, what to look for, and
what is known to be wrong or unverified.

## Version control

- `main` holds approved work. Use a short-lived branch for each change.
- Write commit subjects in the imperative mood, in English. Mention the relevant ID when
  there is one, for example `Add tempo map conversion (SPEC-003)`.

### Commits

Agreed with the owner on 2026-12-25.

- **One topic per commit.** Keep together what must be read together: a finding with its spikes and the documents it
  changes, a decision with its ADR, or behavior with its tests. Unrelated fixes get their own commit.
- **Commit when a topic is finished** and the relevant checks pass. Do not let finished topics pile up. If a check
  was skipped or fails, say so in the message.
- **Subject:** what changed, as described above. **Body:** why, and anything a reader would not expect. Leave it
  out if the subject says enough.
- **Shared files** such as the backlog and indexes go with the topic that changed them. If several topics are
  mixed in one file, commit it last, on its own.
- **Before committing,** read the staged changes. They must hold no user content, personal data, secrets, or
  unapproved third-party code.
- **Agents commit finished topics on work branches without asking.** Pushing, merging into `main`, and rewriting
  commits that were pushed or merged need the owner's request.
- **Merging:** a branch is merged after the owner approves the work, and keeps its separate commits. A phase
  branch is merged when the owner approves the phase (G8).
