# RES-007: One chart model, and where games disagree

- **Status:** Complete for five-fret guitar and bass
- **Questions:** RQ-006, RQ-007
- **Date:** 2026-12-25
- **Confidence:** High for agreement with YARG. Medium for Clone Hero, known only from community
  documentation. Medium for Frets on Fire and FoFiX, whose code was read but not run.

## Summary

**One model is enough for five-fret charts.** A small reader for `.chart` and MIDI, written from the
documented rules, matched YARG's own parser on the position, frets, type, and length of all 286,716 notes in
133 sample songs. The formats need different rules while reading, but not different models. The games do
disagree on three things a player would notice: what note 103 means, when notes become HOPOs in Frets on
Fire, and how wide the timing window is.

## Research question

Can one model represent the target formats without losing meaning, and where do games interpret the same
data differently? This informs FR-011, FR-101 to FR-106, and the chart architecture.

## Scope

Five-fret tracks, tempo, time signatures, sections, star power, and solos. Other instruments come later
(FR-024). Scoring was not studied.

## Findings

### The model (Verified)

This was enough in [SPK-007](../../../prototypes/SPK-007-chart-model/README.md):

| Part | Holds |
| --- | --- |
| Song | Ticks per beat, tempo changes, time signatures, sections |
| Track | Instrument, difficulty, notes, star power phrases, solos |
| Note | Position in ticks, type (strum, HOPO, or tap), and a length **for each fret** |
| Phrase | Start and end, with the end excluded |

- Length must be per fret: 92 chords in the samples hold their frets for different times.
- `.chart` includes a note at the end of a solo, and MIDI does not. The reader can settle this by
  extending the `.chart` phrase by one tick.
- Exact ticks should be kept beside any time in seconds, because the rules are defined in ticks.

### Where games disagree

| Topic | Clone Hero (documented) | YARG | Frets on Fire | FoFiX |
| --- | --- | --- | --- | --- |
| Note 103 without 116 | Star power [S1] | Solo, unless `song.ini` says 103 [S2] | Not used | Star power or solo, depending on the style it assigns to the file [S5] |
| HOPO distance measured from | Start of the previous note [S1] | Start of the previous note [S3] | **End** of the previous note ([RES-002](RES-002-frets-on-fire-songs.md)) | Several modes, not studied |
| Timing window at 120 BPM | Not documented in the sources used | 70 ms each side by default [S4] | 143 ms each side; narrower in faster songs [S6] | 142 ms each side by default; narrower in faster songs [S7] |

- In the samples, the note 103 question affects three Frets on Fire songs.
- Guitar Hero 1 marks star power separately for each difficulty ([RES-003](RES-003-chart-formats.md)). Both
  our reader and YARG use one marker for all of them.

### Open notes on five frets (Fact, added 2026-12-26)

How YARG handles them (S8, S9), and how charts mark them (S1, S10):

