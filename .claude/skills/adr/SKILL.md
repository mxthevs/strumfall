---
name: adr
description: Create or maintain an Architecture Decision Record. Use when a significant or costly-to-reverse technical decision must be proposed, approved, superseded, or deprecated.
---

# ADR

**Purpose:** record a significant decision, its reasons, and its evidence.

**Use when** a choice meets the criteria in `docs/decisions/README.md`, or an existing ADR
no longer holds. Do not use it for choices that are easy to change later.

**Inputs:** the problem, affected requirement IDs, and supporting findings or spikes. If the
evidence is missing, run the `research` skill first.

## Workflow

1. Check `docs/decisions/` for an ADR that already covers the topic.
2. Copy `docs/decisions/adr-template.md` to `docs/decisions/NNNN-slug.md` with the next
   unused number and status **Proposed**.
3. Write the context and the decision drivers, citing requirement IDs.
4. Describe at least two real options, including "do nothing" or "defer" when plausible.
   Give each its strongest honest case.
5. State the decision and why it wins on the drivers. Include negative consequences and
   what would make us revisit it.
6. Link the evidence. Label anything unproven and name the spike that would test it.
7. Add the ADR to the index in `docs/decisions/README.md`.
8. Present an approval request in the form AGENTS.md requires, then stop.
9. After the owner's explicit answer, record the status, date, and approver. When
   superseding, link both records to each other.
10. Update affected architecture documents and requirements.

**Outputs:** a complete ADR, an updated index, and an approval request.

## Quality checks

- The status is **Proposed** unless the owner explicitly approved this decision.
- The rationale follows from the drivers and evidence, not from popularity.
- One decision per record.
- An Accepted ADR's reasoning is not rewritten; it is superseded.

**Complete when** the ADR is Proposed and presented, or the owner's decision is recorded
and dependent documents agree with it.
