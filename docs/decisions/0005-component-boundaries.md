# ADR-0005: One package, with a folder per domain and checked imports

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner
- **Supersedes / superseded by:** None. [ADR-0018](0018-shared-folder.md) adds the folder `shared` to the table

## Context

The [system overview](../architecture/system-overview.md) names ten conceptual domains. Before code exists, we must decide which of them
become real boundaries, what each may use, and what enforces that.

## Decision drivers

- NFR-605: game logic runs and is tested without a browser or renderer.
- NFR-601, FR-106: a new format changes neither gameplay nor rendering.
- NFR-203: one source of song time.
- NFR-207: import work can run in a worker, so its code must not depend on the page.
- Simple first ([AGENTS.md](../../AGENTS.md#how-we-work)).

## Considered options

### A. One package, a folder per domain, imports checked by a tool

Little setup, and moving a border is a normal change. The borders exist only as long as the check runs.

### B. One pnpm package per domain

Each package declares what it uses, so a missing declaration is an error. It adds about ten package files and more configuration, for code
with one application and nobody else using the parts. Borders become harder to move while we still learn where they belong.

### C. Folders by feature, such as `song-list` and `play`

Everything about a screen sits together. Chart reading, timing, and rules serve several features, so they would still need shared folders,
and the rule "no browser in game logic" would have no clear place.

## Decision

Use one package with these folders in `src/`. "Pure" means no page, audio, graphics, or storage interfaces. Standard features that
also exist in Node.js, such as `TextDecoder`, are allowed.

| Folder | Holds | Pure | May import |
| --- | --- | --- | --- |
| `chart` | The [chart model](0006-chart-model.md) and the conversion between ticks and seconds | Yes | Nothing |
| `formats` | One adapter per format, and the `.sng` reader | Yes | `chart` |
| `gameplay` | Hits, sustains, combo, score, star power, rock meter | Yes | `chart` |
| `settings` | Preferences, bindings, and calibration values, with their defaults | Yes | Nothing |
| `storage` | File access, permissions, and saved data | No | Nothing |
| `library` | Discovery, metadata, duplicates, index, setlist | No | `chart`, `formats`, `storage` |
| `audio` | Decoding, playback, and song time | No | Nothing |
| `input` | Devices turned into timestamped actions | No | `settings` |
| `rendering` | Highway, effects, and HUD | No | `chart`, `gameplay` (reading only), `settings` |
| `ui` | Menus, with Preact ([ADR-0003](0003-preact-for-menus.md)) | No | `library`, `settings` |
| `app` | Starts everything, runs the frame loop, and passes data between the others | No | All |

Further rules:

- **Only `app` connects domains.** For example, it hands song time from `audio` to `gameplay` and `rendering` as a plain number.
- **`formats` receives bytes, never files.** The `.sng` reader gets a function that reads a range, so audio stays unread until needed.
- **Two checks enforce this in every build:** an import rule for the last column, and type checking of the pure folders without
  the browser's type definitions.

## Rationale

A gives the same guarantees as B at a lower cost, as long as both checks run automatically. If parts are ever reused elsewhere, a folder with
clean imports is easy to turn into a package.

## Consequences

- **Positive:** rules, adapters, and timing run in Node.js tests and in workers without changes.
- **Negative:** `app` must pass data along that direct imports would reach sooner.
- **Revisit if:** `app` collects game rules, or a second application needs the parts.

## Supporting evidence

[SPK-007](../../prototypes/SPK-007-chart-model/README.md) read real charts in Node.js without a browser.
[SPK-008](../../prototypes/SPK-008-whole-game/README.md) joined files, audio, graphics, and input on one page.

[SPK-025](../../prototypes/SPK-025-tool-skeleton/README.md): the two checks caught all 89 forbidden imports between folders, and browser features in each pure folder.

## References

The system overview and `.claude/rules/architecture.md` follow this table. The tool for the import rule belongs to
[ADR-0009](0009-biome.md).
