---
paths:
  - "src/**"
  - "prototypes/**"
  - "docs/architecture/**"
  - "docs/decisions/**"
---

# Architecture rules

Responsibilities are in `docs/architecture/system-overview.md`. Folders, allowed imports, and which
folders are free of browser interfaces are in `docs/decisions/0005-component-boundaries.md`. The folder
`shared`, and what may enter it, is in `docs/decisions/0018-shared-folder.md`.

## Boundaries

- Only `app` connects domains. Import between other folders only as the ADR-0005 table allows.
  Every folder may import `shared`, which imports nothing.
- Format-specific parsing stays inside a chart format adapter. If gameplay or rendering
  needs to know the source format, the domain model is missing something: fix that.
- Gameplay simulation does not depend on rendering, UI, or browser APIs, so that it can be
  tested without a browser. Rendering reads simulation state and never changes it.
- Song time comes from the audio side. Do not derive it from accumulated frame deltas.
- File access and persistence sit behind the library side. Other parts do not touch file
  handles.
- No circular dependencies between domains.
- Production code never imports from `prototypes/`.

## Decisions

- A choice that crosses domain boundaries, is costly to reverse, or constrains other work
  needs an ADR. The criteria are in `docs/decisions/README.md`.
- Before changing a boundary, read the ADRs that cover it. If the code should differ from
  an Accepted ADR, propose a superseding ADR first.
- Do not present a technology as chosen unless an Accepted ADR says so.

## Abstraction

- Do not build interfaces with a single hypothetical future implementation.
- In per-frame and audio-scheduling code, avoid allocation and prefer plain data. Justify
  other optimizations with a profile.