| Topic | Behavior |
| --- | --- |
| Playing | Strummed with no fret held. Pressing any fret ends the "open" state |
| Hammer-ons and taps | Possible like on other notes, for example when all frets are released after a fretted note. Taps look the same as hammer-ons |
| Chords | An open note can sound together with frets. The player holds exactly those frets, and lower frets may not stay down |
| Sustains | Possible. An open sustain can continue while other notes are fretted above it |
| Display | A bar across the neck with its own sustain shape. A hit plays the effect on all frets, and none counts as pressed. In Clone Hero, a hit also lifts all frets and turns their centers yellow (owner's observation, 2026-12-26) |
| Marking in `.chart` | Note number 7 |
| Marking in MIDI | A SysEx phrase that turns every note in it into an open note, or the note below green if the track has the `ENHANCED_OPENS` text event |

### Hitting notes on five frets (Fact, added 2026-12-26)

How YARG decides with its default settings (S4, S8, S11, S12), read to learn the behavior. It describes YARG only. Clone Hero's rules are not documented in the sources used.

| Topic | Behavior |
| --- | --- |
| Timing window | 140 ms in total, divided evenly: 70 ms before and 70 ms after the note |
| Single note | Its fret is the highest one held. Lower frets may stay down |
| Strummed chord | Exactly its frets |
| HOPO or tap chord | Its frets, and lower frets below the chord may stay down |
| HOPO without a strum | Only as the next note, and only with a combo above zero, or as the first note of the chart |
| Tap without a strum | As the next note, also without a combo |
| Both without a strum | The frets must have changed since the last note was hit or missed, no earlier than 70 ms before the note. After a strummed note, frets that are already down count too |
| Strum with the wrong frets | Waits 50 ms for the right ones, or 25 ms if the next note is not in its window yet. Then it is a wrong strum. A second strum while waiting makes the first one wrong at once |
| Strum right after a HOPO or tap was hit without one | Forgiven once within 80 ms |
| Wrong strum | Ends the combo. It has no effect before the first note was hit or missed, or after the last one |
| Skipping notes | With a combo, a strum hits only the next note. At zero, a strum or tap can hit a later note inside its window, and the notes before it are missed. A HOPO never skips |
| Wrong fret without a strum | Blocks the next HOPO or tap from being hit without a strum ("ghosting") |
| Combo | A chord counts once |
| Sustain | Begins only when its note is hit, so a missed one never begins. When its frets are let go, it ends after 25 ms, and pressing them again later does not bring it back |

The sustain rule was added on 2026-12-27 from S4, S8, and `BaseEngine.Generic.cs` beside S12. The owner expects the same of Strumfall for a missed note: pressing its fret in the middle of the sustain does not resume it. Whether a sustain that was hit and
then let go should also be lost is for the gameplay specification.

### Sustains while playing

**Fact, added on 2026-12-31** from S8 and [`BaseEngine.Generic.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Engine/BaseEngine.Generic.cs), read to learn the behavior. It describes YARG only:

- **Which frets keep it:** a single note needs its fret, and lower ones may be down. A chord with equal lengths is checked as when it was hit. In a chord with different lengths, each fret has its own sustain. An open note needs that no fret is down.
- **Under a following note,** the frets of the sustain are taken out before the new note is checked, and it needs only its own frets. An open one then goes on whatever is pressed. The full set of held frets is tried second. A new note on the same fret ends the sustain. A remark in the code says that such a note may not be hittable yet.
- **Letting go** starts a short wait, in which the right frets keep the sustain. After it, the sustain does not come back.
- **A wrong strum** calls a function that ends all sustains. Its body was not in the part that could be read. **A missed note** does not touch them in the parts that were read.
- **Close to its end,** a sustain already counts as complete. How close was not looked up. It matters for the score.

### Wrong frets without a strum

**Fact, added on 2026-12-31** from S4 and S8. It describes YARG only, and makes the row "Wrong fret without a strum" above exact:

- **It counts** if the window of the next note is open, the note is not the first one, the highest fret that is down rises through the press, and no fret of the note is down afterwards. Letting go never counts. The kind of the next note and the combo do not matter. If no fret was down before, the press does not count either. This follows from how the code stores an open note, not from a rule that is written there.
- **It blocks** hitting the note as a HOPO or tap. A strum with the right frets still hits it. Pressing the right fret afterwards does not lift the block.
- **It ends** when the note is hit or missed.
- **Presets:** it is on in "Default", "Precision", and "Solo Taps", and off in "Casual".
- The default wait after letting go of a sustain is 0.025, which is read as seconds.

## Alternatives

| Option | For | Against |
| --- | --- | --- |
| A. One model, with rules applied while reading | Gameplay and rendering never see the format (FR-106); verified here | The original markers are lost unless kept separately |
| B. One model that also keeps raw markers | Could switch rules without reading the file again | More data and code for a need nobody has shown |
| C. One model per format | Nothing is converted | Every later part must handle each format |

## Unanswered questions

- Does Clone Hero agree with these results, and how wide is its timing window? Only a comparison with
  the game can show this.
- Should Frets on Fire songs keep that game's HOPO rule, or use the modern one? This is a product choice.
- Which timing window should Strumfall use, and should it be adjustable? This is a product choice for
  the gameplay specification. A value for the feasibility application is proposed in
  [SPEC-001](../../specifications/features/SPEC-001-feasibility-application.md).

## Recommendation

- Take option A into Phase 2.
- Treat note 103 as star power when 116 is absent, and let `song.ini` override it.
- Store the timing window as a gameplay setting, not in the chart.

## Sources

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [Chart formats: MIDI five-fret](https://github.com/TheNathannator/GuitarGame_ChartFormats/blob/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs/Chart-File-Formats/mid-format/Tracks/5-Fret-Guitar.md) | Secondary | `3d36405` | 2026-12-25 | Documented rules |
| S2 | [YARG.Core, `SongEntry.IniBase.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Song/Entries/Ini/SongEntry.IniBase.cs) | Primary for YARG | `6450892` | 2026-12-25 | Note 103 |
| S3 | [YARG.Core, `MoonNote.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/MoonscraperChartParser/Events/MoonNote.cs) | Primary for YARG | `6450892` | 2026-12-25 | HOPO rule |
| S4 | [YARG.Core, `EnginePreset.Instruments.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Game/Presets/EnginePreset.Instruments.cs) | Primary for YARG | `6450892` | 2026-12-25 | Timing window |
| S5 | [FoFiX, `GuitarScene.py`](https://github.com/fofix/fofix/blob/f7e4e403b3324dab45983371d47656c01b6495ce/fofix/game/guitarscene/GuitarScene.py) | Primary for FoFiX | `f7e4e40` | 2026-12-25 | Note 103 |
| S6 | [Frets on Fire, `Guitar.py`](https://github.com/skyostil/fretsonfire/blob/83bc0709bde4af29ca5313312a7d64fad4e29c62/src/Guitar.py) | Primary | `83bc070` | 2026-12-25 | Timing window |
| S7 | [FoFiX, `Instrument.py`](https://github.com/fofix/fofix/blob/f7e4e403b3324dab45983371d47656c01b6495ce/fofix/game/guitarscene/instruments/Instrument.py) | Primary for FoFiX | `f7e4e40` | 2026-12-25 | Timing window |
| S8 | [YARG.Core, `YargFiveFretGuitarEngine.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Engine/Guitar/Engines/YargFiveFretGuitarEngine.cs) and [`GuitarEngine.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Engine/Guitar/GuitarEngine.cs) | Primary for YARG | `6450892` | 2026-12-26 | Open notes, hit rules |
| S9 | [YARG, `FiveFretGuitarNoteElement.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6/Assets/Script/Gameplay/Visuals/TrackElements/Guitar/FiveFretGuitarNoteElement.cs) and [`FretArray.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6/Assets/Script/Gameplay/Visuals/Fret/FretArray.cs) | Primary for YARG | `f5bfbe6` | 2026-12-26 | Display of open notes |
| S10 | [Chart formats: `.chart` five-fret](https://github.com/TheNathannator/GuitarGame_ChartFormats/blob/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs/Chart-File-Formats/chart-format/Tracks/5-Fret-Guitar.md) | Secondary | `3d36405` | 2026-12-26 | Marking of open notes |
| S11 | [YARG.Core, `HitWindowSettings.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Engine/HitWindowSettings.cs) | Primary for YARG | `6450892` | 2026-12-26 | How the timing window is divided |
| S12 | [YARG.Core, `BaseEngine.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Engine/BaseEngine.cs) and [`EngineTimer.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Engine/EngineTimer.cs) | Primary for YARG | `6450892` | 2026-12-26 | Waiting times and combo |
