---
paths:
  - "docs/**"
  - "**/README.md"
  - "AGENTS.md"
  - "CLAUDE.md"
  - "CONTRIBUTING.md"
  - "src/**"
---

# Documentation rules

- Documentation is part of the change. If behavior, a requirement, a boundary, or a command
  changes, update the affected documents in the same change.
- State each fact in one canonical place and link to it. The map is in `docs/README.md`.
- Link both ways: a spec names its requirements and ADRs, an ADR names its evidence, and
  a finding names its backlog question.
- Do not renumber or reuse IDs (FR, NFR, RQ, RES, ADR, SPK, SPEC). Mark retired items as
  retired.
- Write for the reader who needs to act: conclusion first, no filler, no empty headings.
  Use "TBD" plus what will resolve it when something is genuinely unknown.
- Create a new document only if no existing one fits, and add it to `docs/README.md`.
- Record status changes and owner approvals with dates in the document itself.
- Run `node scripts/check-docs.mjs` after editing and fix what it reports.
