# RES-003: Chart formats: `.chart`, MIDI, and `.sng`

- **Status:** Complete
- **Questions:** RQ-001, RQ-002, RQ-003, RQ-008; partly RQ-006 and RQ-013
- **Date:** 2026-12-25
- **Confidence:** High for structure, where documentation, YARG's code, and the owner's samples
  agree. Medium for Clone Hero's behavior, which is known here only from community documentation.

## Summary

Two note formats cover all 138 sample songs: `.chart` text and MIDI. `.sng` is a container that
holds either one, together with its audio. Both formats describe the same ideas, but the same music
can play differently depending on the format, because their **default rules differ**: when a note
becomes a HOPO, whether short sustains are cut, and what a "force" marker means. An adapter must
apply its own format's rules and `song.ini` overrides, and hand gameplay the resolved result.

## Research question

How do these formats store notes, timing, and special events, and where do they differ in meaning?
This informs FR-101 to FR-105 and the chart compatibility architecture.

## Scope

Five-fret guitar and bass, timing, star power, and `song.ini`. Drums, vocals, pro instruments, and
six-fret guitar were only counted. Song content was not recorded. Playback was not compared with
any game.

## Findings

### `.chart`

A text file with sections in braces [S1]:

| Section | Holds |
| --- | --- |
| `[Song]` | `Resolution` in ticks per beat, and metadata that `song.ini` overrides |
| `[SyncTrack]` | `B` tempo in thousandths of a BPM, `TS` time signature, `A` editor anchors to ignore |
| `[Events]` | Sections, lyrics, and other global text |
| `[ExpertSingle]` and similar | One track per difficulty and instrument |

In a track, `N type length` is a note: 0 to 4 are frets, 7 is open, 5 flips the natural strum or HOPO
state, and 6 makes a tap note. `S 2 length` is a star power phrase [S2].

### MIDI

One named track per instrument, all difficulties in the same track [S3]:

| Meaning | Expert | Hard | Medium | Easy |
| --- | --- | --- | --- | --- |
| Five frets | 96 to 100 | 84 to 88 | 72 to 76 | 60 to 64 |
| Force HOPO, force strum | 101, 102 | 89, 90 | 77, 78 | 65, 66 |
| Open, only if the track has `ENHANCED_OPENS` | 95 | 83 | 71 | 59 |

Note 116 is star power, 104 marks taps, and 103 is a solo. Open and tap notes can also be marked with
SysEx messages. Guitar Hero 1 uses a `T1 GEMS` track, and Guitar Hero 1 and 2 mark star power
separately for each difficulty [S4].

### Same music, different result

| Rule | `.chart` | MIDI | Guitar Hero 1 |
| --- | --- | --- | --- |
| Default HOPO distance at 480 ticks per beat | 162 | 161 | 170 |
| Force marker | **Flips** the natural state | **Sets** the state | None documented |
| Short sustains | Kept | Cut below 1/12 step [S3]; YARG cuts below a third of a beat [S5] | Cut below 160 ticks |
| Chord notes with different lengths | Allowed | Allowed | Forced equal |
| Star power | `S 2` | 116, or 103 in older charts without 116 | Per difficulty |

Sources: [S2], [S3], [S4]. The two sustain cutoffs are the same length if a "step" is a whole note.
`song.ini` can override several of these: `hopo_frequency`, `hopofreq`, `eighthnote_hopo`,
`sustain_cutoff_threshold`, and `multiplier_note` [S6]. YARG also treats a single note after a chord
differently in the two formats [S5]. Frets on Fire has its own rule ([RES-002](RES-002-frets-on-fire-songs.md)).

### `.sng`

A container with a published specification under the MIT license [S7]. It holds the `song.ini` values,
an index of file positions, and the files. Contents are lightly masked with a 16-byte key stored in the
file, which is not encryption, and are not compressed. A reader can therefore fetch the metadata and
chart without reading the audio.

### Audio file names (Fact, added 2026-12-26)

Some names are reserved [S12]: `song`, `guitar`, `rhythm`, `bass`, `keys`, `drums` or `drums_1` to `drums_4`, `vocals` or `vocals_1` and `vocals_2`,
`vocals_explicit` with its numbered forms, `crowd`, and `preview`. The last one is for the song list and is not part of the song. The single `drums` and `vocals` files are
ignored if numbered ones exist. `.chart` files can also name their audio files themselves. In every sample folder, all audio files that belong to the song use reserved names
([SPK-002](../../../prototypes/SPK-002-corpus-survey/README.md), run again on 2026-12-26).

### What the samples contain

From [SPK-002](../../../prototypes/SPK-002-corpus-survey/README.md):

| Group | Songs | Charts | Audio |
| --- | --- | --- | --- |
| Community songs | 53 | 47 `.chart`, 6 MIDI | Ogg Vorbis, Ogg Opus, MP3 |
| Frets on Fire and FoFiX | 22 | MIDI | Ogg Vorbis |
| Guitar Hero 1 | 58 | MIDI | Ogg Vorbis |
| `.sng` | 5 | 2 `.chart`, 3 MIDI | Ogg Opus |

What this means for the importer:

- **Do not assume 192 or 480 ticks per beat.** 96, 100, 320, and 960 also occur.
- **Text is not always UTF-8.** 8 of the 22 Frets on Fire `song.ini` files use an older encoding, and
  the community `.chart` files start with a byte order mark.
- **Overrides matter.** 49 of the 58 Guitar Hero songs set `hopo_frequency` to 170, which matches the
  original game.
- **Modern features are common.** Tap, open, and forced notes appear throughout the community charts,
  and 58 chords in them have notes of different lengths.
