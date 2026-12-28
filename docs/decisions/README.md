# Architecture Decision Records

ADRs preserve why a significant decision was made, so that nobody has to guess later or
argue it again without new evidence.

## When an ADR is required

Write one when a decision does at least one of the following:

- Selects a technology, framework, or substantial dependency.
- Sets or changes a boundary between domains, or the domain model's contract.
- Affects a quality attribute such as timing, performance, or privacy across features.
- Is costly to reverse.
- Affects licensing.

Local implementation choices that are easy to change do not need one.

## Proposing

1. Gather evidence as [findings](../research/findings/README.md) or
   [spikes](../../prototypes/README.md).
2. Copy the [template](adr-template.md) to `NNNN-short-slug.md`, using the next unused
   number.
3. Set the status to Proposed, add it to the index, and ask the owner for approval.

## Approving

Only the owner can accept or reject an ADR (gate G2). Record the date and approver in it.

If a decision depends on something only an experiment can show, such as frame rate or
synchronization, it normally stays **Proposed** until that evidence exists. It can still
guide spikes in the meantime. The owner may accept earlier, in which case the ADR lists the
unverified assumption and what would reopen the decision.

## Statuses

| Status | Meaning |
| --- | --- |
| Proposed | Under consideration; not binding |
| Accepted | Approved by the owner; binding |
| Rejected | Considered and declined; kept for its reasoning |
| Superseded | Replaced by a newer ADR, linked both ways |
| Deprecated | No longer applies, and nothing replaces it |

## Superseding

Do not rewrite the reasoning of an Accepted ADR. Write a new one that explains what changed.
When it is accepted, mark the old one Superseded and link the two. Typo and link fixes are
fine at any time.

## Index

| ADR | Title | Status | Date |
| --- | --- | --- | --- |
| [ADR-0001](0001-typescript.md) | Write the game in TypeScript | Accepted | 2026-12-26 |
| [ADR-0002](0002-vite.md) | Build and serve development code with Vite | Accepted | 2026-12-26 |
| [ADR-0003](0003-preact-for-menus.md) | Build menus and settings with Preact | Accepted | 2026-12-26 |
| [ADR-0004](0004-kebab-case-file-names.md) | Name files in kebab-case | Accepted | 2026-12-26 |
| [ADR-0005](0005-component-boundaries.md) | One package, with a folder per domain and checked imports | Accepted | 2026-12-26 |
| [ADR-0006](0006-chart-model.md) | One chart model with every format rule already applied | Accepted | 2026-12-26 |
| [ADR-0007](0007-chart-compatibility.md) | Read each format by its own rules, with Clone Hero as the tie-breaker | Accepted | 2026-12-26 |
| [ADR-0008](0008-test-tools.md) | Test with Vitest, Playwright, and our own measuring tool | Accepted | 2026-12-26 |
| [ADR-0009](0009-biome.md) | Format and lint with Biome | Accepted | 2026-12-26 |
| [ADR-0010](0010-audio-playback.md) | Decode audio in pieces and play it in an audio worklet | Accepted | 2026-12-26 |
| [ADR-0011](0011-song-clock.md) | Let the audio clock decide song time, smoothed and calibrated by the player | Accepted | 2026-12-26 |
| [ADR-0012](0012-input.md) | Turn every device into the same timestamped actions | Accepted | 2026-12-26 |
| [ADR-0013](0013-library-access.md) | Remember the music folder in Chromium, and select it again elsewhere | Accepted | 2026-12-26 |
| [ADR-0014](0014-local-storage.md) | Keep all saved data in IndexedDB, one record per song | Accepted | 2026-12-26 |
| [ADR-0015](0015-serving-and-privacy.md) | Serve static files with headers that block uploads | Accepted | 2026-12-26 |
| [ADR-0016](0016-project-license.md) | License the project under GPL-3.0 or later | Accepted | 2026-12-26 |
| [ADR-0017](0017-rendering.md) | Draw the game with Three.js on WebGL 2, at a resolution that adapts to the computer | Accepted | 2026-12-26 |
| [ADR-0018](0018-shared-folder.md) | Keep helpers that know nothing about the game in `src/shared` | Proposed | 2026-12-28 |
