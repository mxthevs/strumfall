# ADR-0009: Format and lint with Biome

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner, who set the line width to 120 and, later that day, the indentation to two spaces
- **Supersedes / superseded by:** None

## Context

[ADR-0004](0004-kebab-case-file-names.md) and [ADR-0005](0005-component-boundaries.md) need a tool that enforces them. The
[automation plan](../development/automation.md) also asks for formatting and linting.

## Decision drivers

- NFR-601, NFR-605: the borders between folders are checked in every build.
- It must work with TypeScript 7 ([ADR-0001](0001-typescript.md)).
- Few packages and little configuration.

## Considered options

All facts are from [RES-014](../research/findings/RES-014-code-checks-and-safari-audio.md), where the tools were tried on deliberate violations.

### A. Biome

One package formats, lints, and checks file names and imports. It caught every violation that a linter should catch. Its rule for forgotten
promises is still in its trial group, and it judges types by its own means instead of TypeScript's.

### B. Oxlint and Oxfmt

Caught the same violations. Its rules that need types follow TypeScript 7 closely, which is its advantage. It needs two or three packages, and its
formatter is at version 0.84.

### C. ESLint, typescript-eslint, and Prettier

The largest choice of rules. typescript-eslint refuses TypeScript 7; the way around it needs TypeScript 6 installed as well and is experimental.

### D. No linter, only type checking

Nothing to install. Borders and file names would depend on review.

## Decision

Use Biome for formatting and linting:

- File names in kebab-case, with exceptions for expected conventions.
- Import rules generated from one table that matches ADR-0005, including "only `ui` imports Preact" and no circular imports.
- Forgotten promises are reported as errors, because a lost error would go unnoticed.
- Biome's default formatting, except for `lineWidth: 120` and an indentation of two spaces instead of tabs (owner's decisions).
- `.editorconfig` gives editors the same indentation and line endings, also for files that Biome does not check, and `.gitattributes` keeps LF in every
  checkout (owner's decision, 2026-12-26). Biome's own configuration stays explicit and does not read `.editorconfig`.

Known vulnerabilities and licenses are checked with pnpm's own `audit` and `licenses` commands, without another package.

## Rationale

A and B are equal on what we need most. A wins on fewer parts and on a formatter past version 1.0. Neither affects the source code, so
changing later costs a configuration and one reformatting.

## Consequences

- **Positive:** one command checks style, names, and borders.
- **Negative:** starting a worker from another folder's file is not detected by any tool tried, so review must catch it.
- **Revisit if:** Biome misses mistakes that rules with full type information would catch, or falls behind TypeScript.

## Supporting evidence

RES-014. [SPK-025](../../prototypes/SPK-025-tool-skeleton/README.md): with all checks together, 107 of 107 deliberate mistakes were noticed, and correct code passed.

## References

License: MIT or Apache-2.0. Development tool, not shipped to players.