- **MIDI files can be irregular.** One Frets on Fire file starts notes again before ending them, 85
  times. Some files have unnamed tracks; in the Frets on Fire group, those hold no notes.
- Every sample folder had a `song.ini`, audio, and exactly one importable chart.

### Other file types

- YARG looks for `notes.mid`, `notes.midi`, `notes.chart`, then `notes.txt`. The last is
  **UltraStar**, a karaoke format [S8]. It may explain the `.txt` chart in the project brief.
- YARG's own song packages were not examined. The owner left them out because the
  [official setlist](https://github.com/YARC-Official/Official-Setlist-Public) says they are for use
  in YARG only.

### How Guitar Hero and Rock Band songs reach players

YARG shows the range of packages in use, because it reads all of these:

| Package | Holds | Notes |
| --- | --- | --- |
| Folder with `song.ini` | MIDI or `.chart`, separate audio files | Every Guitar Hero 1 song in the samples is in this form |
| `.sng` | The same, in one file | Published specification |
| `.yargsong` | YARG's own package | YARG only, by its makers' wish |
| Xbox 360 packages, marked `CON`, `LIVE`, or `PIRS` [S9] | Rock Band songs: a `songs.dta` list, MIDI, and `.mogg` audio | Often encrypted audio |
| PlayStation 3 song folders [S10] | The same content for that console | Often an encrypted MIDI file |

YARG refuses encrypted audio and encrypted MIDI files [S10], [S11] instead of unlocking them. Its other additions concern
lyrics, venues, drums, and extra `song.ini` keys, which string parts do not need.

**Owner's decision (2026-12-25):** every file type in the samples is supported, which means folders and `.sng`, and each format is
covered completely ([RES-013](RES-013-format-coverage-and-matching.md)). YARG's own package stays out.

**Recommendation that led to it:** support folders and `.sng` first. They cover every sample, and need no console-specific code. Leave
console packages for later, and never unlock encrypted files: that raises legal questions beyond this research.

## Alternatives

Not applicable. How to model the result is RQ-007.

## Unanswered questions

- Do our interpretations match what Clone Hero and YARG actually play? Only a comparison with the
  games can show this. (RQ-006)
- Do all target browsers decode Ogg Opus and Ogg Vorbis? (RQ-013)

## Recommendation

- Build two note adapters, `.chart` and MIDI, plus a `.sng` reader that feeds either one.
- Resolve strum, HOPO, tap, and sustain rules inside the adapter, so gameplay never needs to know the
  source format.
- Leave YARG packages and console packages out. Adding either is a later scope decision for the owner.

## Sources

Community documentation is secondary: it describes the games but is not published by their authors.
YARG's code is primary for YARG only. It was read to learn behavior, and no code was copied.

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [Chart formats: `.chart` overview](https://github.com/TheNathannator/GuitarGame_ChartFormats/blob/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs/Chart-File-Formats/chart-format/Format-Overview.md) | Secondary | `3d36405` | 2026-12-25 | Structure |
| S2 | [Chart formats: `.chart` five-fret](https://github.com/TheNathannator/GuitarGame_ChartFormats/blob/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs/Chart-File-Formats/chart-format/Tracks/5-Fret-Guitar.md) | Secondary | `3d36405` | 2026-12-25 | Notes and rules |
| S3 | [Chart formats: MIDI five-fret](https://github.com/TheNathannator/GuitarGame_ChartFormats/blob/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs/Chart-File-Formats/mid-format/Tracks/5-Fret-Guitar.md) | Secondary | `3d36405` | 2026-12-25 | Notes and rules |
| S4 | [Chart formats: Guitar Hero 1 and 2](https://github.com/TheNathannator/GuitarGame_ChartFormats/blob/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs/Implementation-Specific/Guitar-Hero-1-and-2/MIDI-Tracks/Guitar.md) | Secondary | `3d36405` | 2026-12-25 | Original game rules |
| S5 | [YARG.Core, `MidReader.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/MoonscraperChartParser/IO/Midi/MidReader.cs) | Primary for YARG | `6450892` | 2026-12-25 | Defaults, HOPO after chords |
| S6 | [Chart formats: `song.ini` tags](https://github.com/TheNathannator/GuitarGame_ChartFormats/blob/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs/Chart-File-Formats/song-ini/Standard-Tags.md) | Secondary | `3d36405` | 2026-12-25 | Overrides |
| S7 | [SngFileFormat](https://github.com/mdsitton/SngFileFormat/blob/668379942a3790c1b47ddf56b71eb3a7ada449c2/README.md) | Primary | `6683799` | 2026-12-25 | Container |
| S8 | [YARG.Core, `SongEntry.IniBase.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Song/Entries/Ini/SongEntry.IniBase.cs) | Primary for YARG | `6450892` | 2026-12-25 | File priority, defaults |
| S9 | [YARG.Core, `CONFile.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/IO/ConHandler/CONFile.cs) | Primary | `6450892` | 2026-12-25 | Xbox 360 packages |
| S10 | [YARG.Core, `SongEntry.UnpackedRBPKG.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Song/Entries/RBCON/SongEntry.UnpackedRBPKG.cs) | Primary | `6450892` | 2026-12-25 | PlayStation 3 folders, encrypted MIDI |
| S11 | [YARG.Core, `SongEntry.RBCON.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Song/Entries/RBCON/SongEntry.RBCON.cs) | Primary | `6450892` | 2026-12-25 | Encrypted audio |
| S12 | [Chart formats: supported audio files](https://github.com/TheNathannator/GuitarGame_ChartFormats/blob/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs/Chart-File-Formats/Supported-Audio-Files.md) | Secondary | `3d36405` | 2026-12-26 | Audio file names |
