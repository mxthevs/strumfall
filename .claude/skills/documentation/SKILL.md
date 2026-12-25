---
name: documentation
description: Write, update, or audit project documentation so it stays accurate, consistent, and free of duplication. Use when a change affects docs, when documents disagree, or before closing a milestone.
---

# Documentation

**Purpose:** keep documentation correct and useful.

**Use when** a change affects documented behavior, a new document seems needed, documents
conflict, or a milestone is about to close.

**Inputs:** the change or question, and the map in `docs/README.md`.

## Workflow

1. Find every document that mentions the subject by searching for its terms and IDs.
2. Identify the canonical one from `docs/README.md`. Edit there, and turn copies elsewhere
   into links.
3. Check each claim against its source: code, an Accepted ADR, a finding, or a recorded
   owner decision. Correct, label, or remove unsupported claims.
4. Resolve contradictions by authority: AGENTS.md; then recorded owner decisions and
   Accepted ADRs; then Confirmed requirements; then approved specs; then other documents.
   If the conflict is a real open choice, ask the owner.
5. Update statuses, dates, indexes, and cross-links. Preserve existing IDs.
6. Remove stale content. Git keeps the history.
7. Run `node scripts/check-docs.mjs`.

For a milestone audit, repeat steps 3 to 6 for every document in the map.

**Outputs:** updated documents and a short list of contradictions found and how each was
resolved.

## Quality checks

- Each fact has one canonical home.
- Nothing planned is described as existing, and nothing Proposed as decided.
- New documents have a clear reader and appear in the map.
- The text is concise English and uses glossary terms.

**Complete when** the affected documents agree with each other and with reality, and the
check passes.
