# RES-015: Lefty Flip, countdown, solos, lyrics, and previews in Clone Hero and YARG

- **Status:** Complete
- **Questions:** RQ-044
- **Date:** 2026-12-28
- **Confidence:** High for YARG, whose source was read. Medium for Clone Hero, known from its manual and release notes only

## Summary

**All four are feasible with the accepted architecture.** Lefty Flip, the countdown, and the solo counter need no change to the chart model. Lyrics need an addition to it
([ADR-0006](../../decisions/0006-chart-model.md)). How Clone Hero words and grades its solo message is not documented (RQ-045).

## Research question

How do Clone Hero and YARG handle these features, and can our design support them? This informs FR-033 to FR-036. The owner asked for them on 2026-12-28.

## Scope

Five-fret parts. Lyrics are only displayed; singing as an instrument was not examined. Clone Hero was not played.

## Findings

### Lefty Flip

- YARG reverses the order of the lanes. Every note keeps its fret, so the rules are the same [S1]. In its menus, up and down are swapped, because the guitar is turned around [S2].
- Clone Hero has the setting too, in the player's profile [S3]. Its Mirror Mode is something else: it mirrors the chart but not the strikeline [S4].
- **Tried here:** in a copy of the highway of [SPK-017](../../../prototypes/SPK-017-moving-interface/README.md), mirroring the one function that places lanes also moved notes, frets, flames, and sparks. Seen in a still
  picture only. The copy was not kept.

### Countdown

| | Shown for gaps of | Unit | Hidden |
| --- | --- | --- | --- |
| Clone Hero | More than 7 seconds [S5] | Seconds [S5] | Not documented |
| YARG | At least 9 seconds, from the end of the last sustain [S6] | Measures by default, seconds, or off [S7] | From 1.5 seconds before the note, with a fade of 0.5 seconds [S8] |

- YARG ignores wrong strums while a countdown is active [S9].
- The chart model holds the start and end of every note in seconds, so gaps can be calculated when a song is loaded.
- In 130 sample songs with a playable part (without `.sng`), 26 have a gap of more than 7 seconds before or between notes: 41 gaps, 24 of them of 9 seconds or more. One part was counted for each song: lead on Expert if it exists.

### Solos

Both adapters of the feasibility application already read solos as phrases. In the samples, 26 of 53 community songs have them, 42 in all. The Guitar Hero 1 and Frets on Fire samples have none.

YARG counts the notes during the solo, with a percentage. Afterwards it shows the percentage, a message, and the bonus, for one second each [S10]:

| Notes hit | Message in YARG |
| --- | --- |
| 100% | Perfect |
| 95 to 99% | Awesome |
| 90 to 94% | Great |
| 80 to 89% | Good |
| 70 to 79% | Solid |
| 69% | Nice |
| 60 to 68% | Okay |
| Below 60% | Messy |

Percentages are rounded down. Clone Hero also grades a solo and shows a message [S3], but its limits are not in the sources used.

| Bonus | None | Rises to |
| --- | --- | --- |
| Clone Hero [S3] | At 50% or below | 100 points for each note hit, at 100% |
| YARG [S9] | Below 60% | The same, rounded down to a multiple of 50 |

### Lyrics

- **`.chart`:** global events mark the start and end of a line, and each syllable [S11]. **MIDI:** text events in the vocals track, with lines marked by notes 105 and 106 [S12].
- Syllables contain symbols that join them or must be removed, and sometimes formatting tags. The documentation has rules for plain text [S11], [S12].
- In the samples, 24 of 53 community songs have lyrics: 6,250 syllables in 804 lines. All but one syllable belonged to a line, and 143 contained angle brackets. The Guitar Hero 1 and Frets on Fire samples have
  no lyrics track. `.sng` songs were not checked.
- Our adapters recognize lyrics or the vocals track, but only report them as unused.
- Clone Hero rewrote its lyrics drawing to reduce slow frames, and had to deal with missing characters [S13].

The sample counts come from a small script that used the adapters of the feasibility application and printed totals only. It was not kept.

### After a pause

Added on 2026-12-28, when the owner asked whether YARG is silent while it goes back.

