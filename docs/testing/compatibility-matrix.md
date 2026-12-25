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

Guitar Hero and Rock Band are not rows yet. Their charts reach users in converted or packaged
forms, and RQ-008 will decide which ones we test.

## By feature

Research will add format-specific rows (RQ-001 to RQ-006). Features to track at a minimum:
tempo changes, time signatures, sections, sustains, chords, open notes, HOPO, tap notes, star
power, instruments, difficulties, audio stems, and offsets.
