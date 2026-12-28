@AGENTS.md

# Claude Code

AGENTS.md, imported above, is the canonical project guidance. This file adds only what is
specific to Claude Code.

## Rules

Files in `.claude/rules/` load automatically. `general.md` and `licensing.md` always
apply. `architecture.md`, `documentation.md`, `production-code.md`, and `testing.md` load when you open a
matching file, so read them yourself if you are planning such work without opening one.

## Skills

Use the matching project skill instead of improvising the process:

| Work | Skill |
| --- | --- |
| Answer a technical question | `research` |
| Record or change a significant decision | `adr` |
| Define a feature before building it | `spec` |
| Build an approved specification | `implementation` |
| Design, write, or run tests, spikes, and measurements | `testing` |
| Write, reorganize, or audit documentation | `documentation` |

Usual order for a feature: `research` (if there are open questions), `adr` (if a decision
is needed), `spec`, owner approval, `implementation` with `testing`, code review, owner
validation.

For code review, use Claude Code's bundled `/code-review`. Run it at `medium` or higher, which
also checks changes against these project instructions. Do not create a project skill with
that name, because it would replace the bundled one.

## Working here

- Start by checking the current phase in `docs/development/milestones.md`. Do not do work
  that belongs to a later phase.
- Use plan mode for changes that span several components or documents.
- When you reach an approval gate, finish the reversible work, then ask once with the full
  approval request. Do not continue past the gate.
- Update affected documentation in the same change, then run
  `node scripts/check-docs.mjs`.
- Commit finished topics on work branches, following the
  [commit rules](docs/development/workflow.md#commits). Do not push, merge into `main`, or publish unless the owner
  asks.
