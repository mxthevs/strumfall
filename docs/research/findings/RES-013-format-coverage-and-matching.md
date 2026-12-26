# RES-013: Covering whole formats, and matching songs

- **Status:** Complete
- **Questions:** RQ-040, RQ-041
- **Date:** 2026-12-25
- **Confidence:** High for what the samples contain and what our experimental reader does. Medium for the list of features,
  because `.chart` has no official specification. Low for matching songs, because only six groups were available.

## Summary

**The samples do not cover the whole formats.** Several documented features never appear in them, so we need synthetic charts.
Our experimental reader also skips features that do appear. The one that affects ordinary play is Guitar Hero's star power, which can
differ between difficulties.

**Duplicates are easy to find reliably, and grouping looks practical.** Identical chart files can be found by a hash. In the
samples, songs with the same artist and title always had the same length too.

## Research question

What must the format adapters handle to cover 100% of each format, and what is missing from our samples? How can the library
recognize duplicates and several charts of one song? This informs FR-015, FR-018, FR-107, and FR-108.

## Scope

`.chart`, MIDI, `song.ini`, and `.sng`, for string instruments and timing. "The whole format" means everything in the community
documentation [S1] and the `.sng` specification [S2], because `.chart` and `song.ini` have no official specification. Features for
other instruments must be recognized and reported now, and get their own list when they become playable (FR-024).

## Findings

Counts come from [SPK-002](../../../prototypes/SPK-002-corpus-survey/README.md). "Reader" is the experiment in
[SPK-007](../../../prototypes/SPK-007-chart-model/README.md), which will not become the product.

### In the samples, but skipped by the reader

| Feature | Format | Seen in |
| --- | --- | --- |
| Star power for each difficulty (notes 67, 79, 91) | MIDI, Guitar Hero 1 and 2 | 22 guitar tracks; 4 of them have no note 116 |
| Face-off phrases (notes 105, 106, and their per-difficulty versions) | MIDI, Guitar Hero 1 and 2 | 18 Guitar Hero songs, 1 Frets on Fire song |
| Trill lane (note 127) | MIDI | 1 `.sng` song |
| End marker | Both | Most Guitar Hero songs, some others |
| Lyrics | Both | Community and `.sng` songs |

The lower difficulties do not always repeat the general star power: in 18 of 66 comparisons the phrases were different.

### Documented, but absent from the samples

| Feature | Format |
| --- | --- |
| `Offset` other than zero, and the old `HoPo` value | `.chart` |
| Face-off and battle phrases (`S 0`, `S 1`, `S 3` to `S 5`) | `.chart` |
| Several `.chart` files in one folder, marked `[Y]` or `[N]` | `.chart` |
| Tremolo lane (126) and big ending (120 to 124) on string parts | MIDI |
| "Big note" marker (110) | MIDI, Guitar Hero 2 |
| `PART RHYTHM` track | MIDI |
| Notes 1 to 10 ticks apart that older games joined into a chord | MIDI |
| Format 0 files, and time-code resolution | MIDI |
| `hopofreq`, `sustain_cutoff_threshold`, `star_power_note`, and `multiplier_note = 103` | `song.ini` |
| WAV or other audio types | All |
| Files in subfolders | `.sng` |

### How complete coverage is proven

1. Every feature gets a small synthetic chart whose expected result comes from the documentation, under the
   [fixture rules](../../testing/test-fixtures.md).
2. Where YARG supports the feature, its result is compared too.
3. The [compatibility matrix](../../testing/compatibility-matrix.md#by-feature) has a row for each feature and stays Unverified until
   both exist.

Reading a feature is separate from playing it. Face-off phrases, for example, need a second player, so they are read and reported, not
played.

**Result, 2026-12-26** ([SPK-023](../../../prototypes/SPK-023-format-coverage/README.md)): the experimental reader gives the documented result for all 88 synthetic charts. Nine rare cases differ from YARG and need a decision in the
specification of the adapters. No feature needs a change of the chart model.

### Duplicates and groups

| How songs were compared (136 songs) | Matches |
| --- | --- |
| Identical chart file | None |
| Same artist and title | 5 groups, 14 songs |
| The same, ignoring case, accents, and punctuation | The same 5 groups |
| The same, also ignoring text in brackets | 6 groups, 17 songs |

In all six groups the songs also had equal lengths. YARG identifies duplicates by a hash of the chart, keeps every copy, and marks all
but one as duplicates [S3].

### How YARG scans

YARG scans on another thread, but shows a full loading screen and turns menu input off until it finishes [S4], [S5]. At startup it does a
quick scan that uses its saved list [S4]. The owner's recollection was right: players of these games are used to waiting.

## Alternatives

| How to clean exact duplicates | For | Against |
| --- | --- | --- |
| **A. Hide extra copies from the setlist** | Nothing is lost; works with read-only access | The files still use disk space |
| B. Delete the extra files | Frees space | Needs write access to the player's music; a mistake cannot be undone |

The owner chose option A on 2026-12-25 (NFR-308).

## Unanswered questions

- Do the grouping rules hold in larger libraries, with live versions and covers? Test them when a larger library is available.

## Recommendation

- **Duplicates:** option A. If the chart and audio are identical, keep one automatically. If only the chart is, ask which to keep.
- **Groups:** same artist and title, ignoring case, accents, and punctuation, with lengths within two seconds. Keep the difference when a
  title has text in brackets, such as "(Live)". The two seconds are an assumption.
- **Star power:** use the general phrases (116) when present; otherwise use those of the difficulty being played.
  Added 2026-12-26: the Expert marker of that set is note 103, so this agrees with RES-007. The full order is proposed in
  [ADR-0007](../../decisions/0007-chart-compatibility.md).
- **Scanning:** blocking the menu is acceptable, with progress and a way to cancel. Reading in a worker is still worth it, so progress
  keeps moving ([RES-009](RES-009-storage-and-workers.md)).

## Sources

No code was copied from any project.

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [Guitar game chart formats](https://github.com/TheNathannator/GuitarGame_ChartFormats/tree/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs) | Secondary | `3d36405` | 2026-12-25 | List of features |
| S2 | [SngFileFormat](https://github.com/mdsitton/SngFileFormat/blob/668379942a3790c1b47ddf56b71eb3a7ada449c2/README.md) | Primary | `6683799` | 2026-12-25 | Container |
| S3 | [YARG.Core, `CacheHandler.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Song/Cache/CacheHandler.cs) | Primary | `6450892` | 2026-12-25 | Duplicates |
| S4 | [YARG, `SongContainer.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Song/SongContainer.cs) | Primary | `f5bfbe6` | 2026-12-25 | Scan on another thread, quick scan |
| S5 | [YARG, `LoadingScreen.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Persistent/LoadingScreen.cs) | Primary | `f5bfbe6` | 2026-12-25 | Loading screen, menu input |