- **YARG is not silent.** The picture glides back by one second within half a second, with a sound effect. Then the music plays again from there, at its usual volume [S14], [S15].
- Until the place of the pause is reached, YARG ignores the player's presses [S14], [S16]. Pausing again does not go back any further [S14].
- Notes that were missed before the pause are removed when it goes back [S17].
- How Clone Hero does this was not examined.

### Preview in the song list

Added on 2026-12-30, when the owner asked how YARG does it, for [SPEC-008](../../specifications/features/SPEC-008-setlist.md).

- **When:** 0.6 seconds after the last move in the list, and at once for the first song. Choosing another song cancels a preview that is still loading [S18].
- **What:** a file named `preview` if there is one. Otherwise all files of the song together, without the crowd [S20].
- **Fades** take 1.25 seconds, or a quarter of the preview if that is shorter. At the end it fades out and begins again [S18], [S19].
- **Volume:** a setting of its own. At zero, nothing is loaded [S18].

| Times in the song | YARG plays [S19] |
| --- | --- |
| A start inside the song | From there to the end time. Without a usable end time, for 30 seconds, but never past the end of the song |
| Only an end | The 30 seconds before it |
| None | From 20 to 50 seconds. In a song shorter than 50 seconds, the middle 30. In one shorter than 30, all of it |

YARG's audio library can begin anywhere in a file and mixes the files itself. Browsers offer no such thing for several files, so this does not settle how our game plays them.

### Music in the main menu

Added on 2026-12-31, when the owner asked for it. Clone Hero was not checked.

- **Which song:** any of the library, each with the same chance [S22]. Only the one that played last is not taken again. After 20 songs in a row that cannot be loaded, it gives up [S21].
- **What:** the whole song from its beginning, without the crowd. At its end, another one follows [S21].
- **Controls:** pause and next song. "Go to currently playing" opens the song list at this song [S21], [S18].
- **Volume:** a setting of its own, 15% at first [S23].

## Alternatives

Not applicable.

## Unanswered questions

- RQ-045: the messages and limits of Clone Hero's solos. Its terms forbid reverse engineering ([policy](../../licensing/policy.md#reference-projects)), so somebody has to play it and note them.

## Recommendation

For the specifications, which decide:

- **Lefty Flip:** place everything on the highway through one function from the start.
- **Countdown:** more than 7 seconds and in seconds, as in Clone Hero. Decide whether wrong strums count during it.
- **Solos:** YARG's limits with our own wording until RQ-045 is answered, and Clone Hero's bonus, which follows the tie-breaker of [ADR-0007](../../decisions/0007-chart-compatibility.md).
- **Lyrics:** add timed lines to the chart model through a change of ADR-0006 (G2). Prepare each line before it is shown, draw it outside the 3D scene, and never write lyrics to logs or
  reports (NFR-305). The place on the screen needs a mockup, because the top is reserved for streak messages.

## Sources

