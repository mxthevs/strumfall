# Scope

Changing this document needs owner approval (gate G6).

## Included

- A client-side game for desktop browsers.
- Import, indexing, and management of user-provided content.
- Charts for the games listed in [requirements.md](requirements.md#compatibility-requirements).
- Synchronized playback, input, hit detection, scoring, and gameplay mechanics.
- High-quality, customizable visuals.
- Local storage of preferences and library data.
- Synthetic fixtures for testing.

## Excluded

| Exclusion | Reason |
| --- | --- |
| Songs, audio, MIDI, charts, or song libraries supplied by the project | User-provided content only |
| Links to, or automated downloads of, copyrighted content | Follows from the same principle |
| Application backend, cloud library, or remote processing | Local-first |
| Accounts and authentication | Local-first |
| Telemetry and analytics | Privacy |
| Mobile and touch support | Desktop only |

Static hosting of the application's own files is not a backend. How the files are served is
an open question (RQ-034).

## Later

Decided by the owner on 2026-12-25: the game starts with string instruments (FR-024). Drums, keys,
vocals, and other instruments may follow. Until then, charts containing them must still load, and the
other parts must stay playable. Six-fret and pro guitar are assumed to belong here too, because the
owner named string instruments without mentioning those variants.

## Not planned, pending the owner's view

The brief does not mention these. They are treated as out of scope until the owner decides:

- Chart editing or authoring.
- Online multiplayer and leaderboards. Both would conflict with the no-backend constraint.
- Local multiplayer.
- Circumventing encryption or copy protection on commercial game files.
