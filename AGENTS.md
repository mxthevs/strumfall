# AGENTS.md

Canonical instructions for every AI agent working in this repository. If another
document contradicts this one, this one wins; fix the other document.

## Project

A browser-based rhythm game in the Guitar Hero / Rock Band genre that plays charts the
user already has, including charts made for Clone Hero, YARG, Frets on Fire, and FoFiX.

The working title is **Strumfall**. Write it that way in prose and in the UI, `strumfall` in
package names and code, and `Strumfall` in PascalCase identifiers.

Current phase and progress: [milestones](docs/development/milestones.md).
Documentation map: [docs/README.md](docs/README.md).

## Hard constraints

Changing any of these is a scope change and needs owner approval.

- **User content stays in the browser.** No application backend, accounts, telemetry,
  uploads, or remote processing. Gameplay depends on no external service.
- **Never distribute music content.** No songs, audio, MIDI, or charts, including in
  tests, docs, and examples. The only exceptions are synthetic fixtures
  ([rules](docs/testing/test-fixtures.md)), and two short
  synthetic sounds that measure the browser's decoders (owner, 2026-12-26).
- **Desktop browsers only.** Mobile is out of scope.
- **Stable 60 FPS is the target.** It is not a claim until measured.
- **English only** for code, comments, docs, commits, and every other artifact.
  Conversation with the owner may use another language.

Details: [constraints](docs/architecture/constraints.md), [scope](docs/vision/scope.md).

## How we work

1. **Research before commitment.** Significant technical choices rest on requirements,
   authoritative sources, trade-offs, and, where behavior is uncertain, a spike.
   Popularity and familiarity are not evidence.
2. **Decisions are recorded.** Significant, costly-to-reverse choices get an
   [ADR](docs/decisions/README.md).
3. **Specification before implementation.** Meaningful features need an approved
   [specification](docs/specifications/README.md). Trivial changes do not.
4. **Small, verified increments.** Tests and docs change together with the code.
5. **Original implementation by default.** See Licensing below.
6. **Simple first.** Add an abstraction or dependency only for a demonstrated problem.
7. **Production code meets the [quality standard](docs/development/code-quality.md).** Code from the feasibility
   application or a spike is evaluated, and refactored where needed, never copied as it is.

The full lifecycle, including what counts as trivial, is in the
[workflow](docs/development/workflow.md).

## Approval gates

The owner approves important decisions. **Stop and ask before:**

| Gate | Trigger |
| --- | --- |
| G1 | Finalizing any part of the technology stack |
| G2 | Moving an ADR to Accepted, Rejected, Superseded, or Deprecated |
| G3 | Adding a substantial dependency (anything shipped to users, or a tool the workflow relies on) |
| G4 | Introducing third-party source code or assets, in any amount |
| G5 | Making any other commitment that is costly to reverse |
| G6 | Changing scope, a hard constraint, or a Confirmed requirement |
| G7 | Approving a feature specification for implementation |
| G8 | Declaring a milestone complete or starting the next phase |
| G9 | Anything that materially affects licensing |

An approval request states: the problem, the alternatives, the evidence, the
trade-offs, the recommendation, and exactly what needs approval. Batch related requests.

Approval is an explicit statement from the owner about that item. Silence, passing
tests, and approval of something else do not count. Record it (date and what was
approved) in the document it concerns.

**Proceed without asking** on reversible work: research, disposable experiments, drafts
in Proposed or Draft status, documentation fixes, tests, and routine maintenance.

## Honesty and uncertainty

- Never invent benchmark results, test outcomes, sources, or research findings. Never
  imply that something ran when it did not.
- Label technical claims by what they are: **Fact** (cited), **Verified** (reproduced
  here, with evidence linked), **Hypothesis**, **Assumption**, or **Recommendation**.
  Prose needs labels only where a reader could mistake one for another.
- Report failures and skipped steps plainly, with the actual output.
- When uncertain, in this order: check the repository; check primary sources; run a small
  experiment; then ask the owner if it is their decision. If work can continue, record
  the open question and continue.
- **Ask the owner for real example files** (charts, song folders, setlists, YARG files, and
  so on) when primary sources do not settle how a format looks in practice. Do not guess
  or rely on unverified online sources. Handle them as the
  [source policy](docs/research/sources.md#owner-provided-samples) describes.
- Put unanswered technical questions in the
  [research backlog](docs/research/research-backlog.md), not in code comments.

## Testing

Behavior changes come with automated tests where practical, and bug fixes with a
regression test. Performance claims need recorded measurements. A successful build is not
evidence that a feature works. See the [strategy](docs/testing/strategy.md).

## Licensing and provenance

Reading other projects to learn how a format behaves is fine; record the source.
Copying or closely translating their code needs the review in the
[licensing policy](docs/licensing/policy.md) and approval under G4 and G9. The project
is licensed under GPL-3.0-or-later ([ADR-0016](docs/decisions/0016-project-license.md)), so every dependency must be compatible with it.

## Definition of Done

Work is done when it meets the [Definition of Done](docs/development/definition-of-done.md):
acceptance criteria demonstrated, relevant checks run and reported, docs current,
deviations disclosed, and required approvals recorded.

## Commands

| Purpose | Command |
| --- | --- |
| Install packages, including those of spikes | `pnpm install` |
| **Run every check,** as [CI](docs/development/automation.md) does | `pnpm run verify` |
| Validate documentation links and structure | `node scripts/check-docs.mjs` |
| Check format, style, and likely mistakes in all code except spikes, or fix what can be fixed | `pnpm run check:style`, `pnpm run fix:style` |
| Check, test, build, and smoke test the [feasibility application](feasibility/README.md) | `pnpm run verify` in `feasibility/` |

**Use pnpm for npm packages, never npm, npx, or Yarn** (owner's decision, 2026-12-25). Run package tools with
`pnpm exec` or `pnpm <script>`. The repository is one pnpm workspace with one lockfile, `pnpm-lock.yaml`. Install scripts
stay off unless they are approved in `pnpm-workspace.yaml`.

There is no build or test command for `src/` yet, because it holds no code. What is chosen so far is in the
[decision index](docs/decisions/README.md). Add commands here when they exist.
