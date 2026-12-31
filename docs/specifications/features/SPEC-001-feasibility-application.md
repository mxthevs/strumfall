# SPEC-001: Feasibility application

- **Status:** Implemented, validated by the owner on 2026-12-29 (G8)
- **Requirements:** FR-002, FR-003, FR-004, FR-007 to FR-011, FR-013, FR-019, FR-020, FR-024, FR-025, FR-032; NFR-201 to NFR-205, NFR-301 to NFR-305, NFR-308, NFR-401, NFR-601, NFR-603,
  NFR-605. Most are covered only in part: see [scope](#scope)
- **Related ADRs:** Accepted: [0001](../../decisions/0001-typescript.md) to [0015](../../decisions/0015-serving-and-privacy.md),
  including [0010](../../decisions/0010-audio-playback.md) since 2026-12-28, and [0017](../../decisions/0017-rendering.md)
- **Approved:** 2026-12-26, by the owner (G5, G6, G7), with ADR-0010 and ADR-0017 still Proposed. At first only increments 1 to 8 could start. The approval covers the
  70 ms window, the folder `feasibility/` with the listed spike code, the scope, the rules of F-8, the sync threshold of N-3, two short synthetic sounds that ship with the game,
  and five calibration songs of each kind to begin with
- **Increments 9 and 10 approved to start:** 2026-12-28, by the owner. Increment 10 begins after the owner has seen the result of increment 9. Increment 11 was approved to start later that day

The [reference environment](../../testing/performance-budgets.md#reference-environment) describes the typical and the minimum tested PC. "Verified" and the other labels are used as in
[AGENTS.md](../../../AGENTS.md#honesty-and-uncertainty).

## Objective

The spikes proved the parts of the game one by one. This application shows whether they work **together**: the player opens their own song in a browser, sees and hears it
in sync, plays it, and the game recognizes the hits. Its measurements and the owner's playtest decide whether production starts
([M4](../../development/milestones.md#m4-feasibility-proven)). It is a proof, not the first version of the game.

## Scope

| Topic | In the proof |
| --- | --- |
| Songs | A folder chosen by the player, with one or more song folders at any depth |
| Charts | `.chart` and MIDI, with the `song.ini` values that affect play. The samples hold 47 folders with the first and 86 with the second |
| Parts | Lead, rhythm, co-op, and bass guitar on five frets, in every difficulty. They share one model, so a limit to one part would save nothing |
| Audio | Ogg Vorbis, Ogg Opus, and MP3, in one or several files |
| Input | Keyboard, and the owner's guitar |
| Play | Hits and misses of single notes, chords, open notes, hammer-ons (HOPO), and taps, with a combo. Sustains are only drawn |
| Picture | First a plain 2D view, which calibration needs anyway. Then the highway of the main preset, with the effects whose cost is in question |
| Saved | Calibration, volume, Optional Strumming, and later the drawing resolution |
| Diagnosis | A report of the current session that the player can copy or save. It is never sent |

## Out of scope

- **Rules:** score, multiplier, star power, rock meter, whammy, and an effect of sustains or solos.
- **Songs:** `.sng`, WAV, single files, a remembered folder, a saved index, rescans, duplicates, search, and other instruments.
- **Input:** assigning controls, other controllers, and menus with the guitar.
- **Picture:** the second preset, themes, the final HUD and menus, and quality levels.
- **Diagnosis:** log levels, a history over several sessions, and a screen for analysis. General logging belongs to Phase 5 ([M5](../../development/milestones.md#m5-production-foundation-ready)).
- **Delivery:** publishing, offline play, installing, and CI. The service worker of ADR-0015 is left out, and nothing here replaces that decision.

All of these stay requirements of the game. Leaving them out is a limit of the proof.

## Functional requirements

### Choosing a song

- **F-1:** The player chooses a folder in the browser's form. The game searches it and all folders below it, and only reads files, never changes them.
- **F-2:** The list shows at once that it is loading, with the number of songs read so far, and stays usable for songs that are already there. Listing 5,000 stored songs took up to 1.7 s in
  Firefox ([SPK-024](../../../prototypes/SPK-024-library-life-cycle/README.md)), so a wait must never look like an empty list.
- **F-3:** Import depends only on the files that the player just chose. It **never waits for anything else,** such as permission to remember the folder: in SPK-024 that request got no
  answer for some folders. The proof does not remember folders, so the full rule passes on to the library specification.
- **F-4:** A song that cannot be read is listed with a reason that the player can act on. The other songs stay playable. Recognized but unused features are shown as a note.
- **F-5:** The player picks a song, then one of its supported parts and difficulties.
- **F-6:** The song plays every audio file with a [reserved name](../../research/findings/RES-003-chart-formats.md#audio-file-names-fact-added-2026-12-26), except `preview`. Other audio files are
  mentioned and not played. A damaged file counts as silence. If none can be played, the song does not start and says why.

### Reading charts

- **F-7:** Both formats are read by the rules of [ADR-0007](../../decisions/0007-chart-compatibility.md) into the model of [ADR-0006](../../decisions/0006-chart-model.md).
- **F-8:** The cases that [SPK-023](../../../prototypes/SPK-023-format-coverage/README.md) left open are settled as follows, for this proof:

| Case | Rule here | Basis |
| --- | --- | --- |
| A tap phrase by SysEx ends exactly on a note | The note is a tap | SPK-023's proposal: documentation |
| `eighthnote_hopo` in `.chart`, one tick too far | Strum | SPK-023's proposal: documentation |
| `.chart` without a resolution | Read with 192, and noted | SPK-023's proposal: YARG |
| MIDI file that is cut off | Refused with a clear error | **Recommendation.** The spike does not answer it. A song that stops early would look like a fault of the game |
| The same note starts again before it ends | Two notes | **Recommendation.** The spike does not answer it. Nothing is lost silently, and the owner can judge it: one Frets on Fire sample has 85 of them |
| Lanes, big ending, `.sng` version | Not needed | Lanes and endings have no effect here, and `.sng` is out of scope |

### Playing in sync

- **F-9:** A song starts from a click or a key press, and **the sound output is created and started directly in that click or key press,** before anything is loaded. Safari otherwise stays silent without an
  error ([SPK-019](../../../prototypes/SPK-019-audio-variants/README.md)). The guitar alone cannot start a song.
- **F-10:** If the output does not run after 2 seconds, the game says so and offers a button that tries again. It never waits without a limit. (2 seconds is an assumption.)
- **F-11:** Every song plays at the sample rate of the sound device, and the game converts files that have another one. If the device changes in a pause and the new one has another rate, the sound is prepared again when the player continues.
  The rate of the songs decided until 2026-12-29 (see the [song clock in Chrome](#the-song-clock-in-chrome-on-the-minimum-tested-pc)).
- **F-12:** **Decoder delays are measured in each browser** when the game starts, with two short sounds of our own, and cut off. They are not assumed: Safari differs from Edge and Firefox by
  hundreds of samples (SPK-019). MP3 in pieces has a delay of its own, which is measured with the same sounds.
- **F-13:** Song time follows [ADR-0011](../../decisions/0011-song-clock.md). `delay` and `Offset` shift the notes against the audio, in the direction that
  [RES-002](../../research/findings/RES-002-frets-on-fire-songs.md#delay-in-songini) describes.
- **F-14:** The song pauses, and says why, when the **audio clock jumps by 12 ms or more, or by the size of its own steps if that is larger,** (while half of the frames take longer than 20 ms, by more than one and a half frames, see [slow frames in Firefox](#slow-frames-in-firefox)) when the browser reports a changed or stopped output, or when the page is hidden. Smaller errors are
  corrected gradually. **The limit was tested on the Windows PC only** ([SPK-020](../../../prototypes/SPK-020-playable-timing/README.md)). So each pause is counted with its cause and size, also when no
  device changed.
- **F-15:** A lasting change of the reported output delay is also a sign of a changed device (ADR-0011). The spikes give no limit for it, and in Edge it flickers for up to 30 ms. Increment 6 records it. The limit is TBD
  until then, and the proof does not pause for it before.
- **F-16:** The player can pause. A paused song continues or ends. The paused picture stays in sight until it continues.
  A song begins after three seconds of silence, an assumption. **After a pause, it goes on as in YARG** (owner, 2026-12-28, [RES-015](../../research/findings/RES-015-player-aids-in-reference-games.md#after-a-pause)): the picture glides back by one second within half a second, and the music plays again from there. Until the place of the pause is reached, strums do nothing, and only the frets that are held are taken over. Pausing again before that does not go back any further.
  Notes that were hit before the pause come back in gray and without effects, those that were missed do not come back, and a sustain that was being played shows its rest.

### Input

- **F-17:** Every device gives the same actions with a time ([ADR-0012](../../decisions/0012-input.md)): fret down, fret up, strum, and pause.
- **F-18:** The owner's guitar is read in this way, with its layout included:

| Browser | Reader | Where | Evidence |
| --- | --- | --- | --- |
| Edge on Windows | WebHID | **Worker** | Verified ([SPK-021](../../../prototypes/SPK-021-guitar-readers/README.md)) |
| Chrome on macOS | WebUSB | **Worker** | Verified (SPK-021) |
| Firefox on Windows | Gamepad API, about every 4 ms | Page; it does not exist in workers | Verified (SPK-021) |
| Safari | None. The game says that this guitar does not work there and suggests another browser | | Verified (SPK-004) |
| Any browser on Linux | Not claimed | | **Untested** |

- **F-19:** WebHID and WebUSB are offered only when the Gamepad API does not show the guitar, so no press counts twice. The game says that choosing it takes one click, that it may take about five
  seconds to appear, and that Edge asks again after a restart.
- **F-20:** The keyboard works in every browser, with fixed keys: A, S, J, K, and L are the frets, the up and down arrows strum, and Escape pauses. The owner chose the frets on 2026-12-27. Held keys do not repeat.

### Hits

- **F-21:** The timing window is **70 ms before and 70 ms after** the note, the same at every tempo. Exactly 70 ms is still a hit. The player cannot change it in the proof. See
  [why 70 ms](#why-70-ms).
- **F-22:** A press is judged by the time when it happened, not when the game handled it. A note may only count as missed once no press inside its window can still arrive.
- **F-23:** The rules follow [YARG's behavior](../../research/findings/RES-007-chart-model.md#hitting-notes-on-five-frets-fact-added-2026-12-26), implemented from that description:

| Situation | Result |
| --- | --- |
| Strum on a single note | Hit if its fret is the highest one held |
| Strum on a chord | Hit if exactly its frets are held |
| Open note | Hit if no fret is held. An open note in a chord does not change which frets are held |
| HOPO or tap without a strum | Hit if the frets are right and changed since the last note, at most 70 ms before this one. Frets already down count after a strummed note. Lower frets below a chord may stay down. A HOPO needs a combo above zero, or to be the first note |
| HOPO or tap with a strum | Hit, like any strummed note |
| Strum with the wrong frets | Waits 50 ms for the right ones, or 25 ms if the next note is not in its window yet, then counts as a wrong strum. A second strum makes the first one wrong at once |
| Strum within 80 ms after a HOPO or tap that was hit without one | Ignored, once |
| Combo | Plus one for each hit, also for a chord. Zero after a miss or a wrong strum. A wrong strum has no effect before the first note is judged or after the last |
| Pressing or strumming in the middle of a missed sustain | Does not bring it back: the note stays missed (confirmed by the owner, 2026-12-27) |
| Which note | The next one. At a combo of zero, a strum or tap may hit a later note in its window, and those before it are missed |

- **F-24:** **Left out on purpose:** a wrong fret without a strum has no penalty. YARG blocks the next HOPO or tap after one. Since 2026-12-31, [SPEC-009](SPEC-009-playing-a-song.md#judging) does the same, also in this application.
- **F-25:** The player sees hits, misses, and the combo while playing, and at the end the number of hits, misses, wrong strums, and the average and scatter of their timing.

- **F-39:** **Optional Strumming** (FR-025) is on by default and can be turned off. It concerns only the keyboard:

| Situation | Result |
| --- | --- |
| Pressing a fret makes the frets of a strummed note right, inside its window | Hit, without a strum |
| A fret that stays down, or letting go of one | No hit. The same note again needs its fret again, or a strum |
| Open note that is normally strummed | Still needs its strum, because it has no fret to press |
| A strum after the fret already hit the note | Ignored once, while that note's window is open and the strum is not nearer to the next note |
| The first fret of a chord | Does not hit a note after the chord |

  FR-025 does not describe these details. They are our choice.

### Calibration

- **F-26:** Calibration has a test with sound only and one with pictures only. **Each is several short songs, not one:** five of 24 beats to begin with, and never fewer than three. The result is the median of the
  songs. The five are an **assumption:** single tests of 24 beats varied by 20 to 44 ms (SPK-020), and that several give a repeatable result is still untested. It runs at the sample rate of the sound device, as every song does (F-11), because a browser may report another output delay at another rate
  (see the [runs on the MacBook](#runs-on-the-macbook-by-the-owner)).
- **F-27:** The game shows the result and how much the songs differ. A song with strums on fewer than 18 of 24 beats is repeated.
- **F-28:** The sound value is subtracted from every press. **The picture value starts at zero.** Calibration may only raise it, and never makes it negative. The player can set both by hand to any
  value.
- **F-29:** Both values are kept in this browser between sessions, and can be deleted. If they are lost, play still works with zeros.

### Picture

- **F-30:** Before the highway exists, a plain 2D view shows lanes, notes by kind, the strikeline, held frets, and hits. It is removed as the playing view when the highway replaces it, and stays for calibration.
- **F-31:** The highway shows the main preset of the [visual direction](../../vision/visual-direction.md): neck, notes, open notes, sustains, hit effects, stage, and glow, with the combo beside it. Star notes turn clockwise, not as in
  SPK-017 (owner, 2026-12-28). ADR-0017 was accepted on 2026-12-28.
- **F-32:** **Every effect is prepared before the song starts,** at the resolution that will be used. Without that, the first frame took up to a second
  ([SPK-022](../../../prototypes/SPK-022-adaptive-resolution/README.md)). The song then waits, for at most half a second, until the clocks of the browser are up to date again (see [below](#highway-and-frame-times)).
- **F-33:** The game picks a resolution before a song and **lowers it by a step during the song** after repeated missed frames. A short measurement alone is not enough: on the MacBook it chose
  1920×1080, and the whole game ran at 42 to 49 FPS ([SPK-018](../../../prototypes/SPK-018-minimum-pc/README.md)). It never rises during a song. The player can also fix a step.
  The step that was measured, or lowered later, is kept in this browser. It is measured again when the picture gets another width, or when the player chooses "Automatic" again.
- **F-34:** A change of resolution **resizes first and draws in the same frame,** so the picture does not blink (SPK-022).
- **F-41:** If the browser takes the picture away during a song, for example because the graphics driver starts again, the song pauses, and Continue builds the picture again. Without WebGL 2, the game says that it cannot draw the highway.

### Volume

- **F-40:** A slider changes the volume of the song, also while it plays, without the volume of the computer (FR-032). It begins at 100% and is kept in this browser. The clicks of the calibration do not follow it. The loudness follows the square of the
  slider, which is an assumption.

### Diagnostic report

Requested by the owner on 2026-12-26. Agents cannot reach the MacBook or the minimum tested PC, so the owner copies the report there and passes it on when asked.

- **F-35:** The game collects the report below for the current session, in memory only. It is gone when the page is closed.

| Topic | Holds |
| --- | --- |
| Environment | Build, browser and version, refresh rate, drawing and window size, precision of the timer, and whether the page is isolated |
| Audio | Time until the files were ready and until the sound started, how many files were decoded in pieces, measured decoder delays, sample rate, late pieces and missing samples, and changes of the reported output delay |
| Song clock | Its error against the audio clock: median, 99th percentile, and maximum |
| Pauses | Cause, size of the jump, and seconds since the song began |
| Picture | Frame rate, frame times, missed frames, the longest gap, the resolution, the times that were measured to choose it, and each change of it. For the last song, also the numbers that N-5 limits |
| Input | Kind of reader, waiting time between readings, and disconnections |
| Hits | Numbers of hits, misses, and wrong strums, and how the timing differences are distributed. No position of a single note |
| Preferences | Volume, Optional Strumming, and the chosen resolution |
| Calibration | The result of each short song, their spread, the sample rate, and the values in use |
| Import | Duration, number of songs, and number of problems of each kind |
| Errors | Our own code for the kind of error, and the part of the game. Never the browser's message, which may contain a path |

- **F-36:** The player can see the report as text, and **copy it or save it to a file. Nothing else leaves the page:** the game never sends it and has no function for that.
- **F-37:** Collecting does not disturb what it measures. Its memory is reserved before a song and limited, and the text is made only when the player asks for it. If the limit is reached, the report says that something was left out.

## Non-functional requirements

- **N-1, privacy:** nothing is sent anywhere. The build is served with the headers of ADR-0015. **WebRTC is removed before any other code runs, a build that mentions it fails, and every build tests all seven ways of sending
  data.** Opening another address with data in it, and WebRTC through an empty frame, are known gaps of these protections (ADR-0015).
- **N-2, messages and reports:** the [diagnostic report](#diagnostic-report) and the console hold only numbers, versions, and fixed words of our own, never file names, paths, titles, or chart data.
- **N-3, sync:** 99% of song clock readings are within 2 ms of the audio clock over a song of five minutes. SPK-018 used this limit, and it held on the typical PC and the MacBook. That clock corrected jumps above 4 ms at once, and with
  the 12 ms of F-14 it must be measured again. This is the first agreed [sync threshold](../../testing/performance-budgets.md#metrics).
- **N-4, sound:** no late piece and no missing sample during a song.
- **N-5, frame rate:** at least 60 FPS (NFR-201), with the [limits for frame times](#limits-for-n-5), the resolution steps, the reserve, and the meaning of "repeated" that the owner approved on 2026-12-28.
- **N-6, memory:** measured and reported, without a limit. Measured on the typical PC or the MacBook, not on the minimum tested PC (owner, 2026-12-28). Whole files took 700 to 890 MB for eight stereo stems ([RES-008](../../research/findings/RES-008-whole-game-load.md)). For audio in pieces, see [Memory in a long session](#memory-in-a-long-session-n-6).
- **N-7, independence:** chart, formats, and gameplay run in Node.js without a browser, and the borders of [ADR-0005](../../decisions/0005-component-boundaries.md) are checked in every build.

### Why 70 ms

- **It is what comparable charts are played with today:** YARG uses it by default. Frets on Fire and FoFiX use about 142 ms at 120 BPM and narrow it with the tempo. Clone Hero's value is not documented in our sources
  ([RES-007](../../research/findings/RES-007-chart-model.md)).
- **It fits the measured timing.** In SPK-020, single strums scattered by 16 to 35 ms in Edge and 14 to 46 ms in Firefox, and after calibration the average was between 3.5 and 12.5 ms from zero at the last try.
  **Calculated,** for strums that scatter normally:

| Window, each side | Scatter 25 ms, average 0 / 13 ms | Scatter 35 ms | Scatter 46 ms |
| --- | --- | --- | --- |
| 50 ms | 95% / 93% | 85% / 82% | 72% / 70% |
| **70 ms** | **99.5% / 99%** | **95% / 94%** | **87% / 86%** |
| 100 ms | 100% / 100% | 99.6% / 99% | 97% / 96% |

- **Limits of this:** one player strummed along with beats, not songs. The playtest decides whether 70 ms feels right, and it is one number to change.

## User scenarios

1. **First song.** The owner opens the game, calibrates, chooses a folder, picks a song, a part, and a difficulty, clicks Play, and plays it to the end with the guitar.
2. **Only a keyboard,** as in Safari or on the minimum tested PC. The same, with keys.
3. **Headphones come loose.** The song pauses and says that the sound output seems to have changed. The owner plugs them in and continues from the same place.
4. **A damaged folder.** One of ten songs has a chart that is cut off. Nine are playable, and the tenth says what is wrong.
5. **Something is wrong on the MacBook.** The owner copies the report and passes it to the agent, who sees two pauses with jumps of 13 ms and no missed frames.
6. **The computer gets warm.** In the third song frames are missed. The picture gets softer once, without a blink, and the song goes on smoothly.

## Acceptance criteria

**Without the minimum tested PC**

- **AC-1:** Given a folder tree with synthetic songs of both formats, damaged ones, and folders without songs, when it is chosen, then every readable song is listed, every damaged one has its own message, and no file is changed.
- **AC-2:** Given an import that is still reading, when the list is shown, then it says that it is loading and counts up, and a song that is already listed can be opened. The import finishes although every request to remember a folder stays unanswered.
- **AC-3:** Given one synthetic chart per documented `.chart`, MIDI, and `song.ini` feature that this scope uses, and per case in F-8, when it is read, then notes, types, lengths, and times equal a result written by hand from the documentation, and
  unused features are reported.
- **AC-4:** Given presses at 70 ms and at 70.1 ms before and after a note, then the first two hit and the others do not, at 60 and at 240 BPM.
- **AC-5:** Given one scripted sequence of actions per row of F-23 and for F-24, when it is judged, then hits, misses, wrong strums, and combo equal the result written by hand.
- **AC-6:** Given a press inside the window that reaches the game 50 ms after it happened, then the note counts as hit. (The longest delay seen was about 20 ms, in SPK-021.)
- **AC-7:** Given a click or key press on Play, then the output is created and started before any other work, also with Safari's rule for starting sound imitated. If the output never starts, a message with a button appears within 3 seconds.
- **AC-8:** Given files whose sounds are at known positions, when they are played as Vorbis, Opus, MP3 with a tag, and MP3 from LAME without one, also with mixed sample rates, then every sound in the recorded output is within 1 ms of its place, in Edge,
  Firefox, and Safari. With assumed instead of measured delays, the test fails when Safari's decoding is imitated.
- **AC-9:** Given a synthetic song of five minutes, then N-3 and N-4 hold in Edge and Firefox on the typical PC, and in Chrome and Safari on the MacBook.
- **AC-10:** Given a recorded or simulated clock that jumps by 18 ms or more, then the song pauses within one second and continues from the same position, within 10 ms. Given busy frames without a changed device, then it does not pause, on the
  typical PC.
- **AC-11:** Given real headphones that are unplugged during a song, on the typical PC and the MacBook, then the song pauses and says why. All pauses in normal songs on the MacBook are reported.
- **AC-12:** Given a page that is hidden and shown again, then the song has paused, and continues from the same position, after the second before it was played again (F-16).
- **AC-13:** Given the owner's guitar in Edge on Windows, Chrome on macOS, and Firefox on Windows, when each fret, five chords, and both strums are played, then exactly these actions arrive, each once. In Safari the message of F-18 appears.
- **AC-14:** Given a page that is busy for 10 ms in every frame, then 99% of readings in the WebHID and WebUSB workers wait less than 4 ms.
- **AC-15:** Given a simulated player with known delays, when they calibrate, then the values are within 5 ms of these delays. Given a player who strums earlier with pictures than with sound, then the picture value stays zero.
- **AC-16:** Given two complete calibrations by the owner in one browser, then both results and their difference are reported. This has **no limit,** because the spikes do not show which one is fair.
- **AC-17:** Given saved calibration values, when the browser is restarted, then they are used. When they are deleted, then the game uses zeros.
- **AC-18:** Given the production build in Playwright's Chromium and Firefox, when a synthetic song is imported and a scripted player plays it to the end in the plain view, then the expected hits and misses are shown, and no error or policy violation occurs.
- **AC-19:** Given the same build, when all seven ways of sending data are tried, then nothing arrives at a second server or a UDP port. Without the headers, the six ways other than WebRTC arrive, and without the removal WebRTC does. A build that mentions WebRTC fails.
- **AC-20:** Given each deliberate violation of a border, a file name, or a type, then the checks fail.
- **AC-21:** Given an import with a title and paths that contain a marker, damaged files included, when all messages to the console and the diagnostic report are searched, as shown, copied, and saved, then the marker is not there.
- **AC-28:** Given a session with an import that has a damaged song, a calibration, a song with one simulated jump of the clock, and one forced error, when the report is copied and saved, then both texts are the same, hold every topic of F-35 that exists by then with the
  values of the session, and nothing was sent. After a reload, the report is empty.
- **AC-29:** Given the keyboard and Optional Strumming, then each row of F-39 holds, and with it turned off every strummed note needs its strum. The choice is there again after a reload.
- **AC-30:** Given a song that plays, when the slider moves, then the volume of the song follows at once, and it is there again after a reload.

**After the results of the minimum tested PC**

- **AC-22:** Given ADR-0010 accepted, then AC-8 and AC-9 also hold when audio is decoded in pieces, and with one file that can only be decoded whole.
- **AC-23:** Given the highway, then AC-18 passes with it, and notes, open notes, sustains, and hits are drawn from the same state as in the plain view.
- **AC-24:** Given a prepared song, then its first two seconds have no gap longer than the limit of N-5, in every browser of AC-9.
- **AC-25:** Given frames that are missed on purpose, then the resolution goes down by one step during the song and never up, no empty frame is drawn, and a fixed step stays as it is.
- **AC-26:** Given the whole game with a dense synthetic song of five minutes and eight stems, then frame rate and frame times meet the agreed limits on the typical PC, the MacBook, and the minimum tested PC.
- **AC-27:** Given their own songs, the owner plays at least one per format, with the guitar and with the keyboard, and judges timing and feel acceptable, or says what is not.

## Edge cases

| Case | Behavior |
| --- | --- |
| No song in the folder, or the form is cancelled | The list says so, or stays as it was |
| Empty, cut off, or damaged chart; text that is not UTF-8 | A message for that song; older text encodings are read ([RES-003](../../research/findings/RES-003-chart-formats.md)) |
| A song without a supported part | Listed with the reason, not playable |
| A file that was moved or deleted after the choice | A message that asks for the folder again |
| Audio shorter or longer than the chart | The song ends when both the audio and the last note are over |
| Notes before the start of the audio | The song begins earlier, in silence |
| Very large folder | Reading runs in a worker, and only charts and `song.ini` are read. 5,000 songs is the stress case |
| Too little memory for whole files | A message instead of a frozen page, as far as the browser reports it. Not tested by a spike |
| Guitar unplugged during a song | The song pauses, if the browser reports it. Not tested by a spike |
| Frames blocked for a long time in Firefox | May look like a changed device and pause. Counted under F-14 |

## Dependencies

- **Two ADRs are still Proposed,** but the [Definition of Ready](../../development/definition-of-ready.md) asks for Accepted ones. The [plan](#implementation-plan) keeps everything that depends on them in increments that wait.
- **Packages:** TypeScript, Vite, Preact, Vitest with its Playwright browser package, Playwright, and Biome, from Accepted ADRs, and the type definitions of Node.js for scripts and tests. **Three.js, with its type definitions, comes only from ADR-0017, so it is not installed before that is accepted.** Anything
  else needs the owner's approval.
- **Two known sounds** for F-12, made by our own script, about a second each. They would be **the only audio that ships with the game.** The owner approved this exception to the rule in AGENTS.md on 2026-12-26.
- **The owner:** Safari and Chrome on the MacBook, the guitar, the headphones, the minimum tested PC, and the playtest.

### Where the code lives

A new folder `feasibility/` in the root, as its own package in the workspace, with the domain folders of ADR-0005 inside. `src/` stays empty until Phase 5, and
`prototypes/` stays a place for isolated experiments. Nothing moves to `src/` without another decision by the owner. The code meets the normal quality bar, so that moving it is possible.

**Reused spike code (G5).** All of it is our own, so no third-party license is involved. It is rewritten in TypeScript, with tests, not copied as it is:

| From | Files | For |
| --- | --- | --- |
| SPK-025 | `borders.mjs`, `checks.mjs`, `violations.mjs`, `finish-build.mjs` without the offline part, `headers.json`, `serve.mjs`, `attempts.mjs`, `protections.mjs`, `src/app/no-direct-connections.ts`, and the configuration files | Skeleton |
| SPK-023 | `read.mjs` without `.sng`, `cases.mjs`, `build.mjs` | Readers and their fixtures |
| SPK-021 | `readers.mjs`, `reader.worker.mjs`, `analysis.mjs` | Guitar |
| SPK-024 | The search for songs in `library.mjs`, `import.worker.mjs` | Choosing a song |
| SPK-019 | `signal.mjs`, `make-audio.mjs`, `delays.mjs`, and the fallback in the page; later `stems.mjs`, `decoder.worker.mjs`, `player.worklet.mjs` | Audio |
| SPK-020 | `calibration.mjs`, `clock.mjs`, `detect.mjs`, the simulated player in `simulate.mjs` | Clock and calibration |
| SPK-018 | `make-audio.mjs`, `game/chart.mjs`, `game/verdict.mjs` | Measurements |
| SPK-017, SPK-022 | `highway.mjs`, `adapt.mjs`, and the change without a blink in `seamless.mjs` | Highway |
| `prototypes/shared` | Nothing for the game. Its `windows-browser.mjs` and `relay.ps1` later moved to `feasibility/scripts/`, for the checks of installed browsers. [ADR-0008](../../decisions/0008-test-tools.md) says that the measuring tool is written anew | |

## Testing strategy

Levels are those of the [strategy](../../testing/strategy.md). All content is synthetic, except in AC-27.

| Criterion | Test level or manual check |
| --- | --- |
| AC-1 | Integration in Node.js, and browser test through the form in Chromium. **Manual** in Firefox and Safari: their folder dialog cannot be automated with our tools (SPK-024) |
| AC-2 | Browser test with files that arrive slowly and an answer that never comes |
| AC-3 | Contract tests in Node.js, the same for both adapters |
| AC-4, AC-5, AC-6 | Unit tests in Node.js |
| AC-7 | Browser test in Chromium with the rule imitated. **Manual** in Safari, which only the owner can run |
| AC-8 | Automated in Edge and Firefox with our own tool. **Manual** in Safari: the owner opens the page, which judges itself |
| AC-9 | Automated in Edge and Firefox on the typical PC. **Manual** on the MacBook, for the same reason |
| AC-10 | Unit test with recorded clocks, and an automated run with busy frames in Edge and Firefox |
| AC-11 | **Manual:** a person must pull the plug, and only the owner has the MacBook |
| AC-12 | Browser test with a simulated change of visibility. **Manual** once in each browser, because automation does not really hide the window |
| AC-13 | Unit tests with recorded readings. **Manual:** a person must press the real guitar |
| AC-14 | **Manual start,** then measured by the page: it needs the real guitar |
| AC-15 | Unit test, and browser test with the simulated player |
| AC-16 | **Manual:** only a person has a player's timing |
| AC-17 | Browser test for storage. **Manual** once in Safari |
| AC-18, AC-19 | Smoke test in every build. **Manual** in Safari at the end of increment 8 |
| AC-20 | Automated with the checks |
| AC-21 | Smoke test |
| AC-28 | Unit tests for the contents and the limit, and a browser test for copying and saving. **Manual** once in Safari |
| AC-29 | Unit tests per row, and a browser test |
| AC-30 | Browser test in Chromium. **Manual** for whether the slider feels right, which needs a person |
| AC-22 | As AC-8 and AC-9 |
| AC-23 | Smoke test, and unit tests of what is drawn. **Manual** for the look, which needs a person |
| AC-24, AC-26 | Automated in Edge and Firefox on the typical PC. **Manual** on the MacBook and the minimum tested PC, which agents cannot reach |
| AC-25 | Browser test that counts empty frames, as in SPK-022. **Manual** for whether the owner sees a blink |
| AC-27 | **Manual:** feel needs a person. Notes follow the [playtest rules](../../testing/strategy.md#playtests), without titles |

Playwright's own browsers must decode Vorbis, Opus, and MP3 for AC-18. This is checked first in increment 6, and a gap is reported.

**On the minimum tested PC,** tests use a private hosted page and only the keyboard. By its host's rules a hosted page has no service worker, and whether an
audio worklet, isolation, or the folder form works there is **not known yet.** The check page of SPK-018 answers the first two. Without isolation, timers are coarser, and the report states their precision. The measurement build therefore
brings its own synthetic song. If the page cannot run the game, the minimum tested PC waits for a published build, which needs its own approval (G5).
**Sessions there must be short** (owner, 2026-12-28): the song clock is measured again only if that is possible without a session like the 30 minutes per browser of SPK-018 and SPK-022. In SPK-018, the clock
followed a jump about every eight seconds, so one or two minutes at 44.1 kHz should show the same problem (**assumption**). How this fits the five minutes of AC-26 is for the owner to decide with increment 11.

## Open questions

**None blocks increments 1 to 8.**

| Question | Blocks | Who |
| --- | --- | --- |
| Does the minimum tested PC keep up with audio in pieces, and at which resolution? | **Settled:** yes, at 1920×1080 ([measurements](#the-song-clock-in-chrome-on-the-minimum-tested-pc)) | |
| Does 12 ms also work on the MacBook and the minimum tested PC? | **Settled:** no pause without need in the final runs, since F-11 changed | |
| Which lasting change of the reported delay means a changed device? | Nothing; F-15. Increment 6 records every change of more than 1 ms that lasts a second | Agent, with the reports of AC-11 |
| Can a slower computer convert eight files for a sound device at 96 or 192 kHz? | Nothing for the proof; F-11. A limit for the rate or a faster conversion would solve it | Agent, in the specification of the full game |
| Does a calibration count for another sound device? All songs of one device now play at the same rate (F-11) | Nothing; F-26 | Agent, in the specification of the full game |
| Why did the audio clock lose 93 ms in Safari with a busy page? | Nothing; it did not come back in three runs | Agent, if a report shows it again |
| Why did Edge need 3.3 and 5.5 s to make two files ready, and 1.9 s to import 49 songs? See the [runs of the highway](#runs-of-the-highway-by-the-owner) | Nothing here; matters for the full game | Agent, with the next reports |
| Do five short songs give a repeatable calibration? | Nothing; AC-16 | Agent, with the owner's runs |
| Can the picture test show the delay of a display at all? This owner strums 40 to 69 ms earlier with pictures than with sound, which would hide a delay up to that size | Nothing; such a delay can be set by hand (F-28) | Agent; decide before increment 11 |
| Is the picture value measured with the plain view right for the heavier highway? | Increment 11; calibrate again with the highway and compare | Agent |
| Does a hosted page run the game on the minimum tested PC? | **Settled:** yes, for the measurement page, without our protection against direct connections | |
| **For the full game:** how can calibration be shorter, such as one test of each kind? See the [third run](#third-run-by-the-owner) | Nothing here; the calibration specification in Phase 5. A single song per kind would also change ADR-0011 | Agent proposes, owner approves |
| **For the full game:** how does a removed song stay away when its folder is read again (FR-016, FR-031), and how does the player get it back? | Nothing here; the library specification in Phase 5 | Agent proposes, owner approves |
| **For the full game:** when should a kept resolution be measured again, so that one slow moment does not lower it for good? See the [playtest](#playtest-by-the-owner-ac-27) | Nothing here; F-33 works as approved | Agent proposes, owner approves |
| Do the guitar on Linux and other guitar models work? | Nothing; not claimed | Open: no hardware |

## Implementation plan

Each increment ends with its tests, current documents, and a commit.

| # | Increment | Criteria | Minimum tested PC |
| --- | --- | --- | --- |
| 1 | Skeleton: folders, checks, headers, WebRTC protections, first smoke test, and the report with its environment and errors | AC-19, AC-20 | **Independent** |
| 2 | Chart model, tempo map, `.chart` and MIDI readers, fixtures | AC-3 | **Independent** |
| 3 | Hits and combo | AC-4 to AC-6 | **Independent** |
| 4 | Keyboard, and the three guitar readers | AC-13, AC-14 | **Independent** |
| 5 | Choosing a folder and a song | AC-1, AC-2, AC-21 | **Independent** |
| 6 | Audio from whole files, measured delays, song clock, pauses | AC-7 to AC-12 | **Independent,** see below |
| 7 | Calibration with the plain view, and saved values | AC-15 to AC-17 | **Independent** |
| 8 | A whole song in the plain view, results, the complete report, and the full smoke test | AC-18, AC-28 | **Independent** |
| 9 | Audio in pieces | AC-22 | ADR-0010 was accepted on 2026-12-28. **Approved to start** on the same day |
| 10 | Highway, effects, and adaptive resolution | AC-23 to AC-25 | ADR-0017 was accepted on 2026-12-28. **Approved to start** after increment 9 |
| 11 | Limits, final measurements, playtest, and the owner's go or no-go | AC-26, AC-27 | **Approved to start** by the owner on 2026-12-28 |

Each increment adds its own topics to the report. Increments 2, 3, 4, and 5 need only the first one. The sixth starts from a chosen song, the seventh needs 4 and 6, and the eighth joins all of them.

**Why increment 6 does not wait.** ADR-0010 decodes in pieces and falls back to whole files. The fallback is needed whatever the minimum tested PC shows: beside the pieces if they work, or instead of them if not. Song clock, delays, pauses, and calibration
do not depend on which one feeds the output.

### Progress

| # | State | Evidence |
| --- | --- | --- |
| 1 | Built on 2026-12-26 | **AC-19** in Playwright's Chromium and Firefox: without headers and game all seven ways arrive, with the headers alone only WebRTC, with the game nothing. Without the removal, or with headers that allow other servers, the test fails, and a build that mentions the feature is refused. **AC-20:** 117 of 117 deliberate mistakes noticed for the expected reason. The report holds environment and errors, and can be copied and saved. **Not done:** Safari, planned for the end of increment 8 |
| 2 | Built on 2026-12-26 | **AC-3:** every synthetic chart gives the result written by hand, for `.chart`, MIDI, and `song.ini`. Charts that are cut off or changed at random give a chart or a message, never another error. 35 rules were broken on purpose, one at a time, and each was noticed. **Real songs,** totals only: 135 of 138 are read, and the other 3 have no guitar or bass. All 341,489 notes equal those of the reader of SPK-023, with their types and lengths, and so do the star power and solo phrases. **Added to F-8:** a `.chart` that ends inside a section is refused like a MIDI file that is cut off, a section written twice counts as one, and a resolution that is there but cannot be read is refused. The sources do not cover these. **Not visible yet:** the page offers no songs before increment 5 |
| 3 | Built on 2026-12-26 | **AC-4, AC-5, AC-6:** unit tests with results written by hand, at least one per row of F-23 and for F-24. **Real charts,** totals only, with a simulated player: in 595 tracks of 130 songs, one who plays exactly and strums only where needed hits all 286,716 notes without a wrong strum. **Details that F-23 leaves open:** (1) A strum within 80 ms after a HOPO or tap can still hit the next note, as in YARG, and is ignored only if it hits none. If it were always ignored, that same player would lose 296 notes. The price: one who strums every note gets 30 wrong strums. (2) A HOPO or tap whose frets are still down after a strummed note counts at its own time, or when the frets move inside its window. YARG counts it when the window opens, so a strum on that note could become a wrong one. It has no press, so it is not part of the average timing. (3) A single fret together with an open note follows the rule for chords: exactly its frets. **Not visible yet:** nothing can be played before increment 8 |
| 4 | Built on 2026-12-26, [manual checks](#manual-checks-saved-for-later) done on 2026-12-27 | **F-20:** the keys go by place on the keyboard and not by letter. The first choice, A, S, D, F, and G, was an assumption, and the owner changed it on 2026-12-27. **AC-13, automated part:** unit tests with readings made from the tables of SPK-004 and SPK-021, and in the real build in Playwright's Chromium and Firefox a made-up guitar through each of the three readers. The Safari message is tested with an imitated Safari. **With the real guitar on Windows:** see the [first runs](#first-runs-by-the-owner). **Not done:** AC-13 and AC-14 in Chrome on the MacBook, and the message in Safari. The page has a guided check for both, and puts the results in the report. **F-17 in Edge:** Start was added after the first runs, and confirmed in the [second runs](#second-runs-by-the-owner) |
| 5 | Built on 2026-12-26, [manual checks](#manual-checks-saved-for-later) done on 2026-12-27 | **AC-1:** a synthetic folder tree gives the list written by hand, in Node.js and through the form in Playwright's Chromium and Firefox, and no file changes. **AC-2:** a listed song opens while other files are held back, and the import ends although requests to remember a folder get no answer. **AC-21** for an import: the marker is in no message and no form of the report. **Local samples,** totals only: 130 of 138 songs can be chosen, 5 are `.sng` files, and 3 have no guitar or bass. **5,000 synthetic songs with 20,000 files,** one run each in Playwright's browsers on WSL2, so a check and not a benchmark: all listed after 10.3 s in Chromium and 7.7 s in Firefox, and "Loading" shown within 6 ms of the browser's answer. Before that answer, Chromium itself stops the page for about 2.7 s. **Choices the specification did not cover:** `.sng` files are listed with a reason. A folder with only a reserved audio name or `song.ini` counts as a song without a chart, and other folders with music are ignored. A song without playable audio is refused in the list already, not only at the start (F-6). If one audio file is there in two formats, only one plays, Opus before Vorbis before MP3, and a note says so. Without a name in `song.ini`, the folder's name is the title |
| 6 | Built on 2026-12-26, [manual checks](#manual-checks-saved-for-later) done on 2026-12-27 | **On the typical PC, in the installed Edge 159 and Firefox 162** without a window, final version, by `/audio-check/`: **AC-8:** every sound of six files (Vorbis, Opus, and MP3 with and without a tag, from 22 to 48 kHz) within 0.01 ms, at 44.1 and 48 kHz. **AC-9,** five minutes: 99% of clock readings within 0.80 ms in Edge and 0.85 ms in Firefox, longest 1.2 and 5.0 ms, no missing sample, no false pause. **AC-10:** an output that stopped for 60 or 120 ms paused the song after 0.33 s at most, at most 4 ms from its place, and 24 s of busy frames did not. **AC-7** and **AC-12** in Playwright's Chromium and Firefox, with Safari's rule and the change of visibility imitated. With Safari's decoding imitated, the measured delays are right and assumed ones fail. **Not done:** everything in Safari and on the MacBook, and AC-11. **Assumptions:** the 2 s limit of F-10 and the countdown of 3 s. **F-15:** lasting changes of the reported delay are recorded and do not pause. **Known gap in F-12:** an MP3 file whose tag names only `Lavf`, and no encoder, is 576 samples (13 ms at 44.1 kHz) late in Firefox. Measuring it would need a third sound that ships, which is not approved. **Limit of the tests:** the virtual sound output of WSL2 itself jumps by 12 ms or more, so the game can pause there without need, and the timing is judged only in Chromium without it and in the installed browsers |
| 7 | Built on 2026-12-26, [manual checks](#manual-checks-saved-for-later) done on 2026-12-27 | **AC-15:** a simulated player with known delays, who hears by the clock of the output and sees what is painted, plays shortened calibrations (three songs of each kind, eight beats). In the installed Edge 159 and Firefox 162 without a window, and in Playwright's Chromium, every value is within 5 ms of the known delays; in the two installed browsers within 1 ms. For the player who strums earlier with pictures, the picture value stays zero. This covers the game's own arithmetic and clocks, not a real display or real headphones. **AC-17, first part:** values set by hand survive a restart of Playwright's Chromium and Firefox, and are zero after they are deleted. If the browser saves nothing, zeros and values set by hand still work. **Not done:** AC-16, AC-17 in Safari, and everything with a person. **Left for increment 8:** presses and notes do not use the values yet, because nothing can be hit before then. That completes AC-17. **Choices the specification did not cover:** songs with sound and with pictures take turns, the results stay hidden until the end so that they do not influence the player, and a finished calibration saves its values at once. **Assumptions:** besides the five songs of 24 beats, the 0.6 s between beats |
| 8 | Built on 2026-12-27, [manual checks](#manual-checks-saved-for-later) done on 2026-12-27 | **AC-18:** in the production build, a scripted player plays the same synthetic song as `.chart` and as MIDI to the end, with every kind of note, one miss, and one wrong strum. The course of the combo and the results equal those written by hand, in Playwright's Chromium with its own sound output, and in its Firefox with an **imitated** one, because Firefox has no sound on this WSL2. So the installed Edge 159 and Firefox 162 on Windows also played a song of 24 notes with their real output, without a window: all hit, no pause, presses on average at most 1.6 ms from their notes. **AC-28:** a session with an import, a calibration, a jump of the clock, and an error, with an imitated output: the report as shown, copied, and saved is the same, holds every topic, and is empty after a reload. **AC-17, second part:** saved values correct presses that would otherwise be 80 ms outside of the window. **Real charts,** totals only: with a simulated player whose delay is calibrated, all 286,716 notes of 595 tracks are hit, also with 2,946 pauses in between. **Not done:** everything in Safari and on the MacBook, and everything with a person. **Choices the specification did not cover:** (1) A strum during the countdown is not wrong, but notes right at the place of the pause can already be hit. (2) A song ended early shows the results so far. (3) Calibration values count from the next start or Continue. (4) Missed frames are counted against the refresh rate of the display. (5) Disconnecting any controller that is read pauses the song, also if the keyboard is used. **Not limits:** the picture is still the plain one, so its frame times say nothing about N-5 |
| 9 | Built on 2026-12-28, [manual checks](#manual-checks-saved-for-later) done on the same day | **AC-22 on the typical PC, in the installed Edge 159 and Firefox 162** without a window, final version, by `/audio-check/`. **As AC-8:** every sound of the six files within 0.01 ms at 44.1 and 48 kHz, also with one file that can only be decoded as a whole, and with a pause and Continue in between. **As AC-9:** eight files in pieces for five minutes, four of them converted to another sample rate: 99% of clock readings within 0.60 ms in Edge and 0.70 ms in Firefox, no late piece, no missing sample, no pause. With Safari's decoding imitated, the measured delays are right and assumed ones fail. **Local samples,** totals only: of 214 audio files, 213 decode to exactly the same samples as before and one differs by less than 0.001. Decoding takes about four times as long as for whole files, 0.6 s for a minute of sound, but hardly delays the start: eight files were ready after 0.7 s. **Decoded as a whole instead:** Ogg files with several streams, more than two channels, or positions that begin late, Opus with a volume correction, MP3 with damage in the middle, and everything if the browser cannot decode in pieces. **Memory:** see [below](#memory-in-a-long-session-n-6). **On the MacBook,** Chrome and Safari [passed too](#on-the-macbook). **Limit of the tests:** a file that breaks after the song began is silent from there on, and counted as damaged |
| 10 | Built on 2026-12-28, [manual checks](#manual-checks-saved-for-later) done, the last one on 2026-12-29 | **AC-23:** AC-18 passes with the highway in Playwright's Chromium and Firefox. Unit tests check what is drawn from the state of the game, and pictures of it a note, a sustain, and a hit note. **AC-24 on the typical PC, in the installed Edge 159 and Firefox 162,** hidden windows: no gap above 22.4 ms in the first two seconds, with a limit of 50 ms, and all other limits of N-5 hold. The [owner's runs](#runs-of-the-highway-by-the-owner) in visible windows confirm it. **AC-25:** a browser test goes down one step at a time, never up, with no empty frame, and a fixed step stays. With missed frames on purpose, both installed browsers did the same. Measurements and limits are [below](#highway-and-frame-times). 17 of 17 deliberate mistakes in the rules for drawing were noticed, one of them only after its test was made stricter. The new tests gave the same result in five runs. **Limits of the tests:** the test browsers have no graphics chip, so tests of whole songs leave the drawing itself out, and only the tests of the highway draw. **On the MacBook,** all limits of N-5 [hold too](#on-the-macbook). **Not done:** seeing the resolution go down on the MacBook, and the minimum tested PC |
| 11 | Measured and played on 2026-12-29. The owner decided to go on the same day | **AC-26:** all limits hold for [five minutes](#the-measurement-page-ac-26) on the typical PC and the MacBook, and for **two minutes instead of five** on the [minimum tested PC](#the-song-clock-in-chrome-on-the-minimum-tested-pc), where tests must be short. **AC-27:** the owner found [timing and feel right](#playtest-by-the-owner-ac-27). **Not examined:** whether the picture value of the calibration fits the highway, and whether the picture test shows the delay of a display |

### Memory in a long session (N-6)

On 2026-12-28, on the typical PC, in the installed Edge 159 and Firefox 162 without a window. The real build plays the same song with eight MP3 files again and again, chosen through the form, and pauses each one once. Memory is that of
all processes of the browser, by `scripts/windows-memory-check.mjs`, near the end of each song:

| | Edge | Firefox |
| --- | --- | --- |
| Whole files (increment 8), 3 songs of 75 s | 553 to 570 MB | 916 to 926 MB |
| In pieces, first version, 20 songs of 75 s | 385, at the end 406 MB | 806, at the end **1,057 MB** |
| **In pieces, final version,** 20 songs of 45 s | 420, at the end 431 MB | 843, 788, at the end 864 MB |
| The same, 20 s after the last song | 362 MB | 745 MB |

- **The growth in Firefox was memory that it had not cleaned up yet, not a leak.** In a small test, everything came back after 45 s without a song. Closing the port of the player, as SPK-018 proposed, was not enough. Now a stopped player
  also hands its pieces back at once: the growth over 30 short starts fell from 285 to 48 MB.
- **Firefox still grows by 4 to 5 MB per song** while songs follow each other without a break, and falls below its first value afterwards.
- **Limits:** whole files need more memory the longer a song is, and pieces do not, so the difference is larger for real songs. There is no limit to pass or fail (N-6).

### False jumps with long sound buffers

On 2026-12-28, on the typical PC, hidden windows. **The proposal below was approved by the owner on the same day** and is in use.

**Reproduced.** The game's own playback for 40 s, with the browser asked for a longer sound buffer than the game uses. Firefox ignores that request:

| Requested buffer | Edge 159 on Windows | Playwright's Chromium on WSL2 |
| --- | --- | --- |
| The game's own (shortest) | No pause | No pause |
| 20 ms | No pause | No pause |
| 40 ms | No pause, but 99% of readings only within 2.10 ms, so N-3 is missed | The same, 2.30 ms |
| 80 ms | **Paused after 21.4 s,** jump of −13.3 ms | **Paused after 0.4 s,** jump of 13.3 ms |

The recordings of [SPK-018](../../../prototypes/SPK-018-minimum-pc/README.md) on WSL2 at 20 and 40 ms also give false jumps with this clock. New recordings at these sizes did not.

**Approved proposal: the limit is 12 ms, or the size of the steps of the audio clock if that is larger.** The step is the 10th percentile of the steps in the last 3 to 6 seconds. Three other rules were compared on 56 recordings and 47 simulations of 300 s:

| Rule | Recordings with a false jump | Simulations with a false jump |
| --- | --- | --- |
| Now: 12 ms | 8 | 10 |
| The jump must last 300 ms | 5 | 9 |
| Compare spans of 600 ms | 4 | 6 |
| **Proposed: 12 ms or the size of the steps** | **0** | **0** |

- **With steps up to about 12 ms nothing changes:** all 37 simulated losses of 18 to 60 ms were still noticed. Every browser measured here with the game's own buffer is in this group.
- **The price, with longer steps:** real losses are missed more often. Noticed were 5 of 66 losses of 18 ms, 22 of 24 ms, 30 of 35 ms, and 54 of 60 ms. The browser's own events for a changed device still pause the song.
- **In the game's own code,** the 56 recordings again give no false jump, and with the game's own buffer all 112 simulated losses of 18 to 60 ms were noticed.
- **A slow picture can raise the limit too.** The clock is read once in a frame, so its steps never look shorter than a frame. At fewer than 60 frames per second, a loss of 18 ms may go unnoticed (**not measured**).
- **It does not repair N-3** at 40 ms. The game asks for the shortest buffer, so this matters only where the system gives a longer one.

### Highway and frame times

On 2026-12-28, on the typical PC, in the installed Edge 159 and Firefox 162, final version, one browser at a time: a song of 20 seconds with eight files and a dense chart. **The windows were hidden,** so the frame times show what the game can do, but are not a final measurement. The rate of hidden
windows changed from run to run without a known cause.

| Browser and resolution | Frames per second | 99% of frames below | Longest gap, whole song | Longest gap, first two seconds | 99% of clock errors below |
| --- | --- | --- | --- | --- | --- |
| Edge, 1080 | 141 | 20.6 ms | 20.7 ms | 11.1 ms | 0.65 ms |
| Edge, 1440 | 180 | 5.7 ms | 11.2 ms | 5.7 ms | 0.20 ms |
| Firefox, 1080 | 174 | 11.2 ms | 27.7 ms | 11.1 ms | 0.35 ms |
| Firefox, 1440 | 123 | 11.2 ms | 16.7 ms | 11.1 ms | 0.55 ms |

- **Automatic** chose 1080, the largest step that fits, in both browsers. A later run with the limits below kept all of them: Edge 180 and Firefox 176 frames per second, 99% of frames below 5.7 and 11.2 ms, none longer than 25 ms, and at most 22.4 ms in the first two seconds.
- **Frames missed on purpose,** with 30 ms of extra work in each: both browsers went from 1080 to 900, 720, and 540, about two seconds apart. No song paused. In Firefox 99% of clock errors were then below 2.45 ms, which misses N-3.
- **Corrected: the clocks after the preparation.** Preparing the picture keeps the page busy for about a second, and the next readings were just as old. In Edge the first gap of the song then looked 1.1 s long, and in Firefox 99% of clock errors were only below 13 to 22 ms. The song now waits for a
  new reading and a second frame.
- **A lower resolution helps only if the graphics chip is too slow.** If something else keeps the computer busy, the game still goes down, and keeps that step until it measures again.

#### Limits for N-5

**Approved by the owner on 2026-12-28.** Each is measured in a visible window at the refresh rate of the display. "Late" means longer than 25 ms, which is one and a half frames at 60 FPS.

| What | Limit | Measured so far |
| --- | --- | --- |
| Frame rate over a song | At least 60 FPS, where 59.5 counts as 60 | Typical PC 123 to 180. MacBook at 1080 only 42 to 49 (SPK-018), so it must go down |
| Frame times | 99% below 25 ms, after the last change of resolution | Typical PC at most 20.6 ms |
| Late frames | At most 6 in a minute, after the last change of resolution | Minimum tested PC at 1080 none (SPK-018, SPK-022). Typical PC none or one in 20 s |
| First two seconds (AC-24) | No gap above 50 ms | At most 22.4 ms. Without preparation 0.1 to 1 s |
| Steps | 540, 720, 900, 1080, 1260, and 1440 lines, never larger than the picture on the screen | All drawn here except 1260 |
| Reserve | The measurement may use 75% of a frame at 60 FPS, which is 12.5 ms | Minimum tested PC at 1080 about 5 to 6 ms. MacBook 10.4 ms at first and 14.8 to 17.6 ms later, so there the reserve alone is not enough |
| "Repeated" (F-33) | 3 late frames in a second, in two seconds in a row | The game goes down after about two seconds |

One or two late frames in every second would miss the limit for late frames without lowering the resolution. A stricter rule would also go down after short disturbances that have nothing to do with the resolution. The report shows such a case.

### Manual checks saved for later

The owner decided on 2026-12-26 to do the manual checks on the typical PC and the MacBook together, once the work cannot continue reliably without them. Until then, the criteria below stay open, and each increment
adds its own checks here.

**None is open.** The results are below. These were the ones of increment 11:

1. **Minimum tested PC,** plugged in, Chrome and Firefox: the hosted [measurement page](#the-measurement-page-ac-26), full screen, "Automatic", two minutes in each (AC-24, AC-26). done. Every limit holds, in Chrome [since songs play at the rate of the sound device](#the-song-clock-in-chrome-on-the-minimum-tested-pc).
2. **MacBook,** Chrome and Safari: [done](#the-measurement-page-ac-26).
3. **Typical PC,** Edge and Firefox: [done](#the-measurement-page-ac-26). A person must start it there, because Windows opens the window of a script behind the others.
4. **Playtest (AC-27):** [done](#playtest-by-the-owner-ac-27). The plan was: one `.chart` song and one MIDI song, each with the guitar and with the keyboard. Four songs, at least one of them with fast parts, and the report after each device. Questions:
   - Do the notes feel in sync with the music, and does a hit count when it should? Is 70 ms too strict or too loose?
   - Are strums, chords, hammer-ons, taps, open notes, and sustains right? Does the guitar feel different from the keyboard?
   - Is the highway easy to read in fast parts? Does anything distract or stutter?
   - Is anything so wrong that production should not start before it is solved?

### First runs by the owner

On 2026-12-27, on the typical PC with the real guitar, build `a6f573f`, one session per browser. The numbers come from the diagnostic reports.

| | Edge 159, WebHID | Firefox 162, Gamepad API |
| --- | --- | --- |
| **AC-13:** frets, chords, and strums of the guided check | All 12 steps as expected | All 12 steps as expected |
| Start | **Not recognized** | As expected |
| **AC-14:** waiting time with a busy page, 99% below | 2.0 ms, met | 9.95 ms. No criterion: this reader is on the page |
| Whole songs played | 2: 69 hits, 3 misses, 3 wrong strums | 1: 382 hits, 6 misses, 8 wrong strums |
| Average timing with the calibration, and scatter | 17.0 and 14.7 ms early, 18.8 and 28.6 ms | 2.2 ms early, 20.2 ms |
| Song clock, 99% below | 0.25 ms | 0.15 ms |
| False pauses and missed frames of the plain picture | None | None |
| Calibration with sound: result, and distance between the five songs | -35.2 ms, 36.1 ms | -37.8 ms, 34.9 ms |
| Calibration with pictures: the same | -104.1 ms, 25.2 ms | -77.6 ms, 46.0 ms |
| Values in use | Sound -35 ms, picture 0 | Sound -38 ms, picture 0 |

The owner noticed no stutters, no crackling, and no notes beside the music, found about -30 ms right for the sound, and the result with pictures unusually early.

- **Start in WebHID.** In that step, byte 6 changed to 128, back to 0, and then to 64. The frets are the bits 1, 2, 4, 8, and 16 of that byte, in the usual order of Xbox controllers (A, B, X, Y, left shoulder). **Hypothesis:** the
  order goes on, so 64 is Select and 128 is Start. The game now pauses with 128. A press of Start alone must confirm it.
- **Early strums with pictures are not new.** In [SPK-020](../../../prototypes/SPK-020-playable-timing/README.md) they came about 65 and 94 ms early in Edge. The value for pictures stays at zero, so nothing in a song changes. **Hypothesis**
  for a part of it: the bar is 14 pixels high and moves at 227 pixels per second, so its lower edge touches the line 40 ms before its middle arrives. Whoever strums at the first touch is that early.
- **AC-16 stays open.** There is one calibration per browser. The two sound results are 2.6 ms apart, but they are from different browsers. The songs of one calibration have a standard deviation of about 14 ms, which gives the median of five a
  standard error of about 8 ms (calculated for a normal distribution).

### Second runs by the owner

On 2026-12-27, on the same PC with the same guitar, build `7c4e268`, one session per browser.

| | Edge 159, WebHID | Firefox 162, Gamepad API |
| --- | --- | --- |
| Guided check, with Start | All 13 steps as expected, one on the second try | All 13 steps as expected |
| **AC-14:** waiting time with a busy page, 99% below | 2.0 ms, met | 10.0 ms. No criterion |
| Songs | 2 to the end: 680 hits, 48 misses, 33 wrong strums | 1 ended early: 260 hits, 106 misses, 75 wrong strums |
| Average timing | 8.1 and 4.1 ms early | 12.9 ms early |
| Page hidden | Paused once | Paused three times. **The first time, the sound went on for about a second,** the owner noticed |
| Guitar unplugged during a song | Paused | Paused twice |
| Jump of the audio clock | Paused once, at -33.6 ms | Paused once, at -61.8 ms |
| Calibration with sound: results | -54.0, then -34.2 ms | -37.4 ms |
| Calibration with pictures: results | -81.0, then -74.2 ms | -69.4 ms |

- **Start in WebHID is bit 128** of byte 6, and Select is 64. The owner confirmed that they had pressed Start and then Select in the first runs, and Start alone now passes its step.
- **AC-16 is reported:** two calibrations in a row in Edge differ by 19.8 ms with sound and by 6.7 ms with pictures. The five songs with sound of one calibration differed by up to 99.7 ms. The median kept single bad songs out of the result: one
  at +7.8 ms in Edge, and one at +52.5 ms with a scatter of 129 ms in Firefox. F-27 did not repeat that one, because it counts strums and not their scatter.
- **AC-11 is met on this PC:** each browser paused once for a jump of the clock, and the owner confirmed that they had unplugged the headphones. So these were no false pauses.
- **AC-1 in Firefox:** the owner cancelled the folder dialog, and the songs stayed in the list.
- **F-15:** without a changed device, the reported delay in Edge rose from 40 to 48 ms for more than a second, twice. A limit must be larger than that.
- **The late pause in Firefox was not explained by a script** (see the [third run](#third-run-by-the-owner))**.** In the installed Firefox without a window, five switches of the tab by a script were reported after 11 to 32 ms, and the output was closed at most 6 ms later, also the first time. That is one
  run and not a click in a real window. The report now says how long after losing the focus the page was hidden, and how long closing the sound took.

### Third run by the owner

On 2026-12-27, build `d010eff`, in Firefox 162 on the same PC, to explain the late pause.

- **Firefox itself waits 300 ms.** The page was hidden 301 and 300 ms after it had lost the focus, and closing the sound took 10 ms at most. Firefox's tab switcher keeps the old tab active for a time that is
  [300 ms by default](https://github.com/mozilla-firefox/firefox/blob/3fef6c5aaf74a00c8b1edd81f886eedc4129f61e/browser/components/tabbrowser/AsyncTabSwitcher.sys.mjs#L21) (Fact, read in the main branch and not in version 162). That this causes the wait is an
  inference from the equal numbers. The second that the owner first noticed was an impression, they say now, and this time it was shorter.
- **The game does not pause sooner.** Losing the focus would tell it at once, but would also pause a song that is still visible, for example beside another window. The song continues from where the pause came, so nothing is skipped.
- **How much more than one calibration song helps this player,** calculated from the five calibrations of the first two runs, with 25 songs of each kind. The distance is from the median of all songs of that kind, -37.8 ms with sound and -77.6 ms
  with pictures:

  | Result of | Sound: typical, longest distance | Sound: more than 15 ms away | Pictures: typical, longest distance | Pictures: more than 15 ms away |
  | --- | --- | --- | --- | --- |
  | One song | 9.4 ms, 90.3 ms | 10 of 25 | 9.5 ms, 36.6 ms | 8 of 25 |
  | Five songs | 2.6 ms, 16.2 ms | 1 of 5 | 3.4 ms, 26.5 ms | 1 of 5 |

  This is one player on one PC, and the songs of all calibrations are assumed to have the same true value. The song at +7.8 ms had a normal scatter, so one song alone does not show that it is wrong. A second one does.

### Runs on the MacBook by the owner

On 2026-12-27, build `74efc25`, Chrome 159 with the guitar and Safari 26.2 with the keyboard. The numbers come from the diagnostic reports and `/audio-check/`.

| | Chrome 159, WebUSB | Safari 26.2, keyboard |
| --- | --- | --- |
| **AC-8:** positions | Within 0.01 ms | **Failed for Vorbis,** see below |
| **AC-9:** five minutes, clock 99% below | 0.30 ms, no missing sample, no pause | 0.15 ms, no missing sample, no pause |
| **AC-10:** output stopped for 60 and 120 ms | Paused after 0.32 s, 0.6 ms from its place at most | Paused after 0.30 s, 0.5 ms from its place at most |
| **AC-10:** busy frames | No pause | **Paused** at 5.4 s, for a jump of -92.7 ms |
| **AC-13:** guided check | **Two of five chords not as expected,** also on the second try: an extra yellow, and yellow twice | The message appears |
| **AC-14:** waiting time with a busy page, 99% below | 2.0 ms, met | No guitar |
| Average timing in songs | 6.1, 7.6, and 3.2 ms late | **27.3 ms late** |
| Calibration: sound, pictures | -51.7, -61.9 ms | -63.0, -20.3 ms |
| Values in use | Sound -52 ms, picture 0 | Sound -63 ms, picture 43 ms |

**Met, by the owner's list and the reports:** AC-1, AC-7, AC-15, AC-17, AC-18, AC-19, and AC-28 in Safari, AC-11 in Chrome, AC-12 in both, and the pause when the guitar is unplugged. No song paused without a reason in either browser.

- **Vorbis in Safari was corrected by the wrong amount.** The game measured -704 samples with its own sound, where SPK-019 had found -128. The cause is the sound: it was so short that it fitted into a single Ogg page, whose blocks hold 576 samples more
  than the page states. 704 is exactly 128 + 576. Safari seems to cut that surplus from the start, when it belongs to the end. So every normal song was corrected by 576 samples too many, 13.1 ms at 44.1 kHz. **The error reported for Opus was the same
  one:** the Vorbis sound of another file came 13.06 ms late and so into the search for the Opus sound, 20 ms after it, which gives the 6.94 ms that were reported. The sound now has four pages, and a test keeps it so. All 196 Vorbis files with sound in the
  samples begin like those of SPK-019. **Confirmed in Safari in the [second run](#second-run-on-the-macbook-by-the-owner).**
- **The calibration ran at 48 kHz and the song at 44.1 kHz.** Safari reported an output delay of 20.7 ms at 48 kHz in the audio check, and of 2.0 ms in the song. **Hypothesis:** this difference of 18.7 ms and the 13.1 ms from above made the presses late in Safari: together
  31.8 ms, and 27.3 ms were measured. Both now use the rate of the song (F-26), and the report shows it.
- **The pause with busy frames in Safari is not explained.** One run cannot tell whether the sound was really interrupted. The check now measures one second later whether the clock is still behind.
- **AC-13 stays open in Chrome.** Every single fret, the other three chords, and both strums were right. The reports cannot tell a finger that touched yellow from a fault of the reader.
- **`/check` made the game pause at once,** as the owner noticed, and it does so in Chromium too. The page of the check added a frame with the name `hidden`, which browsers then give as `document.hidden`. Only that page was affected. The frame has another name now, and a test covers it.

### Second run on the MacBook by the owner

On 2026-12-27, build `fd894e8`, the same browsers.

| | Result |
| --- | --- |
| **AC-8** in Safari | **Met.** Every sound of six files within 0.01 ms, at 44.1 and 48 kHz. Vorbis is now measured as -128 samples, as in SPK-019 |
| **AC-10** in Safari, busy frames | No pause in three runs of 24 s |
| **AC-13** in Chrome | **Met.** All 13 steps as expected, on the first try. The owner confirmed that a finger had touched the wrong fret before |
| **AC-14** in Chrome | 2.0 ms, met again |
| Songs in Safari with the keyboard | Two to the end: 456 hits and 76 misses, 55 hits and 15 misses. One ended early by the owner. No pause and no missed frame |
| Average timing in Safari | 13.3 ms late, 8.3 ms early (the song ended early, 10 hits), and 7.8 ms late. It was 27.3 ms late before |
| Calibration in Safari | Sound -64.9 ms, pictures -23.2 ms, at 48 kHz. The five songs with sound differ by 61 ms |
| **AC-29, AC-30** | Tried by the owner: Optional Strumming seems right. The volume stood at 50% in the report, and no problem was mentioned |

- **The correction of the Vorbis delay is confirmed (F-12).**
- **The rate as a cause is not confirmed (F-26).** Safari reported 2.0 ms of output delay at 48 kHz this time, and 20.7 ms before, so the reported delay does not depend on the rate alone. Calibrating at the rate of the song stays, because it does no harm.
- **The late average that is left cannot be blamed on the game or the player.** It is far smaller than the 61 ms between the five calibration songs.
- **The pause with busy frames did not come back,** so its cause stays unknown.

### Runs of the highway by the owner

On 2026-12-28, on the typical PC, build `978b80d`, in visible windows at 1920×1080 and 180 Hz. In each browser one whole song in full screen, and one that was paused to change from 1080 to 720 lines and back. Played with the keyboard. The numbers come from the diagnostic reports.

| | Edge 159 | Firefox 162 |
| --- | --- | --- |
| Frames per second | 180 | 180 |
| 99% of frames below | 5.65 ms | 5.55 ms |
| Frames longer than 25 ms, in both songs that were judged | 0 | 0 |
| Longest gap in the first two seconds | 11.1 ms | 11.1 ms |
| Song clock, 99% of errors below | 0.20 ms | 0.25 ms |
| Late pieces, missing samples, pauses that the owner did not ask for | 0 | 0 |
| First song: hits and misses, timing, scatter | 308 and 0, 10.6 ms late, 21.5 ms | 306 and 2, 4.1 ms early, 20.6 ms |
| Second song: hits and misses, timing, scatter | 1296 and 105, 19.0 ms late, 26.1 ms | 1349 and 52, 5.2 ms late, 25.8 ms |
| Time until the files were ready | **3.3 and 5.5 s** | 0.7 and 0.9 s |
| Import of 49 songs | **1.9 s** | 0.2 s |

- **AC-23 and AC-24 are met on the typical PC,** and so are all limits of N-5. The owner found the look right, the song in sync, and the stars turning clockwise. The changes of resolution looked right too.
- **Corrected after these runs, both seen by the owner:** the picture disappeared for a moment on Continue, and the countdown showed the flames of notes that were already hit, without the notes. The report now also judges a song only from a change of resolution that the player made in a pause.
- **Two tests failed at random, both for the same reason,** found while checking this correction. On a busy test computer the clock of the sound output really jumps, and the song pauses. The tests of the highway then looked at a paused picture (6 of 16 runs under heavy load), and the check
  of the positions waited forever (3 of 36). The first now use an imitated output, and the second goes on after such a pause and counts it. Afterwards none of 60 and none of 48 runs under load failed.
- **Edge was slow to load.** The cause is not known. Its import took 0.14 and 0.19 s in earlier runs with 30 and 58 songs, so it is not always slow. A first reading of the files from the disk is one possible reason (**hypothesis**).

#### On the MacBook

On 2026-12-28, build `ac2d026`, 60 Hz, "Automatic" and then a fixed 1080. In each browser the same song twice, 90 seconds with one audio file, played with the keyboard. This build still had the silent countdown after a pause.

| | Chrome 159 | Safari 26.2 |
| --- | --- | --- |
| Resolution that "Automatic" used | 1080 | 1080, from an earlier session |
| Frames per second | 60.0 | 60.0 |
| 99% of frames below | 17.65 ms | 18.05 ms |
| Frames longer than 25 ms, in a minute | 0 | 1.3, then 0 |
| Longest gap in the first two seconds | 17.7 ms | 44.0 ms, then 18.0 ms |
| Song clock, 99% of errors below | 0.35 ms | 0.15 ms |
| Late pieces, missing samples, pauses that the owner did not ask for | 0 | 0 |
| Hits and misses | 199 and 14, 204 and 9 | 202 and 11, 206 and 7 |
| `/audio-check/`, positions: worst sound | 0.007 ms | 0.008 ms |
| `/audio-check/`, eight files in pieces for five minutes: 99% of clock errors below | 0.25 ms | 0.35 ms |

- **AC-22 is met in Chrome and Safari.** No sample was missing, no piece was late, and nothing paused by itself.
- **AC-24 and all other limits of N-5 are met,** with little room in Safari: 44 ms of 50. It happened once, in the first song of the session or after one of its pauses. The cause is not known.
- **The resolution never went down,** so whether such a change blinks for a person (AC-25) was not seen in these runs. It was [seen later](#the-measurement-page-ac-26). The 42 to 49 FPS of an earlier spike did not come back at 1080.
- **AC-23 is met on the MacBook:** the owner found the look right, the song in sync, and the stars turning clockwise.

**A song with four audio files,** on the same day, build `6bb84a2`, "Automatic", which chose 1080 in both. Almost five minutes in each browser, with several pauses, and so with the new way back after a pause (F-16). No song folder in the owner's samples has more than four files.

| | Chrome 159 | Safari 26.2 |
| --- | --- | --- |
| Frames per second | 60.0 | 60.0 |
| 99% of frames below | 17.65 ms | 18.05 ms |
| Frames longer than 25 ms, in a minute | 0 | 0.4 |
| Longest gap in the first two seconds after a start | 17.7 ms | 28.0 ms |
| Song clock, 99% of errors below | 0.30 ms | 0.15 ms |
| Files ready after | 0.19 s | 0.16 s |
| Late pieces, missing samples, pauses that the owner did not ask for | 0 | 0 |
| Pauses by the owner | 7 | 4 |
| Hits and misses | 857 and 34 | 830 and 49 |

- **The way back after a pause (F-16) is right in both browsers,** says the owner: it felt natural, the music came back without losing anything, and a sustain that was paused in the middle could be played on.
- **All limits hold,** also right after going back, when the pieces of four files must be there within half a second.
- **Eight files together with the highway** were measured on the typical PC only, with a synthetic song.

### The measurement page (AC-26)

`/audio-check/whole-game.html` is the real game with a dense synthetic song of two or five minutes, eight files, and a made-up player. It judges its own report by N-3 to N-5. A private hosted copy brings the same page to the minimum tested PC and the MacBook, and saves
the text of the report beside the page. It holds no content of the owner. The game itself still sends nothing. The page can also slow the game down for four seconds, so that a person can see the resolution go down (AC-25).

**Five minutes on the typical PC,** 2026-12-28, build `e06b9be`, one run each, started by the owner in full screen on a display of 180 Hz. **AC-26 holds there:**

| | Edge 159 | Firefox 162 |
| --- | --- | --- |
| Verdict | Every limit holds | Every limit holds |
| Drawn at, chosen by the game | 1920×1080 | 1920×1080 |
| Frames per second | 180.0 | 180.0 |
| 99% of frames below, longest gap at the start | 5.65 ms, 5.6 ms | 5.55 ms, 5.6 ms |
| Frames longer than 25 ms | 0 | 0 |
| Work of the game in a frame, 99% below, longest | 0.65 ms, 1.53 ms | 1.35 ms, 8.62 ms |
| Song clock, 99% of errors below | 0.20 ms | 0.20 ms |
| Late pieces, missing samples, pauses | 0 | 0 |
| Notes hit | 1850 of 1850 | 1850 of 1850 |

Hidden windows passed too, with build `1de38b7`. A window behind another one is no measurement: Edge then drew only 88 frames per second at 540 lines.

**Five minutes on the MacBook,** 2026-12-29, build `816236b`, 60 Hz, one run each by the owner. **AC-26 holds there too:**

| | Chrome 159 | Safari 26.2 |
| --- | --- | --- |
| Verdict | Every limit holds | Every limit holds |
| Drawn at, chosen by the game | 1920×1080 | 1920×1080 |
| Frames per second | 60.0 | 60.0 |
| 99% of frames below, longest gap at the start | 17.65 ms, 17.7 ms | 18.05 ms, 29.0 ms |
| Frames longer than 25 ms | 0 | 1 |
| Work of the game in a frame, 99% below, longest | 2.25 ms, 2.76 ms | 2.45 ms, 3.52 ms |
| Song clock, 99% of errors below | 1.30 ms | 0.30 ms |
| Late pieces, missing samples, pauses | 0 | 0 |
| Notes hit | 1850 of 1850 | 1850 of 1850 |

**The resolution goes down without a blink (AC-25).** In two more minutes in each browser, slowed down on purpose for four seconds, it went from 1080 to 900 and to 720 lines, two seconds apart. The owner watched and saw no blink. The songs did not pause, all 725 notes were hit, and
the rest of each song ran at 59.9 frames per second.

The hosted copy also passed in both browsers of the typical PC with a song of 20 seconds, served without isolation. The timer steps are then 0.1 ms in Edge and 1 ms in Firefox.

**The hosted copy leaves one protection out:** the removal of WebRTC ([ADR-0015](../../decisions/0015-serving-and-privacy.md)). On 2026-12-29 the owner opened it, and the game refused to start, because names of WebRTC there cannot be removed. The refusal is right for the game,
so the game keeps it. The copy may go without it, since it plays only the synthetic song and is never offered as the game. A test runs the copy under the same condition.

### The song clock in Chrome on the minimum tested PC

**Found, corrected, and confirmed there on 2026-12-29.** Before the correction, AC-26 failed there in Chrome with songs at 44.1 kHz. Runs of two minutes by the owner with the hosted copy, full screen, build `816236b`:

| | Firefox 161 | Chrome 159, first run | Chrome 159, second run |
| --- | --- | --- | --- |
| Verdict | Every limit holds | **N-3 fails** | **N-3 fails, and a false pause** after 88.9 s, jump of −12.2 ms |
| Song clock: median, 99%, longest error | 0.20, 0.60, 0.82 ms | 0.70, **4.30**, 5.00 ms | 0.75, **4.40**, 5.17 ms |
| Lasting changes of the reported output delay | 0 | 30, between 32 and 56 ms | 11, between 32 and 48 ms |
| Frames per second at 1920×1080, frames longer than 25 ms | 60.0, 0 | 60.0, 0 | 60.0, 0 |
| 99% of frames below, longest gap at the start | 17.15 ms, 17.2 ms | 16.80 ms, 16.8 ms | 16.80 ms, 16.8 ms |
| Late pieces, missing samples | 0 | 0 | 0 |

- **It is not chance.** The song at 44.1 kHz of [SPK-018](../../../prototypes/SPK-018-minimum-pc/README.md) failed there in Chrome with nearly the same numbers: median 0.66 ms, 99% below 4.19 ms. So three of three runs at 44.1 kHz fail.
- **The limit for jumps is not the cause,** as SPK-018 assumed. The error is as large without a single jump. The higher limit only hides most of the jumps.
- **The cause is the sample rate (verified there).** The computer's output runs at 48 kHz, and the browser converts a song at 44.1 kHz. The raw clock was recorded for 40 s at each rate on the same day, build `0c8636d`:

| Chrome on the minimum tested PC | 44.1 kHz | 48 kHz |
| --- | --- | --- |
| Shape of the raw clock | Runs ahead by about 1.2 ms in each second, and falls back by about 10 ms every 8 to 9 s | Even |
| Song clock on the recording: median, 99% of errors below | 0.70 ms, **4.35 ms** | 0.15 ms, 0.50 ms |
| The same with `getOutputTimestamp()` instead | 0.75 ms, **4.25 ms** | 0.60 ms, **3.35 ms** |
| Whole game for two minutes: verdict, 99% of errors below | **N-3 fails,** 4.30 and 4.40 ms | **Every limit holds,** 0.45 ms |

No sound was lost, so what is heard should stay even (**inferred**, not measured). Edge and Chrome on the typical PC, which also runs at 48 kHz, do not show the saw shape.

**Rule, approved by the owner on 2026-12-29: every song plays at the rate of the sound device (F-11),** and our own code converts files with another rate. It also changed one line of [ADR-0010](../../decisions/0010-audio-playback.md).

- **Measured with the final code** on the typical PC, without a window, for 40 s with eight MP3 files at 44.1 kHz, all converted to 48 kHz. Every limit holds, and no piece was late: 99% of clock errors below 0.15 ms in Edge and 0.45 ms in Firefox.
- **A test** plays a song, changes the rate of the device in a pause, and continues. It fails if the sound is not prepared again.
- **Price:** converting eight stereo files takes about 118 ms of work for each second of sound on the typical PC, outside the page's main thread. A song was ready after 0.47 s instead of 0.08 s. On the minimum tested PC, eight converted files are **not measured**. Three converted files made no piece late there.
- **Not chosen:** another source for the clock, because `getOutputTimestamp()` has the same error. A slower correction of the clock would notice real losses later, and hide the saw shape only in part.
- **Confirmed on the minimum tested PC,** by the owner in Chrome, full screen, two minutes, build `5c032d8`, eight files at 44.1 kHz, all converted. **Every limit holds:** clock error median 0.15 ms, 99% below 0.45 ms, longest 0.54 ms; no pause; no late piece;
  60.0 frames per second at 1920×1080, 99% below 16.80 ms. The song was ready after 0.80 s. So converting eight files is affordable there.
- **Open:** a whole song in Safari with a device at another rate than the song.
- **Open: sound devices at 96 or 192 kHz.** Our conversion takes work in proportion to the rate of the device. For eight stereo files at 44.1 kHz, measured in Node.js on the typical PC: 117 ms for each second of sound at 48 kHz, 236 ms at 96 kHz, and 471 ms at 192 kHz.
  A slower computer may then miss pieces. None of our three computers was tested with such a rate. The report shows the rate and the late pieces.

### Playtest by the owner (AC-27)

On 2026-12-29, on the typical PC, in Firefox 162 at 180 Hz, build `1b0d7ba`, sound output at 48 kHz, with four songs of the owner: with each device, one `.chart` and one MIDI song. **AC-27 is met.**

**The owner's judgment:** the notes feel in sync, and the window of 70 ms is right. Every kind of note worked as expected. The guitar feels exactly like the keyboard. The highway is easy to read, and nothing stutters. **Nothing stands in the way of production.**

| | Keyboard | Guitar (Gamepad API) |
| --- | --- | --- |
| Hits and misses of each song | 1352 and 49, 1583 and 106 | 428 and 8, 128 and 85 |
| Average of the presses, scatter | 6.2 ms early, 25.8 ms; 7.0 ms early, 28.4 ms | 15.2 ms early, 21.1 ms; 22.5 ms early, 31.1 ms |
| Clock error: 99% below, longest (N-3) | 0.20 ms, 0.48 ms | 0.20 ms, 0.45 ms |
| Frames per second, longest frame (N-5) | 180.0, 11.12 ms | 180.0, 11.12 ms |
| Pauses, late pieces, missing samples | 0 | 0 |

- **The guitar was played 9 to 16 ms earlier than the keyboard.** The only calibration was made with the keyboard, -27 ms. The songs also differed, so the device alone may not explain it. The owner did not feel it.
- **The many misses in the second song with the guitar are not mainly a matter of timing.** With its average and scatter, about 6% of the presses would fall outside the window (**calculated,** for a normal distribution), and 40% of the notes were missed. The owner says that this song was harder than the others, and does not think that the game was wrong.
- **The guitar disconnected once,** outside of a song, and was found again. Its readings also paused once for 1.04 s. No song paused. The reason is unknown.
- **The picture had 900 lines, and the page was as large as 1920×1080 at the end.** With the keyboard nothing was measured, because a resolution was already kept for that width (F-33). A window of 901 pixels in height allows no more than 900 lines, and the picture only grows with the next song.
  A resolution that went down once is also kept, even if its reason is gone, until the player chooses "Automatic" again.

**One song in Safari 26.2 on the MacBook,** on the same day and with the same build, with the keyboard: 545.8 s to the end, four files, sound output at 48 kHz. **Every limit holds:**

| | Result |
| --- | --- |
| Clock error: median, 99% below, longest (N-3) | 0.05 ms, 0.15 ms, 0.29 ms |
| Pauses, late pieces, missing samples | 0 |
| At 1920×1080: frames per second, 99% below, longest | 60.0, 18.05 ms, 22.00 ms |
| Hits and misses | 1544 and 145 |
| Average of the presses, scatter | 15.1 ms late, 29.5 ms |
| Calibration made just before | Sound -55 ms, picture 23 ms. The five songs with sound differ by 32.4 ms |

- **The late average is smaller than the differences between the calibration songs,** so it does not show a fault of the game.
- **Not shown by this song:** Safari converting a whole song. The local samples hold a song of this length with four files at 48 kHz, so probably nothing was converted. The positions of converted files were right there in the audio check (AC-8), with the same code.

### Slow frames in Firefox

**Found and solved on 2026-12-28 with the measurement page.** When extra work keeps the page busy for 30 ms in every frame, Firefox 162 on Windows paused the song after about a second, because "the audio clock jumped" by 30 to 36 ms: in 10 of 10 runs. No sound is lost. Edge does not do it.

**Measured** without the game, two seconds for each amount of work, as the newest reading of the audio clock against an idle page:

| Work after every frame | 0 to 10 ms | 15 ms | 20 ms | 30 ms | 50 ms |
| --- | --- | --- | --- | --- | --- |
| Firefox 162 | 0 ms | −2.6 ms | −8.8 ms | **−29.6 ms** | **−32.5 ms** |
| Edge 159 | 0 ms | 0 ms | −0.4 ms | 0 ms | 0 ms |

- **Why it matters:** the resolution should go down when frames are slow. In Firefox, the song can pause before that happens.
- **How likely it is:** only if the browser's main thread is busy nearly all the time. The longest work of the game in a single frame was 12.2 ms so far, and 99% of frames stayed below 2.6 ms in every run. A slow graphics chip alone was not examined.
- **Rule, approved by the owner on 2026-12-28:** while half of the frames take longer than 20 ms, a jump counts only if it is longer than one and a half frames. None of 8 runs in Firefox paused with it, and the resolution went down in all 5 with "Automatic".
- **Its price:** while the game is that slow, a real loss of up to one and a half frames is not noticed, and notes can be up to 27 ms off until it recovers. At 50 frames per second and more nothing changes.

### If the results of the minimum tested PC are bad

| Result | What changes | What stays |
| --- | --- | --- |
| Audio pieces arrive late | First decode further ahead and measure again. If that fails, whole files become the main way, with 700 to 890 MB for eight stems, and ADR-0010 is rewritten for the owner. Increment 9 shrinks or disappears. **Not covered by SPK-018:** whether the minimum tested PC can decode whole files in an acceptable time; that would be measured next | Increments 1 to 8 |
| The song clock fails, probably because of missed frames ([hypothesis](../../../prototypes/SPK-018-minimum-pc/README.md#game-test)) | Reduce the drawing first. If it still fails, ADR-0011 is reopened, and increments 6 and 7 with it | Increments 1 to 5 |
| 60 FPS only at a lower resolution | Only the steps and limits | Everything |
| Below 60 FPS at 1280×720 | Fewer effects, then other libraries, as [ADR-0017](../../decisions/0017-rendering.md#what-the-minimum-tested-pc-decides) says. Increment 10 changes | Increments 1 to 9 |

### Risks

- **The parts disturb each other only when combined.** Increment 8 shows this for everything except the highway, and increment 11 for all of it.
- **False pauses** on slower computers (F-14). Counting them shows it early.
- **The proof grows into the game.** Whatever is not in [scope](#scope) needs a change of this specification.

## Change log

| Date | Change | Approval |
| --- | --- | --- |
| 2026-12-26 | First version, in review. The owner chose the 70 ms window, the `feasibility/` folder with adapted spike code, whole audio files first, and HOPOs and taps while planning it | Pending (G5, G7) |
| 2026-12-26 | Added the diagnostic report (F-35 to F-37, AC-28) while in review | Requested by the owner. The specification as a whole is still pending |
| 2026-12-26 | Approved as described at the top, and started | Owner, 2026-12-26 |
| 2026-12-27 | No change of the proof: choosing another folder still replaces the list. For the full game the owner decided that folders add up, and that songs and folders can be removed ([FR-030 and FR-031](../../vision/requirements.md)) | Owner, 2026-12-27 (G6) |
| 2026-12-27 | Added Optional Strumming (F-39, AC-29) and a volume slider (F-40, AC-30) to the scope, and changed the keys of the frets (F-20). Calibration runs at the sample rate of the song (F-26), as a correction after the runs on the MacBook | The first three requested by the owner, 2026-12-27 (G6) |
| 2026-12-27 | Corrected two defects of the calibration values (F-28, F-29): a field could jump back to the value before when the player typed again at once, and the page could say that a change was saved while a later one was not yet. They also made the test of AC-17 fail at random: 15 of 80 runs under load before, none of 400 in Chromium and 100 in Firefox after | Requested by the owner, 2026-12-27 |
| 2026-12-27 | Corrected a defect of the sample rate (F-11), and stated the rule that was missing: with files of different rates, the first file that the browser listed decided, so the same song could play at another rate on another computer | Requested by the owner, 2026-12-27 |
| 2026-12-28 | Increments 9 and 10 may start, one after the other. Increment 11 still waits | Owner, 2026-12-28 |
| 2026-12-28 | Increment 9 is built. Added the measured memory, and a proposal for the limit of F-14 | The proposal was approved by the owner, 2026-12-28, and is in use since then |
| 2026-12-28 | Increment 10 is built. Added F-41 and the wait of F-32, both needed for the highway, when a step is measured again (F-33), and proposed limits for N-5 | The start and the limits were approved by the owner, 2026-12-28 |
| 2026-12-28 | Corrected the picture after a pause (F-16): it stays in sight, and the countdown no longer shows effects of notes that are over | Seen and reported by the owner, 2026-12-28 |
| 2026-12-28 | After a pause, the song goes back by one second and plays again from there, as in YARG, with hit notes in gray (F-16). It replaces the silent countdown | Requested by the owner, 2026-12-28 |
| 2026-12-28 | Corrected the place of a pause: it could be some milliseconds before what was shown, because the audio clock moves in steps (F-16) | Found by a test on a virtual sound output |
| 2026-12-28 | Increment 11 started, with the measurement page. While frames are slow, only a jump longer than one and a half frames pauses the song (F-14), because Firefox answers late then | The start and the new limit were approved by the owner, 2026-12-28 |
| 2026-12-29 | Songs and the calibration play at the sample rate of the sound device, and no longer at that of the song (F-11, F-26), because Chrome's clock was uneven on the minimum tested PC | Approved by the owner, 2026-12-29 |
| 2026-12-29 | All increments are done and validated. The minimum tested PC was measured for two minutes instead of five (AC-26), and the open points move to later specifications | Approved by the owner, 2026-12-29 (G8) |
| 2026-12-31 | The songs of the calibration moved to the game ([SPEC-010](SPEC-010-controls-and-calibration.md)). Here, both values are set by hand (F-26 to F-29) | Part of the approval of SPEC-010 |
