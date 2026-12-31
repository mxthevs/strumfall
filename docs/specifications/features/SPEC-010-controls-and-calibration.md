# SPEC-010: Controls and calibration

- **Status:** In progress
- **Requirements:** FR-019, FR-020, FR-023, FR-025, FR-027, FR-033, NFR-402, and parts of FR-010, NFR-204, NFR-306, NFR-401, NFR-605
- **Related ADRs:** [ADR-0011](../../decisions/0011-song-clock.md), [ADR-0012](../../decisions/0012-input.md), [ADR-0014](../../decisions/0014-local-storage.md)
- **Approved:** 2026-12-31 by the owner, with D-1 to D-5 as recommended

## Objective

The player sits down with a guitar and does nearly everything with it: choose a song, play, pause, and choose the next one. Controls that do not suit them can be
changed, left-handed players get a mirrored highway, and a short calibration finds the timing that they had to guess until now.

## Scope

- A screen for settings, with those that playing already has
- Assigning the controls of keyboard, guitar, and controller by pressing them
- Standard controllers, in addition to the tested guitar
- The guitar and the controller in all menus
- Lefty Flip
- Calibration with sound and with pictures
- Keeping the display on while a song plays

## Out of scope

| Topic | Belongs to | How it fits in later |
| --- | --- | --- |
| Star power and whammy as controls | Scoring and mechanics | Two more rows in the list of controls |
| Graphics quality, resolution, reduced motion (NFR-403, NFR-507), and the speed of the notes (FR-037, Proposed) | A specification of their own | More sections of the settings screen |
| Tilt | Not planned: it did not work in any test (ADR-0012) | None |
| Several players, or two guitars at once | Not planned | None |
| Typing in the search field without a keyboard | Not planned. Filters and sections work without one | None |

## Functional requirements

### Settings

- **F-1:** The main menu gets the entry **Settings,** with its own address, `/settings`. It has three sections: playing, controls, and calibration.
- **F-2:** Playing holds volume, timing, Optional Strumming, Lefty Flip, and the picture value of F-18. The pause menu and the step before Play keep the three that they have, and Lefty Flip joins them.
- **F-3:** Everything here is kept in this browser and goes away with "delete everything". Settings that were saved by an older version stay as they are, and new ones get their defaults.

### Devices

- **F-4:** Guitar and controller are read on every screen, not only while playing. A press counts only while the window has the keyboard, so that playing another game does not move these menus.
- **F-5: Any controller that the browser shows through the Gamepad API can be used,** if its controls were assigned or match the defaults. The game claims nothing about devices that were not tested. It does not warn about them either: the settings invite the player to open an issue if one does not work (owner, 2026-12-31).
- **F-6:** The player says whether the device is a **guitar or a controller.** The game cannot tell: Firefox gives the owner's guitar and PS3 controller the same name and layout
  ([RES-005](../../research/findings/RES-005-audio-and-input-timing.md)). It is a guitar until the player changes that. Each of the two has its own assignment. Optional Strumming applies to keyboard and controller, never to the guitar (FR-025).
- **F-7:** The guitar has the same assignment whether it is read through WebHID, WebUSB, or the Gamepad API. An assignment made in Edge would mean the same in Firefox, although browsers do not share it.

### Assigning controls

- **F-8:** The controls are the five frets, strum up, strum down, and pause. A list shows each with what it is assigned to. It lights up while it is pressed, so the same list shows whether a device works.
- **F-9:** The player chooses a row and presses the new control. For guitar and controller, that is a button, or an axis that moves more than halfway from where it rested. Escape cancels, and so do 10 seconds without a press.
- **F-10:** A control that already belongs to another row **swaps** with it, so no row is ever empty and none counts twice.
- **F-11:** Keys are places on the keyboard, and are shown as what the player's keyboard writes there, as far as the browser tells. Escape always pauses and cannot be assigned. The keys of the menus are fixed.
- **F-12:** "Reset" brings back the defaults of one device. The defaults for the keyboard are those of [SPEC-009](SPEC-009-playing-a-song.md), F-22. Guitar and controller begin with the layout of the tested guitar: the five frets, the directional pad as strum, and Start as pause.

