---
name: research
description: Investigate a technical question and produce a sourced finding. Use for research backlog items, comparing technologies, checking browser or format behavior, or gathering evidence for an ADR or spec.
---

# Research

**Purpose:** answer a technical question with evidence that someone else can check.

**Use when** a decision or spec depends on something not yet established. For a fact you can
confirm in one lookup, cite the source where you need it and skip this process.

**Inputs:** a question, preferably an `RQ` item from `docs/research/research-backlog.md`,
and the decision it informs.

## Workflow

1. Find or add the backlog item. Restate the question so that it has a checkable answer.
   Set its status to In progress.
2. Bound the scope: what is excluded, and what evidence would be enough to stop.
3. Read existing findings and ADRs on the topic.
4. Collect sources according to `docs/research/sources.md`, primary ones first. For source
   code, record the commit. Look for evidence against your expected answer too.
5. If the question is about real files and primary sources do not settle it, ask the owner
   for examples. Say which kinds and what you need to learn from them. Follow the sample
   rules in `docs/research/sources.md`.
6. If sources conflict or cannot settle the question, propose a spike (see
   `prototypes/README.md`) instead of guessing.
7. Copy `docs/research/findings/template.md` to `docs/research/findings/RES-NNN-slug.md`
   and write the finding.
8. Compare realistic alternatives against the project's requirements by ID.
9. Assign a confidence level and list what remains unanswered.
10. Recommend only if the evidence supports it. "No recommendation yet" is valid.
11. Update the backlog status and link the finding. Add new questions as new items.

**Outputs:** one finding containing the question, scope, sources, findings, alternatives,
confidence, unanswered questions, and a recommendation when justified; an updated backlog.

## Quality checks

- Every factual claim has a source or reproducible evidence, and you opened every source
  you cite.
- Facts, hypotheses, and recommendations are distinguishable.
- Browser support and version claims carry dates.
- No measurement appears that was not taken.

**Complete when** the question is answered at the stated confidence, or the finding says
precisely why it cannot be and what would answer it. A finding does not make a decision;
use the `adr` skill for that.
