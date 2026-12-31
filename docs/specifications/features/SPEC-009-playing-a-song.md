# SPEC-009: Playing a song

- **Status:** In progress
- **Requirements:** FR-008, FR-009, FR-010, FR-011, FR-024, FR-025, NFR-203, NFR-204, NFR-605. In part: FR-019, FR-020, FR-032, NFR-201, NFR-401 (see [out of scope](#out-of-scope))
- **Related ADRs:** Accepted: [0005](../../decisions/0005-component-boundaries.md), [0006](../../decisions/0006-chart-model.md), [0010](../../decisions/0010-audio-playback.md), [0011](../../decisions/0011-song-clock.md), [0012](../../decisions/0012-input.md)
- **Approved:** 2026-12-31, by the owner (G7), with the recommendations D-1 to D-4 as they are, and D-5 changed: a wrong fret blocks the next HOPO or tap, as in YARG. The branch `phase-5-foundation` may be pushed after each increment

## Objective

The player can choose a song today, but the last step says that it cannot be played yet. With this specification the song starts: the player hears it, sees its notes, plays them with the keyboard or the tested guitar, and sees at the end how many were hit.

It joins parts that exist in production, which are the library, the sound, and the highway, with the two that are still only in the feasibility application: reading devices and judging hits.

## Scope

- From the chosen part to the end of the song, and back to the song list
- Reading the keyboard, and the guitar that was tested, during a song
- Judging notes, now with sustains that can be let go
- Pausing, continuing, starting again, and leaving
- Pauses that the game makes by itself, with their reason
- Hits, misses, and streak while playing, and a plain result
- The few settings that playing needs: volume, timing, and Optional Strumming (D-3)

## Out of scope

| Topic | Belongs to | How it fits in later |
| --- | --- | --- |
| Score, multiplier, stars, best scores, star power, whammy, rock meter, solos | Scoring and mechanics, steps 8 and 9 of the [roadmap](../../development/roadmap.md) | They read what was judged (F-13). The place of the best score in the song list stays as it is |
| Silencing the guitar after a miss (ADR-0010) | Mechanics | The files of a song stay separate |
| Calibration with tests (FR-019), assigning controls (FR-023), other controllers, the guitar in the menus (FR-027), Lefty Flip (FR-033) | The next specification, controls and calibration (D-2) | Devices already give the same actions. The timing value of F-20 is the one that calibration will set |
| Graphics quality, resolution, and reduced motion as settings | The screen for settings | Until then the defaults of [SPEC-004](SPEC-004-rendering-subsystem.md) and [SPEC-005](SPEC-005-note-highway.md) apply |
| Practice, slower songs, several players | Not planned | None |

## Functional requirements

### Start and end

- **F-1:** The last step of the choice becomes **Play**. It opens the song's files again, in the same way as before, and starts. If something is missing or damaged, the game says what the check said until now, and what to do. A song with some silent files starts, and says so.
- **F-2:** The sound output starts directly in the click or key press, because Safari stays silent otherwise. If it does not run after 2 seconds, the game says so and offers to try again.
- **F-3:** While the song is prepared, a screen names song, artist, instrument, and difficulty. Leaving is possible at any time. The highway is ready before the song begins (SPEC-005, N-3).
- **F-4:** Three seconds of silence come before the song, with the notes on their way. If a note comes before the audio begins, the song starts earlier, so that no note is lost.
- **F-5:** `delay` and `Offset` move the notes against the audio.
- **F-6:** The song is over when the audio has ended and no press can change anything any more. Then the result appears (F-18).
- **F-7:** The music of the menus is silent from Play until the player is back in a menu.
- **F-8:** The song has no address of its own. After a reload, the player is back at the choice of the part.

### Judging

- **F-9:** The rules of [SPEC-001](SPEC-001-feasibility-application.md#hits), F-21 to F-23 and F-39, stay as they were played and approved: 70 ms before and after each note, HOPOs and taps without a strum, waiting for the right frets after a strum, and Optional Strumming for the keyboard.
- **F-25: A wrong fret** without a strum blocks the next note, as in [YARG](../../research/findings/RES-007-chart-model.md#wrong-frets-without-a-strum) (D-5). It replaces SPEC-001, F-24:
  - It counts while the window of the next note is open, if a fret goes down above all others that were down, and none of the note's own frets is down then. The first note of a song cannot be blocked, and neither can the first fret after none was down.
  - A blocked HOPO or tap can only be hit with a strum. The right fret alone does not help any more. The block ends when the note is hit or missed.
  - Notes that Optional Strumming hits by their fret alone are not blocked, because YARG has no such setting. This is our choice.
- **F-10:** A press is judged by its own time, not by the frame that handles it. A note counts as missed only when no press for it can still arrive.
- **F-11: Sustains** can now be let go (D-4). They follow [YARG's behavior](../../research/findings/RES-007-chart-model.md#sustains-while-playing):

| Situation | Result |
| --- | --- |
| A note or a chord with equal lengths | It goes on while its frets would still hit it. For a single note, lower frets may be down too, and a higher one ends it |
| A chord with different lengths | Each fret has a sustain of its own, which needs only that fret |
| An open note | It goes on while no fret is down |
| The frets are let go | The sustain ends after 25 ms. Within that time, the right frets keep it. After that, it does not come back |
| They are let go at most 70 ms before its end | It counts as held to the end. YARG has such a rule too. The value is our choice |
| Another note begins before the sustain ends | The sustain needs only its own frets, from its start, and an open one needs none. For the new note, the frets of the sustain are left out. If that does not fit, all frets that are down count |
| The new note has the same fret | The sustain ends, and the new note is judged as usual |
| A wrong strum | Ends every sustain and the combo |
| Another note is missed | The sustain goes on |

- **F-12:** Letting a sustain go does not end the combo and is not a miss. What it costs is for the scoring to decide.
- **F-13:** Judging gives plain facts for each note: hit or missed, when, and until when its sustains were held. Highway, result, and later the score read them, and nothing else judges.
- **F-14:** The highway shows a sustain that ended early in gray, and its flame goes out.

### On the screen

- **F-15:** Beside the highway, the player sees the combo, and nothing that would cover notes. The title of the song appears at the beginning and leaves after a few seconds.
- **F-16: Pause** with Escape or the guitar's Start. The picture stays in sight behind a menu: continue, start again, settings (F-20), and leave. It works with keyboard and mouse.
- **F-17:** Continuing works as in SPEC-001, F-16: the picture glides back by one second within half a second, the music plays from there, and until the place of the pause nothing is judged.
- **F-18: The result** shows song and part, notes hit out of all, the longest combo, wrong strums, and how early or late the presses were on average. From there: play again, or back to the song list, at this song. Nothing is saved yet.

### Pauses by the game

- **F-19:** The song pauses by itself, says why, and waits for the player, when the page is hidden, when the sound output stops, changes, or jumps ([SPEC-003](SPEC-003-audio-subsystem.md)), when the guitar is disconnected, or when the browser takes the picture away (SPEC-004).

### Settings

- **F-20:** The pause menu holds three settings, which are kept in this browser: **volume** of songs, from 0 to 100%; **timing,** in milliseconds, which is subtracted from every press; and **Optional Strumming,** on by default. The step before Play shows them too. Volume changes at once, the others when the song continues.

### Devices

- **F-21:** Keyboard and guitar give the same actions with a time: fret down, fret up, strum, and pause. Judging never learns which device it was, apart from Optional Strumming.
- **F-22: Keyboard:** A, S, J, K, and L are the frets, up and down strum, and Escape pauses. They are places on the keyboard, the same in every language. A window that loses the keyboard lets go of all frets.
- **F-23: Guitar:** the tested model is read as SPEC-001 describes in F-18 and F-19. The step before Play says whether it is connected, and offers to choose it where the browser needs that. The game does not claim that other guitars or systems work.
- **F-24:** The guitar plays songs, pauses, and continues. The menus before and after still need keyboard or mouse (D-2).

## Non-functional requirements

- **N-1, frames:** the limits of [SPEC-004](SPEC-004-rendering-subsystem.md#non-functional-requirements) hold while a whole song is played.
- **N-2, sync:** 99% of the readings of the song clock are within 2 ms of the audio clock, as in SPEC-001, N-3.
- **N-3, input:** in a worker, 99% of presses are read within 2 ms, also on a busy page, as measured for [ADR-0012](../../decisions/0012-input.md#supporting-evidence). The time from a press to its effect on the screen is measured and reported, without a limit yet ([budgets](../../testing/performance-budgets.md)).
- **N-4, long songs:** the work of judging one press or frame does not grow with the length of the song.
- **N-5, independence:** judging runs in Node.js, without a browser, device, or picture.
- **N-6, privacy:** what was played stays in memory. The log holds codes and numbers only.
- **N-7, code:** what comes from `feasibility/` is evaluated part by part, as the [standard](../../development/code-quality.md#bringing-existing-code-to-src) asks. Nothing exists twice afterwards.

## User scenarios

1. The player chooses "Expert Lead", presses Enter, and plays the song with the keyboard to the end. The result says 412 of 430 notes, and that the presses were 20 ms early on average.
2. The player opens the settings before the next try, sets the timing, and hits more.
3. The phone rings. Escape pauses. Later the song goes on from a second earlier, and nothing is lost.
4. The guitar's cable comes loose in a solo. The song pauses and says so.
5. In Safari, the game says that this guitar does not work there, and the player uses the keyboard.
6. The folder was moved since yesterday. The game says so instead of starting a silent song.

## Acceptance criteria

- **AC-1:** Given a song that can be played, when Play is chosen, then sound and notes begin after the silence of F-4, and each note is at the strikeline at its time in the audio, also with an offset and with a note before the audio.
- **AC-2:** Given missing files, a chart that cannot be read, or no playable audio, then the song does not start, and the message names the reason and an action. Given one silent file of several, then it starts and says so.
- **AC-3:** Given an output that does not start, then the message of F-2 appears after 2 seconds, and trying again works.
- **AC-4:** Given the test cases of the feasibility application for SPEC-001, F-21 to F-24 and F-39, then they pass with the judge in `src/gameplay`. The one of F-24 follows F-25 instead, and each part of F-25 has a case of its own.
- **AC-5:** Given each row of F-11, then the sustain ends or goes on as it says, exactly to the 25 ms, and the new note is judged as it says.
- **AC-6:** Given presses that arrive up to 50 ms late and in any grouping into frames, then the result is the same as with presses on time.
- **AC-7:** Given a sustain that was let go, a chord with one fret let go, and a wrong strum, then the highway shows what F-14 says, on exactly those lanes.
- **AC-8:** Given a pause, then sound and picture stand still. When it continues, then F-17 holds, also after a second pause before the place of the first, and no note is judged twice or lost.
- **AC-9:** Given each cause of F-19, then the song pauses once, names the cause, and can go on. Given no such cause, a whole song plays without a pause.
- **AC-10:** Given the end of a song, then the result shows the numbers of F-18, and they match what was judged. "Play again" begins with nothing judged.
- **AC-11:** Given leaving at each moment, during preparation, silence, song, pause, and result, then sound, readers, and picture are gone, and the song list shows this song.
- **AC-12:** Given each setting of F-20, then it has its effect as described and is still there after a reload. Given values that cannot be read, then the defaults apply.
- **AC-13:** Given the keys of F-22 on another keyboard language, a held key, and a window that loses the keyboard, then the actions are right, and no fret stays down.
- **AC-14:** Given recorded messages of the guitar for each reader, then the actions are those of the pressed controls. Given a guitar that is also shown by the Gamepad API, then each press counts once.
- **AC-15:** Given songs of 1,000 and of 100,000 notes, then the same number of notes is looked at for one press.
- **AC-16:** Given a song that is played by a script in Chromium and Firefox from the main menu to the result, then all notes are hit, nothing is sent, and the console holds no content of the song.
- **AC-17:** Given a whole song on the typical PC in Edge and Firefox, then N-1 and N-2 hold.
- **AC-18:** Given the owner with keyboard and guitar on the typical PC and the MacBook, then playing feels right, sustains and pauses included, and the owner names what does not.

## Edge cases

| Case | Behavior |
| --- | --- |
| Audio ends before the last note, or long after it | The song ends when both are over |
| A part with one note, or only open notes | It plays as any other |
| Fret held during the silence before the song | It counts as held |
| Two devices at once | Both work. A fret is down while either holds it |
| Escape leaves full screen in some browsers | It pauses as well, and the song waits |
| The window changes its size, or moves to another display | The picture follows. The song goes on |
| The song's folder is removed from the library while it plays | The song goes on. Afterwards it is gone from the list |
| The game is open in two pages | A hidden page is paused |

## Dependencies

SPEC-003 to SPEC-008. **No new package, and no change to the security policy.**

## Testing strategy

| Criterion | Test level or manual check |
| --- | --- |
| AC-4 to AC-6, AC-14, AC-15 | Node.js, with notes and presses written by hand, and synthetic messages of the guitar |
| AC-1 to AC-3, AC-7 to AC-13 | Chromium, with synthetic sound. What needs a sound output is skipped in Playwright's Firefox |
| AC-16 | Smoke test. In a Firefox without sound output, only the way up to Play is tested |
| AC-17 | Agent, in the installed Edge and Firefox on the typical PC, with a synthetic song |
| AC-18 | **Manual, by the owner,** in the round that is [saved for later](../../development/milestones.md#manual-checks-saved-for-later). It is a judgment, and automation does not reach the guitar |

## Open questions

### Decided by the owner

On 2026-12-31, with the approval of this specification:

| | Question | Decision | Why, and the alternative |
| --- | --- | --- | --- |
| D-1 | Build it now, before M5 is complete? | **Yes,** limited to this specification | Only manual checks keep M5 open. With it, the manual round can test the whole game at once |
| D-2 | Does the guitar already play songs here? | **Yes, but only songs.** Guitar in the menus, assigning controls, and calibration follow in the next specification | The readers exist and were tested. Alternative: keyboard only, which is smaller, but the feel of the game would be judged without its main device |
| D-3 | How is the timing corrected until calibration exists? | **By a number that the player sets,** helped by the average in the result | The owner's calibrated values were between -35 and -55 ms, which is much of the 70 ms window. The average counts only presses that hit, so with a large error it shows too little, and may need two tries. Alternative: calibration first, which delays playing |
| D-4 | Is a sustain lost when its frets are let go? | **Yes, after 25 ms, as in YARG** | It is what players of the genre know, and scoring needs it. Alternative: pressing again brings it back, as the feasibility application shows it today |
| D-5 | Does a wrong fret without a strum block the next HOPO or tap, as in YARG? | **Yes, from the start** | The owner chose it against the recommendation, which was to leave it out as in the feasibility application |

### Technical questions

| Question | Blocks | Who |
| --- | --- | --- |
| Does the display go dark while only the guitar is used for a long time? The game does not ask the browser to keep it on | Nothing. It belongs to the next specification, with the guitar in the menus | Agent |
| Does the note of the same fret under a sustain feel right? YARG marks this case as unfinished in its code | Nothing. AC-18 can change it | Owner |

## Implementation plan

What comes from `feasibility/`:

| Part | Outcome | Reason | Tests that protect its behavior |
| --- | --- | --- | --- |
| `gameplay/judge.ts` | Refactored and moved to `src/gameplay`, then extended by F-11 and F-25 | The rules are right and approved. The rules for frets and for sustains become parts of their own | `judge.test.ts`, with a case for each rule |
| `gameplay/attempt.ts` | Refactored and moved | It joins calibration, offset, and pause with the judge, as needed here | `attempt.test.ts` |
| `input/action.ts`, `keyboard.ts`, `layout.ts`, `guitar.ts`, its worker, and `waiting.ts` | Refactored and moved to `src/input` | They were tested with the real guitar in three browsers | Their tests, and the recorded messages of the guitar |
| `input/unknown-signals.ts` | Left out | It searched for the place of Start, which was found | None needed |
| `input/check.ts`, `app/controls.ts` | Stay for now | The guided check belongs to the specification of controls | |
| `app/player.ts`, `ui/play-panel.tsx` | Rewritten as the session of a song in `src/app` | It mixes sound, picture, judging, texts, and a report in one part of 500 lines | New tests, with the old ones as a reference |
| `app/hit-stats.ts` | Left out, apart from the average timing | It serves the report of the feasibility decision | |

The feasibility application keeps its own player until calibration has moved, because its calibration check and its measurements use it. Judge and input exist only once, in `src/`.

Order: judge; wrong frets and sustains; input; the session with start, pause, and end; screens and settings; smoke test; measurement; review.

## Results

**Verified** on 2026-12-31 on the typical PC, in the installed Edge and Firefox, in hidden windows of 1920 by 1080, with a build of the game that also reported its song clock (AC-17). The song was synthetic and dense: eight Opus files, chords, open notes, and sustains, pressed by a script on the page. A visible window is part of the [manual round](../../development/milestones.md#manual-checks-saved-for-later).

| | Edge | Edge, second run | Firefox | Limit |
| --- | --- | --- | --- | --- |
| Length | 40 s | 20 s | 30 s | |
| Notes hit | 225 of 225 | 100 of 100 | 159 of 159 | |
| Frames per second | 131 | 180 | 180 | 60 |
| 99% of frame times below | 20.6 ms | 5.7 ms | 5.6 ms | 25 ms |
| Frames above 25 ms | 0 | 0 | 0 | 6 in a minute |
| Longest gap in the first two seconds | 5.7 ms | Below 25 ms | 5.6 ms | 50 ms |
| 99% of song clock readings within | 0.8 ms | 0.1 ms | 0.3 ms | 2 ms |
| From a key press to the end of the next frame, median and 99% | 4.7 and 19.4 ms | 99%: 6.1 ms | 4.2 and 6.9 ms | None yet |
| From Play to the song, first time in a new browser | 2.6 s | 2.6 s | 2.4 s | None |
| The same with "Play again" | Not measured | 0.14 s | 0.18 s | None |

- The first Edge run was slower than the second one. The cause was not investigated, and it stayed within the limits.
- The first start also measures which resolution suits the computer. The silence of three seconds before the song is not included. The time from the browser to the display is not included in any row.
- Presses came from a script, so this says nothing about the keyboard, the guitar, or the real sound output (AC-18).

## Change log

| Date | Change | Approval |
| --- | --- | --- |
| 2026-12-31 | First version. D-5 changed by the owner, and F-25 added for it. F-11 made exact | Approved by the owner |
