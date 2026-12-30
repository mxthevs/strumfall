# Compatibility matrix

**Nothing here has been compared with the games themselves.** The readers exist ([SPEC-006](../specifications/features/SPEC-006-chart-formats.md)), but nothing in the game plays a chart yet.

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

FR-108 requires a row for every documented feature of each format.

**State of every row:** file format and semantics are **Partial**, and gameplay is **Unverified**.

- **Evidence:** a synthetic chart for each row, whose expected result was written by hand from the documentation
  ([cases](../../tests/formats/cases.ts), [`.sng`](../../tests/formats/sng.test.ts)). For most rows, [SPK-023](../../prototypes/SPK-023-format-coverage/README.md#results) also compared
  an earlier reader with YARG.
- **What is missing for Verified:** a comparison with each game.

What the game does with a feature: **used** (it is in the chart), **reported** (it is on the list of what was not used), or **refused** (the player reads why).

### Files

| Feature | `.chart` | MIDI |
| --- | --- | --- |
| Which of several files counts | `notes.chart`, then `[Y]` or `[F]`, then any other | `notes.mid`, then `notes.midi`. Before `.chart` |
| UTF-8, UTF-16, and the encoding of older Windows programs | Used | Used |
| Resolution | Used. If it is missing: 192, reported | Ticks in a beat are used. Video frames are refused |
| Format 0 and 1; format 2 | | Used; refused |
| Running status, also after other events | | Used |
| Events out of order, sections written twice | Used | |
| Cut off, or damaged as a whole | Refused | Refused |
| Single damaged lines or values | Left out, reported | Left out, reported |

### Timing and song

| Feature | `.chart` | MIDI |
| --- | --- | --- |
| Tempo and time signature | Used | Used from the first track. Elsewhere reported |
| Tempo anchors | Left out: only editors need them | |
| Audio offset | `Offset` | Only in `song.ini` |
| Sections (`section`, `prc`) | Used | Used |
| End marker | Reported | Reported |
| Lyrics | Reported | Reported as vocals, or as other events |

### Guitar and bass

| Feature | `.chart` | MIDI |
| --- | --- | --- |
| Lead, co-op, rhythm, bass, in four difficulties | Used | Used |
| Track of Guitar Hero 1 (`T1 GEMS`) | | Used |
| FoFiX's own names (`Click`, `Midi Out`, `PART LEAD`) | | Used if there is no other lead |
| Several tracks for one part | They continue each other | The first counts, reported |
| Old bass section (`SingleBass`) | Reported | |
| Five frets, chords, frets of different lengths, extended sustains | Used | Used |
| Open notes | Used (`N 7`) | Used: by marker, or by note with `ENHANCED_OPENS` |
| Natural hammer-ons | Used, 65 of 192 ticks | Used, a third of a beat and one tick |
| Forced notes | Used: one flag flips the type | Used: separate notes for hammer-on and strum |
| Taps | Used (`N 6`) | Used: by marker, or by note 104 |
| Short sustains | Kept | Cut below a third of a beat |
| Notes 1 to 10 ticks apart | Kept apart | Kept apart, reported |
| Star power | Used (`S 2`) | Used: note 116, or the notes of each difficulty |
| Solo | Used, with the note at its end | Used, if 116 marks star power |
| Trill and tremolo lanes | Not in the format | Used for the difficulties of their velocity. Reported until gameplay uses them |
| Big ending | Not in the format | Used with `[coda]`. Reported until gameplay uses it |
| Face-off and battle phrases | Reported | Reported |
| Hand positions, big notes, animations, practice sounds | Reported | Reported |
| Other text events and markers | Reported | Reported |
| Drums, keys, vocals, six frets, pro instruments | Reported | Reported |

### `song.ini`

| Feature | What the game does |
| --- | --- |
| `delay` | Used. It wins over `Offset` |
| `hopo_frequency`, `eighthnote_hopo`, `hopofreq` | Used, in this order |
| `sustain_cutoff_threshold` | Used |
| `multiplier_note`, `star_power_note` | Used if it is 103 or 116 |
| `-1` for a number that is not set | As if it were missing. Only `delay` can be negative |
| `end_events` | Reported |
| `HoPo` in `[Song]` of a `.chart` | Reported |
| Title, artist, and everything else that does not change the notes | Belongs to the library |

### `.sng`

| Feature | What the game does |
| --- | --- |
| Values, files, and folders inside | Used. Only a file at the top can be the chart |
| Audio inside | Read in parts, when it is asked for |
| Another version, cut off, damaged | Refused |
