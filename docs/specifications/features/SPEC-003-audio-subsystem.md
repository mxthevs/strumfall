# SPEC-003: Initial audio subsystem

- **Status:** In progress
- **Requirements:** FR-008, NFR-203, NFR-205, NFR-301, NFR-305, NFR-401, NFR-605, NFR-606. FR-032 and FR-108 in part: see [scope](#scope)
- **Related ADRs:** Accepted: [0005](../../decisions/0005-component-boundaries.md), [0010](../../decisions/0010-audio-playback.md), [0011](../../decisions/0011-song-clock.md),
  [0015](../../decisions/0015-serving-and-privacy.md), [0018](../../decisions/0018-shared-folder.md)
- **Approved:** 2026-12-29, by the owner (G7), with the recommendations D-1 to D-5 as they are. The branch `phase-5-foundation` may be pushed after each increment

## Objective

A song can have eight or more audio files. The player must hear them exactly together, and the rest of the game must know at every moment which place in the song is heard. This specification brings that to `src/audio`:
reading, decoding, playing, and song time.

[SPEC-001](SPEC-001-feasibility-application.md) proved the behavior on three computers. So this is not a new design. It says which behavior stays, what the proof left open, and how its code becomes production code.

It covers the audio part of [M5](../../development/milestones.md#m5-production-foundation-ready). The player does not hear anything new yet, because the game cannot choose a song before the library exists.

## Scope

- Recognizing and decoding the audio files that it is given, in pieces or as a whole
- Playing them together from any place of the song, pausing, and ending
- Song time, and noticing that the sound was interrupted
- One volume for the whole song (FR-032, without its setting)
- Problem codes, with their messages and log entries, by the rules of [SPEC-002](SPEC-002-production-foundation.md#problems)
- A check page for tests and for Safari, which is never part of the game

## Out of scope

| Topic | Belongs to | How it fits in later |
| --- | --- | --- |
| Which files of a folder are the song, by their [reserved names](../../research/findings/RES-003-chart-formats.md#audio-file-names-fact-added-2026-12-26) | The library | It hands over the files. `audio` never sees a name |
| `delay` and `Offset`, which shift notes against the audio | Gameplay | It shifts the notes. Song time stays the time of the audio |
| Three seconds before a song, and going back one second after a pause | Gameplay | It says from which place to play, and after how much silence |
| Calibration | Its own specification | It subtracts its values from song time (ADR-0011) |
| Silencing the guitar after a miss | Gameplay (ADR-0010) | Files stay separate until they are mixed, so each can get a volume of its own then |
| The setting for the volume, and its control | The first screen with a setting | It hands over a number |
| Pausing for a hidden page, the guitar, or the picture | `app` | It calls the same pause |
| `.sng` files | The library | It hands over each contained file as a part of the `.sng` file |
| Sound effects of the game, and the preview in the song list | Their own specifications | Not considered here |

## Functional requirements

### Files

- **F-1:** Files are recognized **by their content, not by their name:** Ogg Vorbis, Ogg Opus, MP3, and WAV (D-1).
- **F-2:** Each file is decoded in pieces while the song plays. One that cannot be read in pieces is decoded as a whole by the browser, beside the others (ADR-0010).
- **F-3:** **What browsers do differently is measured, not assumed.** Before the first song, two short sounds of our own show how many samples this browser's decoders add. They are cut off. If the measurement fails, no song plays,
  and trying again measures again.
- **F-4:** A file that is damaged, empty, or unknown is silent, and the others play. One that turns out to be damaged later is silent from there on. The song does not start if no file can be played.
- **F-5:** Whoever asked learns **which** files are silent, by their position in the list, so that a later message can name them.
- **F-6:** A file that is gone, or that the browser may no longer read, is a problem of its own, because choosing the folder again solves it.

### Playing

- **F-7:** The sound output is created and started **directly in the click or key press,** before anything else. Safari otherwise stays silent without an error ([SPK-019](../../../prototypes/SPK-019-audio-variants/README.md)).
- **F-8:** If the output does not run after 2 seconds, that is a problem, and the player can try again. Nothing waits without a limit. (2 seconds is an assumption, unchanged since SPEC-001.)
- **F-9:** The output runs at the rate of the sound device, and files with another rate are converted (ADR-0010). If the device has another rate when the song goes on, the sound is prepared again.
- **F-10:** A song plays from any place, after any length of silence. Going on after a pause makes a new output, which also finds a changed device.
- **F-11:** A piece that comes too late is skipped, so the song never shifts against the notes. Late pieces and missing samples are counted.
- **F-12:** The volume can change while the song plays, without a click in the sound.
- **F-13:** The output is never completely silent while it is open. Chromium otherwise switches the device off after 30 seconds, and the clock jumps (ADR-0010).
- **F-14:** **A song that ends leaves nothing behind:** its output is closed, its decoder is stopped, and its pieces are given back at once.

### Song time

- **F-15:** `audio` gives the place in the song that is heard now, as a number of seconds. During the silence before the song, the place is before the start.
- **F-16:** Song time follows ADR-0011: the clock of the page, corrected slowly towards the clock of the audio, minus the output delay that the browser reports.
- **F-17:** The song pauses by itself, and says why, when
  - the audio clock jumps by 12 ms or more. If its own steps are longer, their size counts instead, and while half of the frames take longer than 20 ms, one and a half frames count
    (approved with [SPEC-001](SPEC-001-feasibility-application.md#playing-in-sync), F-14);
  - the browser stops the output;
  - the browser reports that a sound device was connected or removed.
- **F-18:** A changed output delay alone does not pause the song. Song time follows it slowly (D-2).
- **F-19:** After a pause, the song goes on from the place that was heard, and never from before the place that was shown last, unless the clock itself was wrong.

### Problems

- **F-20:** `audio` has these codes. Each gets a message in `app`:

| Code | What the player can do |
| --- | --- |
| The output did not start | Check the sound device, and try again |
| The decoders could not be measured | Try again, or reload the page |
| The part that plays the sound could not be loaded | Reload the page |
| A file is gone | Choose the folder again |
| A file is silent | Play on, or replace the file |
| No file can be played | Choose another song |
| The sound had gaps, once for each song, with both counts of F-11 | Close other programs |
| The clock jumped, the output stopped, or the devices changed | Check headphones and speakers, and go on |

- **F-21:** The log gets the code and the numbers of F-11 and of the jump. It never gets a name, a length, or a position in the song.

## Non-functional requirements

- **N-1, sync:** 99% of the readings of song time are within 2 ms of the audio clock over a song of five minutes ([budget](../../testing/performance-budgets.md#metrics)).
- **N-2, start:** every sound is within 1 ms of its place. The known exception is MP3 without a tag from an encoder other than LAME. It can start up to 1.09 ms early (SPK-019), because the file does not say how much silence was added.
- **N-3, sound:** no late piece and no missing sample in a song with eight stereo files, on the reference computers.
- **N-4, memory:** measured before and after the move, with the method of [SPEC-001](SPEC-001-feasibility-application.md#memory-in-a-long-session-n-6). There is no threshold yet, so none is claimed.
- **N-5, privacy:** files are read in the page and its worker only. Nothing is sent (ADR-0015).
- **N-6, borders:** `audio` imports only `shared` (ADR-0005). Song time can be tested in Node.js.

## User scenarios

1. A player starts a song with eight files. All of them begin together, and stay together until the end.
2. One of the files is damaged. The song plays without it, and the player is told.
3. The player pulls out the headphones. The song pauses and says why. It goes on from the same place in the speakers.

Until the library exists, only the check page and the feasibility application show these.

## Acceptance criteria

- **AC-1:** Given files with sounds at known places, as Vorbis, Opus, MP3 with a tag, MP3 from LAME without one, and WAV, in mono and stereo and with mixed sample rates, when they play in pieces and as whole files, then every
  sound in the recorded output is within 1 ms of its place, also after a pause.
- **AC-2:** Given Safari's decoding, imitated in Chromium, then AC-1 holds. Given assumed instead of measured delays, then the same test fails.
- **AC-3:** Given a file that is damaged, empty, unknown, or damaged in the middle, then the others play, and its position in the list is reported. Given only such files, then the song does not start, and the code says so.
- **AC-4:** Given a file that can no longer be read, then the code of F-6 is reported, not the one for damage.
- **AC-5:** Given Safari's rule for starting sound, imitated, then a song starts from a click. Given an output that never runs, then the problem is reported within 3 seconds, and trying again works.
- **AC-6:** Given a song of five minutes with eight stereo files, then N-1 and N-3 hold in the installed Edge and Firefox on the typical PC, and in Safari and Chrome on the MacBook. Every automated run checks the same with a shorter song.
- **AC-7:** Given a clock that loses or gains 18 ms or more, then the song pauses within one second and goes on within 10 ms of its place. Given busy frames, a late step of a long sound buffer, or a changed output delay alone, then it does not pause.
- **AC-8:** Given a stopped output or a changed device, then the song pauses with that cause.
- **AC-9:** Given a pause, when the device has another rate afterwards, then the song goes on in the right place and at the right pitch.
- **AC-10:** Given 20 songs started and ended one after the other, then no worker and no output is left running.
- **AC-11:** Given a volume that changes from full to zero while a tone plays, then the recorded output falls without a step, and is zero afterwards.
- **AC-12:** Given a device at 96 kHz, imitated by asking for that rate, then a song with eight stereo files at 44.1 kHz has no late piece on the typical PC. 192 kHz is measured and reported (D-3).
- **AC-13:** Given files with a marker in their names and in their metadata, when each problem of F-20 happens, then the marker is neither in the log nor in the console.
- **AC-14:** Given the check page in the real build with the headers of ADR-0015, then a song plays without a violation of the policy, and nothing arrives outside.
- **AC-15:** Given the move is done, then no audio code exists twice, and the whole-game tests of the feasibility application pass with `src/audio` (D-4).

## Edge cases

| Case | Behavior |
| --- | --- |
| No files at all | The same as if none can be played |
| Files of different lengths | Each is silent after its end. The length of the song is that of the longest |
| A place after the end | Silence. Whoever plays decides when the song is over |
| More than two channels | The browser mixes the whole file down to two |
| A file that is cut off | What came before can be heard |
| A long file that can only be decoded as a whole | About 23 MB for each stereo minute. If the browser refuses, the file is silent (F-4). A browser that runs out of memory without saying so cannot be caught |
| The song is ended while it still loads | Loading stops, and nothing is left behind |
| Pausing twice, or ending after a pause | The second call does nothing |
| A computer that sleeps during a song | The clock jumps, so the song pauses (F-17) |
| A microphone or another device without a part in the song is connected | The song pauses too, because browsers do not say what changed |

## Dependencies

- [SPEC-002](SPEC-002-production-foundation.md) for problems, the log, the check page, and the tools.
- **No new package.** The two sounds of F-3 are the ones that the owner approved on 2026-12-26 as an exception from the rule against audio in the repository. They move unchanged.
- The synthetic audio files of the feasibility tests. WAV files are made by the tests themselves.

## Testing strategy

| Criterion | Test level or manual check |
| --- | --- |
| AC-1, AC-2 | Chromium with Vitest for the samples. The check page in Chromium for the recorded output, and once in the installed Edge and Firefox. **Manual in Safari,** because no automation here reaches it |
| AC-3, AC-4 | Chromium with Vitest |
| AC-5 | Smoke test with the check page |
| AC-6 | Short song: smoke test. Five minutes: agent in the installed Edge and Firefox, **manual on the MacBook** |
| AC-7 | Node.js with simulated clocks, and the check page for the pause itself. **Manual:** pulling out real headphones, once on the typical PC and once on the MacBook |
| AC-8, AC-9, AC-10, AC-11 | Chromium with Vitest or the check page |
| AC-12 | Agent, once on the typical PC. Not in CI, whose speed says nothing about it |
| AC-13 | Node.js for the log, smoke test for the console |
| AC-14 | Smoke test |
| AC-15 | `pnpm run verify`, and a search for each moved name |

- **Playwright's Firefox had no sound in this environment and on GitHub,** so checks of the recorded output are skipped there and reported as skipped. The installed Firefox covers them.
- **The manual checks come in one round** at the end, with one page that runs them after a click.
- **The minimum tested PC is not part of the round.** It ran this behavior on 2026-12-29 (SPEC-001). It is needed again only if the measurements on the typical PC get worse.

## Open questions

### Decided by the owner

On 2026-12-29, with the approval of this specification:

| | Question | Decision | Why |
| --- | --- | --- | --- |
| D-1 | Should WAV files play? The [chart documentation](../../research/findings/RES-003-chart-formats.md#sources) recommends only Opus, Vorbis, and MP3, and no sample has one | **Yes, decoded as a whole** | [RES-013](../../research/findings/RES-013-format-coverage-and-matching.md) lists it as a gap. All target browsers decoded WAV correctly in SPK-019, so only recognizing it is new. The price is memory. Reading it in pieces can follow if somebody uses it |
| D-2 | Should a lasting change of the reported output delay pause the song? ADR-0011 counts it as a sign of a changed device | **No.** This adds a note to ADR-0011 | It changed without any new device: twice in Edge on the typical PC, and up to 30 times in two minutes in Chrome on the minimum tested PC, while the browser still converted the rate there. Every pause for it there would have been wrong. The jump of the clock and the browser's events stay |
| D-3 | What about sound devices at 96 or 192 kHz, where converting takes two to four times the work? | **Support 96 kHz, and only measure 192 kHz.** If a limit is needed, it comes back to you with numbers | None of our computers has such a device, so there is no evidence of a problem yet. The game would report gaps (F-20) |
| D-4 | What happens to the audio code in `feasibility/`? | **It moves, and the feasibility application uses `src/audio`** until it is removed | One copy, as the [cleanup](../../development/roadmap.md#cleanup-before-production-code) asks. Its whole-game tests and its measurement page then protect the production code, together with the real highway. The price: its player is adapted once |
| D-5 | How far does the game itself use the audio now? | **Only its messages and log codes.** Sound comes with the library and gameplay | A button that plays a test sound would be thrown away |

### Technical questions

| Question | Blocks | Who |
| --- | --- | --- |
| Why did the audio clock lose 93 ms once in Safari with a busy page? | Nothing. It did not come back in three runs (SPEC-001) | Agent, if a check shows it again |
| Does song time stay right in Safari with a device at another rate than the files? | Nothing. The manual round includes it if the MacBook's device differs from one of the files, which have mixed rates | Agent, with the owner's round |

## Implementation plan

Approved with the specification: the evaluation that the [quality standard](../../development/code-quality.md#bringing-existing-code-to-src) asks for. Paths are below `feasibility/`.

| Part | Outcome | Reason | Tests that protect its behavior |
| --- | --- | --- | --- |
| `src/audio/file-reader.ts`, `packed-stem.ts`, `resampler.ts` | Move | Each does one thing | `pieces.browser.test.ts`, at two rates |
| `src/audio/ogg-stem.ts`, `mp3-stem.ts`, `stem-info.ts` | Refactor, then move | The behavior is right. Opening an Ogg file does five things in one function, and `stem-info.ts` mixes recognizing files with reading MP3 frames | `pieces.browser.test.ts`, `stem-info.test.ts` |
| `src/audio/decode-pieces.ts`, `pieces.ts`, `pieces.worker.ts`, `pieces.worklet.ts` | Refactor, then move | The behavior is right. Long nested functions, and a failure does not say which file it was (F-5) | `pieces.browser.test.ts` |
| `src/audio/decoder-delays.ts`, `pulses.ts`, both sounds | Refactor, then move | Making pulses serves only tests and a script, and finding them serves the game. A failed measurement cannot be repeated (F-3) | `known-sound.test.ts`, the check with imitated Safari |
| `src/audio/sound.ts`, `stems.ts` | Refactor, then move | Failures come back without their file, and as errors instead of codes | `pieces.browser.test.ts`, the check page |
| `src/audio/song-clock.ts` | Refactor, then move | One function holds the correction, the search for jumps, and its limits | `song-clock.test.ts`, with recorded and simulated clocks |
| `src/audio/output-delay.ts` | Refactor, then move | Only smoothing stays. Recording lasting changes served the report (D-2) | `song-clock.test.ts` |
| `src/audio/output.ts`, `playback.ts` | Refactor, then move | They know causes that belong to `app`, such as the guitar, and measure closing times for the report | `playback.test.ts`, `catch-up.browser.test.ts`, the check page |
| Loading and starting in `src/app/player.ts` | Rewrite in `audio` | 544 lines hold sound, picture, attempt, and report together. The part for sound becomes one interface: prepare, play, pause, end | `player.spec.ts`, `play.spec.ts` |
| `src/audio/clock-error.ts` | Move to `tests/` | It judges the clock (N-1), and the game does not need it | `song-clock.test.ts` |
| `checks/audio.ts` and what it uses | Refactor, then move to `tests/pages/` | It becomes the check page | It is the proof |

Order: first the tests that are missing, on the old code; then files and decoding, song time, playback, problems and log, WAV, and the measurements with the manual round. Each step is one or more commits, with `verify` green.

### Risks

- **Refactoring can break timing that only real computers show.** So the five-minute measurement runs before the first change and after the last one, in the same browsers.
- **The worker and the worklet are built apart from the page.** An error there may appear only in the real build, so AC-14 uses that.
- **The feasibility application changes with it** (D-4). If its limits fail afterwards, the cause is the move, and it is found before the library builds on it.

## Results

**Verified** on 2026-12-29 on the typical PC, in the installed Edge 159 and Firefox 162, with `windows-audio-check.mjs`, which is [`check-page.mjs`](../../development/automation.md#checks-in-the-installed-browsers) today. "Before" is the audio code of the feasibility application at `734c436`, and
"after" is `73044de`, with the same method.

| Check | Edge before | Edge after | Firefox before | Firefox after |
| --- | --- | --- | --- | --- |
| Worst position of a sound (AC-1) | 0.007 ms | 0.007 ms | 0.007 ms | 0.007 ms |
| Eight files, five minutes (AC-6): 99% of clock errors below | 0.35 ms | 0.30 ms | 0.55 ms | 0.20 ms |
| The same: longest clock error | 2.27 ms | 0.48 ms | 4.15 ms | 0.39 ms |
| The same: late pieces, missing samples | 0, 0 | 0, 0 | 0, 0 | 0, 0 |
| The same: ready after | 879 ms | 817 ms | 614 ms | 747 ms |
| A whole file, five minutes: longest clock error | 0.70 ms | 0.45 ms | 4.15 ms | **151.87 ms, see below** |
| Output lost 60 and 120 ms (AC-7): paused after | 308, 313 ms | 306, 311 ms | 306, 307 ms | 306, 301 ms |
| The same: place off by | 3.1, 2.2 ms | 0.6, 5.5 ms | 0.7, 0.9 ms | 1.3, 3.9 ms |
| Memory, six songs of 40 s in a row (N-4): lowest and highest | 562, 633 MB | 570, 639 MB | 1106, 1130 MB | 1093, 1132 MB |
| 20 seconds after the last song | 489 MB | 489 MB | 980 MB | 980 MB |

These are single runs, so small differences between the columns mean nothing.

**Devices with a high rate** (AC-12, D-3), imitated by asking for the rate, with eight stereo files for one minute:

| Rate | Edge | Firefox |
| --- | --- | --- |
| 96 kHz: late pieces, missing samples | 0, 0 | 0, 0 |
| 96 kHz: 99% of clock errors below | 0.25 ms | 0.25 ms |
| 192 kHz: late pieces, missing samples | 0, 0 | 0, 0 |
| 192 kHz: 99% of clock errors below | 0.25 ms | 0.65 ms |

At 192 kHz in Firefox, a second song that played beside it as one whole file lost no sample either, but 99% of its clock errors were only below 3.55 ms, which is over N-1. D-3 sets no limit for this rate.

**Found and fixed on the way,** each with a regression test:

- Under load, Playwright's Chromium sometimes names the same place for two blocks of the output. The player would have repeated 128 samples.
- Firefox refuses to close an output a second time. Nobody handled that, so stopping a song would have shown a message about an unfinished task.
- **The 151.87 ms above:** when the page is busy outside of a frame, the next reading of the audio clock in Firefox is as old as that work took. The song clock gave that one reading too much weight. The feasibility application did the same.
  One reading now counts for 20 ms at most. Both clocks were recorded with deliberate stalls in the installed browsers, and the same readings then went through both versions:

| Page busy for | Firefox: song time went back, before | After | Edge, before and after |
| --- | --- | --- | --- |
| 50 ms | 4.7 ms | 1.9 ms | 0.1 ms or less |
| 100 ms | 17.2 ms | 3.7 ms | 0.5 ms or less |
| 150 ms | 35.6 ms | 5.3 ms | 0.1 ms or less |
| 330 ms | 147.9 ms | 11.7 ms | 1.1 ms or less |

**The five-minute check was repeated with this correction** (`5441857`), and everything passed again. In both songs, 99% of the clock errors were below 0.30 ms in both browsers. The longest was 0.44 ms in Edge. In Firefox it was 9.44 ms in the whole
file, where it had been 151.87 ms, and 4.07 ms in the eight files.

## Change log

| Date | Change | Approval |
| --- | --- | --- |
| 2026-12-29 | First version | Approved by the owner on 2026-12-29 |