No code was copied from any project.

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [YARG, `FiveFretGuitarPlayer.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Gameplay/Player/FiveFretGuitarPlayer.cs) | Primary | `f5bfbe6` | 2026-12-28 | Order of the lanes |
| S2 | [YARG, `Navigator.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Menu/Navigation/Navigator.cs) | Primary | `f5bfbe6` | 2026-12-28 | Menus |
| S3 | [Clone Hero manual, How to Play](https://wiki.clonehero.net/books/clone-hero-manual/page/how-to-play) | Primary | Not recorded | 2026-12-28 | Lefty Flip, solos |
| S4 | [Clone Hero manual, Song Modifiers](https://wiki.clonehero.net/books/clone-hero-manual/page/song-modifiers) | Primary | Not recorded | 2026-12-28 | Mirror Mode |
| S5 | [Clone Hero v0.20.0](https://www.clonehero.net/releases/v0.20.0/) | Primary | 0.20.0 | 2026-12-28 | Countdown |
| S6 | [YARG.Core, `WaitCountdown.cs`](https://github.com/YARC-Official/YARG.Core/blob/d29408e485a646a3d0d42789ff7763ca25503a5f/YARG.Core/Chart/Events/WaitCountdown.cs) | Primary | `d29408e` | 2026-12-28 | Shortest gap |
| S7 | [YARG, `SettingsManager.Settings.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Settings/SettingsManager.Settings.cs) | Primary | `f5bfbe6` | 2026-12-28 | Units |
| S8 | [YARG, `CountdownDisplay.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Gameplay/HUD/CountdownDisplay.cs) | Primary | `f5bfbe6` | 2026-12-28 | When it hides |
| S9 | YARG.Core, [`BaseEngine.Generic.cs`](https://github.com/YARC-Official/YARG.Core/blob/d29408e485a646a3d0d42789ff7763ca25503a5f/YARG.Core/Engine/BaseEngine.Generic.cs) and [`GuitarEngine.cs`](https://github.com/YARC-Official/YARG.Core/blob/d29408e485a646a3d0d42789ff7763ca25503a5f/YARG.Core/Engine/Guitar/GuitarEngine.cs) | Primary | `d29408e` | 2026-12-28 | Gaps, wrong strums, bonus |
| S10 | [YARG, `SoloBox.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Gameplay/HUD/SoloBox.cs) | Primary | `f5bfbe6` | 2026-12-28 | Counter and messages |
| S11 | [Chart formats: `.chart` lyrics](https://github.com/TheNathannator/GuitarGame_ChartFormats/blob/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs/Chart-File-Formats/chart-format/Tracks/Lyrics.md) | Secondary | `3d36405` | 2026-12-28 | Events and symbols |
| S12 | [Chart formats: MIDI vocals](https://github.com/TheNathannator/GuitarGame_ChartFormats/blob/3d3640574821e1f7f0ec4be70627893aa88fdff6/docs/Chart-File-Formats/mid-format/Tracks/Vocals.md) | Secondary | `3d36405` | 2026-12-28 | Events and symbols |
| S13 | [Clone Hero releases](https://github.com/clonehero-game/releases/releases) | Primary | 0.22.1, 1.1.0.4990, and 1.1.0.6085 | 2026-12-28 | Problems with lyrics |
| S14 | [YARG, `GameManager.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Gameplay/GameManager.cs) | Primary | `f5bfbe6` | 2026-12-28 | `Resume` and `RewindAndResume` |
| S15 | [YARG, `SongRunner.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Playback/SongRunner.cs) | Primary | `f5bfbe6` | 2026-12-28 | What the music does |
| S16 | [YARG, `BasePlayer.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Gameplay/Player/BasePlayer.cs) | Primary | `f5bfbe6` | 2026-12-28 | Ignored presses |
| S17 | [YARG, `NoteElement.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Gameplay/Visuals/TrackElements/NoteElement.cs) | Primary | `f5bfbe6` | 2026-12-28 | Missed notes |
| S18 | [YARG, `MusicLibraryMenu.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Menu/MusicLibrary/MusicLibraryMenu.cs) | Primary | `f5bfbe6` | 2026-12-30 | When a preview begins, fades, volume |
| S19 | [YARG.Core, `PreviewContext.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Audio/PreviewContext.cs) | Primary | `6450892` | 2026-12-30 | Times, and repeating |
| S20 | [YARG.Core, `SongEntry.UnpackedIni.cs`](https://github.com/YARC-Official/YARG.Core/blob/64508923934d9b64c23595437408dcd9464e304c/YARG.Core/Song/Entries/Ini/SongEntry.UnpackedIni.cs) | Primary | `6450892` | 2026-12-30 | Which files are played |
| S21 | [YARG, `MusicPlayer.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Menu/Persistent/MusicPlayer.cs) | Primary | `f5bfbe6` | 2026-12-31 | Music in the main menu |
| S22 | [YARG, `SongContainer.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Song/SongContainer.cs) | Primary | `f5bfbe6` | 2026-12-31 | How the song is chosen |
| S23 | [YARG, `SettingsManager.Settings.cs`](https://github.com/YARC-Official/YARG/blob/f5bfbe6996b4af35722d4204a93c6cc5c8f52a45/Assets/Script/Settings/SettingsManager.Settings.cs) | Primary | `f5bfbe6` | 2026-12-31 | Its standard volume |
