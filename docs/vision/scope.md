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

## Not planned, pending the owner's view

The brief does not mention these. They are treated as out of scope until the owner decides:

- Chart editing or authoring.
- Online multiplayer and leaderboards. Both would conflict with the no-backend constraint.
- Local multiplayer.
- Circumventing encryption or copy protection on commercial game files.
- Vocals, and drums or keys gameplay. Charts may contain these parts; which instruments are
  playable, and when, needs a decision.
