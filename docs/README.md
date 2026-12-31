# Documentation map

Each topic has one canonical document. Update it there and link to it from elsewhere.
Agent and contributor instructions live in [AGENTS.md](../AGENTS.md).

## Vision

| Document | Canonical for |
| --- | --- |
| [project-vision.md](vision/project-vision.md) | What we are building, for whom, and why |
| [requirements.md](vision/requirements.md) | Identified requirements and their status |
| [principles.md](vision/principles.md) | Product and engineering principles |
| [scope.md](vision/scope.md) | What is included and excluded |
| [visual-direction.md](vision/visual-direction.md) | What the game should look like, and how that is decided |
| [menu-guide.md](vision/menu-guide.md) | How every menu looks and behaves |
| [glossary.md](vision/glossary.md) | Domain terminology |

## Architecture

| Document | Canonical for |
| --- | --- |
| [system-overview.md](architecture/system-overview.md) | Conceptual domains and their responsibilities |
| [quality-attributes.md](architecture/quality-attributes.md) | Quality priorities and how conflicts resolve |
| [constraints.md](architecture/constraints.md) | Fixed constraints and those needing validation |

## Research and decisions

| Document | Canonical for |
| --- | --- |
| [research-backlog.md](research/research-backlog.md) | Open research questions and priorities |
| [risk-assessment.md](research/risk-assessment.md) | What Phase 1 says about the five main risks, and what is left |
| [sources.md](research/sources.md) | Source policy and the shared source register |
| [findings/](research/findings/README.md) | How findings are written, and their index |
| [decisions/](decisions/README.md) | ADR process and index |
| [adr-template.md](decisions/adr-template.md) | ADR template |

## Specifications

| Document | Canonical for |
| --- | --- |
| [specifications/](specifications/README.md) | Specification lifecycle and relationships |
| [feature-spec.md](specifications/templates/feature-spec.md) | Specification template |
| [features/](specifications/features/README.md) | Index of feature specifications |

## Development

| Document | Canonical for |
| --- | --- |
| [workflow.md](development/workflow.md) | Development lifecycle |
| [roadmap.md](development/roadmap.md) | Phases, activities, and deliverables |
| [milestones.md](development/milestones.md) | Current status and exit criteria |
| [definition-of-ready.md](development/definition-of-ready.md) | When implementation may start |
| [definition-of-done.md](development/definition-of-done.md) | When implementation is complete |
| [code-quality.md](development/code-quality.md) | The standard for production code, and how existing code gets to `src/` |
| [automation.md](development/automation.md) | Planned checks and when each arrives |

## Testing

| Document | Canonical for |
| --- | --- |
| [strategy.md](testing/strategy.md) | Testing philosophy and levels |
| [compatibility-matrix.md](testing/compatibility-matrix.md) | Compatibility status, with evidence |
| [test-fixtures.md](testing/test-fixtures.md) | Synthetic fixture rules |
| [performance-budgets.md](testing/performance-budgets.md) | Performance metrics and thresholds |

## Licensing

| Document | Canonical for |
| --- | --- |
| [policy.md](licensing/policy.md) | Reuse, provenance, and the open license decision |
| [third-party-notices.md](licensing/third-party-notices.md) | Third-party components in use |

## Identifiers

IDs are permanent: never renumbered, never reused.

| Prefix | Meaning | Defined in |
| --- | --- | --- |
| `FR-NNN`, `NFR-NNN` | Functional and non-functional requirement | [requirements.md](vision/requirements.md) |
| `RQ-NNN` | Research question | [research-backlog.md](research/research-backlog.md) |
| `RES-NNN` | Research finding | [findings/](research/findings/README.md) |
| `ADR-NNNN` | Architecture decision | [decisions/](decisions/README.md) |
| `SPK-NNN` | Technical spike | [prototypes/](../prototypes/README.md) |
| `SPEC-NNN` | Feature specification | [features/](specifications/features/README.md) |
| `M0` to `M7` | Milestone, one per roadmap phase | [milestones.md](development/milestones.md) |
| `G1` to `G9` | Approval gate | [AGENTS.md](../AGENTS.md) |