### Menus without a keyboard

- **F-13:** Guitar and controller give the same menu actions as the keyboard:

| Control | Action |
| --- | --- |
| Strum up, strum down | Up, down. Holding repeats, as with keys |
| Green | Choose |
| Red | Back |
| Orange, held, with a strum | Left, right: jumps between sections in the lists, and changes a value in the settings |
| Yellow, blue | In the main menu: next song, and show the song. In lists: blue opens the filters |
| Pause | In the main menu: pauses and continues the music |

- **F-14:** The hints at the bottom name the controls of the device that was used last. Frets appear in their color and with their name.
- **F-15:** Everything between the main menu and the result can be reached this way, also the settings, the filters, and the dialogs. Three steps need a key or a click, because browsers demand it, and the game says so when it happens:
  the first sound after the page was opened, access to a folder, and choosing the guitar from the browser's list.
- **F-16:** A press that started in a menu does nothing in the song that it starts, and the reverse. A fret that is still down counts as held.
  Who goes on pressing when a song ends has not chosen anything: presses count in the menu again after half a second without one, or at once after a pause that the player asked for. Pause and Escape always count.

### Lefty Flip

- **F-17:** It mirrors the lanes of the highway ([SPEC-005](SPEC-005-note-highway.md), F-17). It also mirrors the frets of the keyboard, as long as these are the defaults: L is then green and A orange. Assigned keys stay as the player chose them.
  In the menus, strum up and down change places for the guitar, because it is turned around, as in [YARG](../../research/findings/RES-015-player-aids-in-reference-games.md#lefty-flip). Chart, judging, and assignment of the guitar stay the same.

### Calibration

- **F-18:** It finds the two values of ADR-0011: **timing,** which is subtracted from every press, and **picture,** by which notes are drawn earlier. Picture starts at zero, and calibration never makes it negative.
- **F-19:** There is a test with clicks only, and one with pictures only. The player strums on every beat. On the keyboard, a fret counts too. The first four beats of a song are for getting into the rhythm.
- **F-20:** Each test has **three short songs** of 24 beats, about 20 seconds each. **If the three differ by more than 30 ms, two more follow** (D-2). The result is the median.
- **F-21:** The test with pictures shows the highway of the game (D-3), so the player reacts to what they will see in songs.
- **F-22:** The player can stop after the test with sound. Then only the timing is set. The page says when the second test matters: with a television, or when notes and music seem apart.
- **F-23:** Results stay hidden until a test is over, because they could change how the player strums. Then the page shows the value, how much the songs differed, and what changes. **Nothing changes until the player accepts it.**
- **F-24:** A song with strums on fewer than 18 of 24 beats is repeated, and the page says why. Hiding the page, a changed sound output, or a lost guitar ends the song, which then begins again.
- **F-25:** Both values can be set by hand, from -250 to 250 ms. The suggestion in the result of a song (SPEC-009, F-18) stays.
- **F-26:** Volume does not change the clicks, and the music of the menus is silent during calibration.

### Display

- **F-27:** While a song or a calibration song plays, the game asks the browser to keep the display on. It lets go in pauses and menus. If the browser refuses, nothing else changes, and the log gets a code.

## Non-functional requirements

- **N-1, input:** reading devices in the menus costs no more than while playing. The limits of [SPEC-009](SPEC-009-playing-a-song.md#non-functional-requirements), N-1 to N-3, still hold.
- **N-2, calibration:** a simulated player with known delays gets values within 5 ms of them, as in SPEC-001, AC-15.
- **N-3, privacy:** names of devices are never logged. Assignments hold numbers of buttons and names of keys, nothing else.
- **N-4, code:** what comes from `feasibility/` is evaluated part by part, as the [standard](../../development/code-quality.md#bringing-existing-code-to-src) asks. Nothing exists twice afterwards.

No change to the [security headers](../../decisions/0015-serving-and-privacy.md) is needed: keeping the display on is allowed for the page itself by
[default](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API).

## User scenarios

1. The player clicks once, picks up the guitar, strums to a song, presses green three times, and plays. Afterwards red leads back to the list, at the same song.
2. A new player calibrates with sound in about a minute, accepts -42 ms, and hits more notes than before.
3. With a television, notes seem late. The player also does the test with pictures.
4. A left-handed player turns on Lefty Flip. Green is on the right of the highway, and on L.
5. A player with a small keyboard assigns five other keys.
6. A guitar that nobody tested strums with an axis. The player assigns each control once.
7. The player borrows a controller, says that it is one, and plays with the frets alone.

## Acceptance criteria

- **AC-1:** Given the settings, when they are changed and the page is reloaded, then they are as before. Given settings saved by the version before this one, then all old values stay. Given "delete everything", then the defaults are back.
- **AC-2:** Given each control of F-8 on keyboard, buttons, and axes, when another is assigned, then only the new one works, in songs at once.
- **AC-3:** Given a control that belongs to another row, when it is assigned, then both rows have swapped. Given Escape, or 10 seconds without a press, then nothing has changed.
- **AC-4:** Given another keyboard language, then the list shows what was pressed there, and the places stay the same.
- **AC-5:** Given messages of the guitar from WebHID, WebUSB, and the Gamepad API, and one assignment, then the same control gives the same action in all three.
- **AC-6:** Given "controller", then Optional Strumming applies to it. Given "guitar", then it does not.
- **AC-7:** Given a simulated guitar and one click at the beginning, then a script goes from the main menu through list, sections, filters, choice, song, pause, result, and settings, and back, without another key or click.
- **AC-8:** Given each of the three steps of F-15 without a key or click, then the message names what to press, and the step works afterwards.
- **AC-9:** Given a window without the keyboard, then presses of guitar and controller do nothing. Given a press that starts a song, then it is not judged in it.
- **AC-10:** Given each device, when it was used last, then the hints name its controls, and no hint relies on color alone.
- **AC-11:** Given Lefty Flip, then lanes, default keys, and the direction of strums in menus are mirrored, and the same presses of the guitar get the same result as without it. Given assigned keys, then these stay.
- **AC-12:** Given a simulated player with known delays, then N-2 holds in both tests. Given a player who is earlier with pictures than with sound, then the picture value is zero.
- **AC-13:** Given three songs within 30 ms, then the test ends. Given more, then two songs follow. Given a song with 17 beats, then it is repeated.
- **AC-14:** Given results that are not accepted, or a calibration that is left, then both values are as before.
- **AC-15:** Given a picture value, then notes are drawn earlier by exactly this time, and judging does not change.
- **AC-16:** Given each interruption of F-24, then the song begins again, and results of finished songs stay.
- **AC-17:** Given a song, then the display is kept on, until a pause, the end, or leaving, and again after the page was hidden. Given a browser that refuses, then the song plays, and no error appears.
- **AC-18:** Given the owner with guitar, keyboard, and PS3 controller, then menus, assigning, and Lefty Flip feel right. Given two calibrations in a row, then their results and how they felt are recorded, without a limit.

## Edge cases

| Case | Behavior |
| --- | --- |
| The guitar is unplugged in a menu | The hints go back to the keyboard. Nothing else happens |
| A device whose axis does not rest in the middle | The position when assigning begins counts as rest |
| An assigned button does not exist on the connected device | The list says "not on this device". Reset helps |
| A saved assignment is damaged | The defaults of that device apply |
| Several controllers are connected | The first one that is used counts, as today |
| A key types text in the search field | It types. Frets act only in songs |
| The highway cannot be drawn | The test with pictures is not offered, and the page says why. The one with sound works |
| Headphones are changed after the calibration | The game cannot know which values belong to them. The page advises to calibrate again |

## Dependencies

- [SPEC-003](SPEC-003-audio-subsystem.md) for clicks and clock, [SPEC-005](SPEC-005-note-highway.md) for mirrored lanes, [SPEC-008](SPEC-008-setlist.md) for the menus, and [SPEC-009](SPEC-009-playing-a-song.md) for judging. All are built.
- No new package.

**What browsers allow** (Fact, read on 2026-12-31):

- Web Audio needs one earlier interaction with the page, and MDN's list of [interactions that count](https://developer.mozilla.org/en-US/docs/Web/Security/User_activation) has keys, mouse, and touch, but no controllers. This explains F-15. Whether a browser is more generous is not tested.
- The display lock works in all current browsers since March 2025. The browser may [refuse it](https://developer.mozilla.org/en-US/docs/Web/API/WakeLock/request), for example with a low battery, and it ends when the page is hidden.

## Testing strategy

| Criterion | Test level or manual check |
| --- | --- |
| AC-1 | Contract tests of the storage, and a smoke test |
| AC-2, AC-3, AC-5, AC-6 | Unit tests with recorded and synthetic messages |
| AC-4 | Browser test with synthetic events |
| AC-7 to AC-10 | Smoke tests with a simulated controller, in Chromium and Firefox |
| AC-11 | Unit tests, and a browser test of the highway |
| AC-12 | Browser test with a simulated player on the real clocks. It is skipped where no sound output exists, and the arithmetic has unit tests |
| AC-13, AC-14, AC-16 | Unit and browser tests |
| AC-15 | Browser test of the highway |
| AC-17 | Browser test with a simulated lock. That a real display stays on is seen in the manual round |
| AC-18 | Manual: only a person can judge feel, and real devices cannot be simulated |

## Open questions

### Decided by the owner

On 2026-12-31, with the approval of this specification:

| | Question | Decision | Why, and the alternative |
| --- | --- | --- | --- |
| D-1 | Build it now, before M5 is complete? | **Yes,** limited to this specification | Only manual checks keep M5 open. The manual round then covers the game with calibrated timing. Alternative: do the round first |
| D-2 | How long is the calibration? | **Three songs for each test, and two more if they differ by more than 30 ms.** About one minute for each test, instead of 1:40 | See [below](#how-long-the-calibration-is). Alternative: always five, which is more exact and longer. A single song would need a change of ADR-0011 |
| D-3 | What does the test with pictures show? | **The highway of the game** | The value then fits what is played. The plain view of the feasibility application misled the eye: whoever strums when the bar first touches the line is 40 ms early. Alternative: a plain view, which works without WebGL |
| D-4 | One timing for all devices, or one for each? | **One** | The owner was 9 to 16 ms earlier with the guitar than with the keyboard, but in different songs, and did not feel it. Alternative: one for each device, with more calibrations to do |
| D-5 | Do unknown guitars and controllers work if the player assigns them? | **Yes, without a promise** | Costs little, because the PS3 controller needs the same. Alternative: only the two devices that you own |

### How long the calibration is

**Calculated,** not measured, from songs that vary by 14 ms around the true value, as the owner's did ([SPEC-001](SPEC-001-feasibility-application.md#first-runs-by-the-owner)):

| Songs for each test | Typical error | More than 15 ms away | Two more songs needed |
| --- | --- | --- | --- |
| 1 | 14 ms | 29% | |
| 3 | 9 ms | 11% | |
| **3, and 2 more above 30 ms** | 9 ms | 8% | 28% |
| 5 | 8 ms | 5% | |

The two extra songs help more than the table shows when a single song goes wrong, as two of the owner's did by more than 45 ms. The calculation has no such songs.

### Technical questions

| Question | Blocks | Who |
| --- | --- | --- |
| Is a calibration repeatable enough with three songs? | Nothing. AC-18 records it, and the number of songs is one constant | Agent, with the owner's runs |
| What is left of the feasibility application that the game does not have? Its report and its check pages remain | **Settled on 2026-12-31:** its measurements and tests moved to the game, and the guided guitar check and the diagnostic report were left out ([record](../../development/milestones.md#cleanup-of-the-feasibility-application)) | |

## Implementation plan

What exists was evaluated on 2026-12-31:

| Part | Outcome | Why |
| --- | --- | --- |
| `src/input/guitar-layout.ts` | Rewrite | It turned signals into actions with a fixed layout. Now each reader gives the same numbers of buttons, and an assignment gives them their meaning |
| `src/input/keyboard.ts`, `guitar.ts`, `devices.ts` | Refactor | Reading stays. They give presses of controls, which songs, menus, and the list of controls all use |
| `feasibility/`: `settings/calibration.ts` | Move to `src/gameplay` | Pure and tested |
| `feasibility/`: `calibration-song.ts` | Refactor, then move to `src/app` | Pictures come from the highway (D-3) |
| `feasibility/`: `calibrator.ts`, `calibration-panel.tsx` | Rewrite | Other steps (F-20, F-22, F-23), and it mixed values, storage, and words. The application there keeps two fields for its values |
| `feasibility/`: `plain-view.ts` | Leave out | Nothing uses it any more (D-3) |
| `feasibility/`: `input/check.ts` | Stays there | The list of F-8 shows what works |

Increments, each with its tests: settings and assignments; readers; settings screen and Lefty Flip; menus; calibration; display lock; the whole way with a simulated controller.

**Risk:** the menus were written for a keyboard. Guitar and controller therefore press the same keys for them, so that no screen needs a second way.

## Results

**Verified** on 2026-12-31 on the typical PC, in the installed Edge and Firefox, in hidden windows.

**Playing (N-1),** with the dense synthetic song of [SPEC-009](SPEC-009-playing-a-song.md#results), 40 seconds, 1920 by 1080:

| | Edge | Firefox | Limit |
| --- | --- | --- | --- |
| Notes hit | 225 of 225 | 225 of 225 | |
| Frames per second | 180 | 180 | 60 |
| Frames above 25 ms | 0 | 0 | 6 in a minute |
| 99% of song clock readings within | 0.3 ms | 0.3 ms | 2 ms |

**Calibration (N-2, AC-12),** where a made-up player strums with known delays on the page `/checks/calibration/`. Edge and Firefox gave the same values:

| | Wanted | Found |
| --- | --- | --- |
| Slow display: timing, picture | 82 ms, 25 ms | 82 ms, 25 ms |
| Quick display: timing, picture | 52 ms, 0 ms | 52 ms, 0 ms |

This shows that the game adds no error of its own. It says nothing about how evenly a person strums.

**Criteria:** AC-1 to AC-17 have automated tests that name them. AC-18 is open and waits for the [manual round](../../development/milestones.md). Limits of the evidence:

- **AC-8:** the first sound and the access to a folder are tried in both browsers. The button that opens the browser's list of guitars has the same mark, but no test opens that list.
- **AC-17:** the display lock is simulated. Nobody has seen a real display stay on yet.
- **No real guitar or controller** was used.

**Deviation:** where the highway cannot be drawn, the test with pictures is still offered after the one with sound. The page says why it cannot run when the player starts it, because the game only finds out then. The timing is already saved at that point.

## Change log

| Date | Change | Approval |
| --- | --- | --- |
| 2026-12-31 | First version | Approved by the owner |
| 2026-12-31 | Built. F-16 says when presses count in the menu again after a song, which the code review showed to be needed | Part of the approval, for the owner to confirm |
| 2026-12-31 | F-5: an invitation to open an issue replaces the notes about what was tested | Asked for by the owner |
