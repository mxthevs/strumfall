# Specifications

A specification defines what a feature must do and how we will know it works. It is required
for meaningful features, not for [trivial changes](../development/workflow.md#trivial-changes).

Create one from the [template](templates/feature-spec.md) in [features/](features/README.md)
using the `spec` skill.

## Lifecycle

| Status | Meaning | Moved by |
| --- | --- | --- |
| Draft | Being written | Author |
| In review | Ready for the owner's decision | Author |
| Approved | Implementation may start | Owner (gate G7) |
| In progress | Being implemented | Implementer |
| Implemented | Validated against its acceptance criteria | Owner |
| Superseded | Replaced; links to the replacement | Owner |

After approval, changes to scope or acceptance criteria need the owner's approval again.
Clarifications and the implementation plan do not. Record both kinds in the change log.

## Related artifacts

| Artifact | Answers | Relationship to a specification |
| --- | --- | --- |
| Requirement (`FR`, `NFR`) | What does the product need? | A spec refines one or more requirements |
| Finding (`RES`) | What is true? | Supports a spec or an ADR |
| ADR | Which significant approach, and why? | A spec complies with Accepted ADRs |
| Specification | What must this feature do? | |
| Implementation plan | In what steps will we build it? | A section of the spec, written after approval |
| Test | Does it do that? | Each acceptance criterion maps to a test or manual check |
| Milestone | Is this phase finished? | Exit criteria may require implemented specs |
