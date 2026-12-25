# Compatibility matrix

**Nothing here has been verified.** No importer exists yet.

## What the columns mean

| Column | Question |
| --- | --- |
| **File format** | Can we read the file without errors? |
| **Semantics** | Do we interpret notes, timing, and special events as the source game does? |
| **Gameplay** | Does playing it behave as a player of that game expects? |

Each column depends on the one before it. Reading a file says nothing about interpreting it
correctly.

## Statuses

- **Unverified:** no evidence yet.
- **Partial:** evidence shows some cases work; limitations are linked.
- **Verified:** evidence is linked, with the reference game version and date.
- **Unsupported:** deliberately not supported; the reason is linked.

Any status other than Unverified needs linked evidence.

## By game

| Source game | File format | Semantics | Gameplay | Evidence |
| --- | --- | --- | --- | --- |
| Clone Hero | Unverified | Unverified | Unverified | None |
| YARG | Unverified | Unverified | Unverified | None |
| Frets on Fire | Unverified | Unverified | Unverified | None |
| FoFiX | Unverified | Unverified | Unverified | None |

Guitar Hero and Rock Band are not rows, because their charts reach players converted for these games. The accepted file types are in
[requirements](../vision/requirements.md#compatibility-requirements).

## By feature

FR-108 requires a row for every documented feature of each format. The rows are added with the format adapters. The features that need
extra attention are listed in [RES-013](../research/findings/RES-013-format-coverage-and-matching.md#findings).
