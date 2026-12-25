# RES-002: Frets on Fire song format

- **Status:** Complete
- **Questions:** RQ-004, RQ-005
- **Date:** 2026-12-25
- **Confidence:** High for what the game's own code reads, at the commit examined. Medium for
  songs in circulation, based on 22 sample songs.

## Summary

Frets on Fire charts are **MIDI files**. No `.txt` note chart format exists in the code examined.
A song is a folder with `notes.mid`, `song.ini`, and Ogg Vorbis audio. An optional `script.txt`
shows timed text and pictures, and carries no notes. Supporting the game therefore means a MIDI
adapter with this game's conventions, not a separate text parser.

## Research question

What does a Frets on Fire song consist of, and does a `.txt` note chart format exist? This informs
FR-103 and the number of format adapters.

## Scope

The loader, note map, and writer in `src/Song.py`, a search of every Python file for `.txt`
names, and the file names in the bundled song folders. FoFiX was checked only for the same
question; its extensions are summarized below.

## Findings

All from [S1] unless marked.

### Files

| File | Purpose |
| --- | --- |
| `notes.mid` | Notes and tempo |
| `song.ini` | A `[song]` section; keys read include `name`, `artist`, `delay`, `tutorial`, `cassettecolor`, and `scores` |
| `song.ogg`, `guitar.ogg`, `rhythm.ogg` | Backing, guitar, and rhythm audio; if `song.ogg` is missing, the guitar track serves as the main audio |
| `script.txt` | Optional; each line holds a time, a length, `text` or `pic`, and the content |

The other `.txt` files named in the code are unrelated to charts: a debug dump, a colour list,
and `ghmidimap.txt`, which lists songs for an importer.

### Notes

| Difficulty in the game | MIDI notes |
| --- | --- |
| Amazing | 96 to 100 |
| Medium | 84 to 88 |
| Easy | 72 to 76 |
| Supaeasy | 60 to 64 |

- Each range maps to the five frets in order.
- Only the first two MIDI tracks are read for notes, and there is one playable part.
- A note's length runs from note-on to note-off.
- Velocity 127 marks a note as special.
- Tempo changes are honored. No time signature handling was found in the reader.

### Notes playable without strumming

The game works these out from the notes; the file does not mark them. The current note must
differ from the previous one, the previous one must not be a chord, and it must have ended at
most 161 ticks earlier, measured at 480 ticks per beat. This differs from formats that mark such
notes explicitly, which matters for RQ-006.

### FoFiX

Its `ScriptReader` accepts the same two event types, and its loader also reads notes from MIDI.
It recognizes many more named parts, including bass, drums, keys, and vocals [S2]. For string instruments it adds little to the
files themselves:

| Addition | Meaning |
| --- | --- |
| Note 116, and note 103 | Star power; 103 can also be a solo ([RES-007](RES-007-chart-model.md)) |
| Note 124 | Free section, such as a big ending |
| `song.ini` keys such as `hopofreq`, `eighthnote_hopo`, `frets`, `early_hit_window_size` | Adjust hammer-ons and the timing window for one song |
| `unlock_*` and similar keys | Career progress; we can ignore them |

It can work out hammer-ons in several ways, chosen by the player. That is a setting of the game, not part of the file.

### `delay` in `song.ini`

**Milliseconds, and a positive value makes the notes come later** than the audio. FoFiX subtracts it from the audio position [S2],
YARG does the same [S3], and the Clone Hero wiki describes the same direction [S4]. In the owner's samples, 86 of the 89 songs that have
the key set it to 0 and 3 use a positive value.

### Samples

All 22 Frets on Fire and FoFiX songs supplied by the owner use `notes.mid`
([SPK-002](../../../prototypes/SPK-002-corpus-survey/README.md)). The owner could not find the `.txt` chart
they remembered, and decided on 2026-12-25 that the source code settles the question.

## Alternatives

Not applicable.

## Unanswered questions

- None.

## Recommendation

Replace "Frets on Fire text charts" with "Frets on Fire MIDI charts" in the Phase 3 parsing spike, and apply `delay` to every
song that has it.

## Sources

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [Frets on Fire, `src/Song.py`](https://github.com/skyostil/fretsonfire/blob/83bc0709bde4af29ca5313312a7d64fad4e29c62/src/Song.py) | Primary | `83bc070` | 2026-12-25 | All behavior described |
| S2 | [FoFiX, `song.py`](https://github.com/fofix/fofix/blob/f7e4e403b3324dab45983371d47656c01b6495ce/fofix/game/song/song.py) | Primary | `f7e4e40` | 2026-12-25 | Script events, parts |
| S3 | [YARG.Core, `SongEntry.IniBase.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Song/Entries/Ini/SongEntry.IniBase.cs) | Primary | `6450892` | 2026-12-25 | Direction of `delay` |
| S4 | [Clone Hero Wiki: song.ini guide](https://wiki.clonehero.net/books/guides-and-tutorials/page/songini-guide) | Secondary | As served on the access date | 2026-12-25 | Direction of `delay` |
