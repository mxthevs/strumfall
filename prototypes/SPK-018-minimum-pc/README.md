# SPK-018: Whole game on the minimum tested PC

- **Status:** Complete
- **Last result:** 2026-12-28
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-018-minimum-pc). The commands below work only there
- **Questions:** RQ-018, RQ-036
- **Informs:** [ADR-0010](../../docs/decisions/0010-audio-playback.md), [ADR-0017](../../docs/decisions/0017-rendering.md);
  checks [ADR-0001](../../docs/decisions/0001-typescript.md)

## Hypothesis

Approved by the owner on 2026-12-26, before any code. In Chrome and Firefox on the minimum tested PC, a five minute song with eight stereo stems, the chosen look, a dense
chart, and simulated key presses runs together at one fixed resolution of at least 1280×720, with:

1. at least 60 FPS and fewer than 1% late frames,
2. no late audio piece, with decoding in a worker,
3. 99% of song clock readings within 2 ms of the audio clock,
4. no lasting rise in memory after the first minute.

### First step: the check page

A private hosted page may not allow everything the test needs. **The test can run there** if module workers, an audio worklet, and decoding of
Vorbis and Opus in pieces inside a worker all work. If one of them is missing, this spike waits for a published build, which needs its own approval (G5).
Isolation is recorded, but not required: without it, timers are coarser, and the report must state their precision.

### How each part is judged

Written before the first run of the game test.

| Part | Confirmed if | Refuted if |
| --- | --- | --- |
| 1 | The average is at least 59.5 FPS, and fewer than 1% of the gaps between frames are above 25 ms | Either is missed |
| 2 | The audio worklet reports no late piece and no missing sample | It reports any |
| 3 | 99% of readings are within 2 ms. The audio clock is coarse, so the average of its readings over the surrounding second stands for its true value | Fewer are |
| 4 | The median memory of the last minute is at most 50 MB above that of the second minute | It is more |

- Every part must hold in one run for each format (Vorbis and Opus) and browser. The first two seconds are warm-up. A run in a hidden window is void.
- **The resolution** is chosen once before the songs, as in [SPK-022](../SPK-022-adaptive-resolution/README.md), but never below 1280×720. A size can also be set by hand.
- **Memory:** a page cannot see the memory of its browser. On this PC the script reads that of all browser processes. On the minimum tested PC, the page records what the browser offers, which may be nothing in
  Firefox. There, part 4 needs the owner to read the memory of all browser processes outside the page. The log below does this every ten seconds, so that nobody has to leave full screen.
- Other computers can show faults of the test, but do not decide this spike.

**Memory in a longer session,** added on 2026-12-28, before its first run. The owner chose not to log the memory on the minimum tested PC, so part 4 stays unmeasured there. Instead, `run-memory.mjs` plays four songs in a row in one page (Vorbis, Opus, Vorbis, Opus) and reads the memory of all browser processes every ten seconds, in Edge and Firefox on Windows, and in Playwright's Chromium and Firefox on Linux (WSL2). Each song is judged by the limit of part 4. The same format is also compared between its first and second song, without a limit,
because the hypothesis sets none. The runs of eight and ten songs, and the comparisons that look for a cause, were added after the results of the first four songs. This changes neither the hypothesis nor who decides it.

## Environment

The computers are described in the [reference environment](../../docs/testing/performance-budgets.md#reference-environment).

| Computer | Browser | Runs |
| --- | --- | --- |
| Minimum tested PC, 1920×1080 at 60 Hz, plugged in, balanced power mode | Chrome 159, Firefox 161 | Check page and whole songs, from the hosted pages, in full screen |
| Typical PC | Edge 159, Firefox 162 | Whole songs in a visible window; the rest in hidden windows |
| MacBook Air M1, 60 Hz, plugged in | Chrome 159, Safari 26.2 | Whole songs in full screen |
| Linux in WSL2 on the typical PC | Playwright's Chromium and Firefox | Memory, and recordings of the audio clock |

The drawing uses Three.js 0.188.0. The hosted pages are not isolated: their timer steps are 0.1 ms in Chrome and 1 ms in Firefox.

## Implementation

`check/` is the check page. `run-check.mjs` opens it in Edge or Firefox to test the page itself. The hosted copy is a private page of the owner, which saves each report with
the page.

`game/` is the whole-game test. It joins the audio player of SPK-019 (decoding in a worker, mixing in an audio worklet), the song clock of SPK-008, and the look of SPK-017 with the choice of resolution of
SPK-022.

| File | Contents |
| --- | --- |
| `make-audio.mjs` | Makes eight stereo stems of five minutes, as Vorbis at 44.1 kHz and as Opus at 48 kHz: pulsing chords with noise, about 90 kbit/s each. Git ignores them |
| `prepare.mjs` | Copies the parts of earlier spikes into `game/built/`, which Git ignores |
| `game/chart.mjs` | A dense chart, up to eight strums per second and about 40% chords, and a simulated player who skips 3% of the notes |
| `game/verdict.mjs`, `game/game.test.mjs` | The criteria above as code, and tests |
| `game/page.mjs` | The test page. It saves its report with a hosted page or through the local server |
| `host.mjs`, `run-hosted.mjs` | Make the copies to host, of this test and of SPK-022, and try them in Edge and Firefox |
| `run-memory.mjs` | Reads the memory of several songs in a row, in browsers on Windows and on Linux |
| `run-clock.mjs`, `replay-clock.mjs` | Record the audio clock on Linux, and judge the recordings with three song clocks |
| `run-game.mjs` | Runs it in Edge or Firefox on Windows, and reads the memory of all browser processes |

Key presses are events that the page sends to itself. They cost what real ones cost in the page, but say nothing about the delay of a keyboard.

## Test procedure

The check page needs `stems.mjs` and three short sound files from [SPK-019](../SPK-019-audio-variants/README.md); the script copies the first, and the
files are `tone.ogg` (Vorbis), `tone-opus.ogg`, and `tone.mp3` from its `audio/` folder.

```bash
node prototypes/SPK-018-minimum-pc/run-check.mjs edge
```

The game test needs ffmpeg once, for the sound files:

```bash
node prototypes/SPK-018-minimum-pc/make-audio.mjs
```

```bash
node prototypes/SPK-018-minimum-pc/prepare.mjs
```

```bash
node prototypes/SPK-018-minimum-pc/run-game.mjs edge
```

`--seconds 12 --headless` gives a short run, and `--fault late`, `busy`, or `clock` adds a fault that the test must notice.

**Hosted copies:** run `prepare.mjs`, then `host.mjs`, then `run-hosted.mjs edge game` and the same with `firefox` and `highway`.

**On the minimum tested PC,** plugged in, with the screen set to stay on, in Chrome and then in Firefox:

1. Open the check page, press **Start**, and wait for the verdict. It takes about ten seconds.
2. Start the memory log in a terminal. It writes the time, and the resident memory of all Chrome and all Firefox processes in MB:

   ```bash
   while sleep 10; do echo "$(date -u +%FT%TZ) $(ps -eo rss=,args= | awk '/[c]hrome/{c+=$1} /[f]irefox/{f+=$1} END{printf "%d %d",c/1000,f/1000}')"; done | tee memory-log.txt
   ```

3. Open the page of the whole game, press **Start**, and touch nothing until it is finished, about 11 minutes. Then paste the log there and save it.
4. Stop the log, and run the page of [SPK-022](../SPK-022-adaptive-resolution/README.md), about 21 minutes.

Resident memory counts memory that processes share more than once. That makes the total too high, but part 4 judges only its rise.

## Results

### Check page

2026-12-26, served locally with our security headers, headless Edge 159 and Firefox 162.0.2: every required part works in both. Before the sound files existed, the page
correctly answered that the test could not run. Workers and worklets made from memory do not start there, because our policy forbids them.

2026-12-28, the hosted copy on the minimum tested PC, Chrome 159 and Firefox 161: **the test can run there** in both.

### Game test

**Full songs on the minimum tested PC: everything holds, except the song clock in one of four cases.** 2026-12-28, one run of five minutes for each case. The page chose 1920×1080, after measuring 4.8 ms per frame in Chrome and
5.9 ms in Firefox, of 12.5 ms allowed.

| | Chrome 159, Vorbis | Chrome, Opus | Firefox 161, Vorbis | Firefox, Opus |
| --- | --- | --- | --- | --- |
| **Part 1:** frames per second | 60 | 60 | 60 | 60 |
| Late frames, longest gap | 0, 16.8 ms | 0, 16.8 ms | 0, 17.2 ms | 0, 17.2 ms |
| **Part 2:** late pieces, missing samples | 0, 0 | 0, 0 | 0, 0 | 0, 0 |
| **Part 3:** readings within 2 ms (limit 99%) | **95.5%** | 100% | 100% | 100% |
| Clock error: median, 99th percentile, maximum | 0.66, 4.19, 4.95 ms | 0.11, 0.40, 0.58 ms | 0.14, 0.53, 0.76 ms | 0.14, 0.51, 0.77 ms |
| Jumps that the clock followed | **36** | 0 | 0 | 0 |
| **Part 4:** memory of the browser | Not measured | Not measured | Not measured | Not measured |
| Script time per frame: median, 99th percentile, maximum | 1.2, 1.7, 3.6 ms | 1.2, 1.6, 4.7 ms | 2, 3, 11 ms | 2, 3, 8 ms |
| Ready after loading | 4.1 s | 3.0 s | 3.2 s | 3.5 s |

- The owner heard no fault in Chrome and reported none in Firefox.
- All 2,070 simulated strums of each song were matched to their notes.
- **Part 4** needed a log outside the page, which the owner chose not to make. Chrome shows a page only its script memory, which rose by 0 and 1 MB.

#### Why the clock failed

The report of a run keeps only a summary of the clock, so the failed song cannot be judged again. These recordings and one simulation look for the cause on another computer. 2026-12-28, Linux in WSL2, 40 to 50 seconds each, with
`run-clock.mjs` and `replay-clock.mjs`. "Buffer" is the delay that the page asked for. The third clock is the one of the [feasibility application](../../docs/specifications/features/SPEC-001-feasibility-application.md), which sees a jump from 12 ms on, by comparing the newest readings.

| Audio clock | This test's clock, 4 ms: jumps, within 2 ms | The same with 12 ms | Feasibility application: jumps seen, within 2 ms |
| --- | --- | --- | --- |
| Chromium, shortest buffer, 44.1 and 48 kHz | 0, 100% each | 0, 100% | None, 100% |
| Firefox, shortest buffer, 44.1 kHz | **6, 97.1%** | 0, 99.8% | None, 99.8% |
| Firefox, shortest buffer, 48 kHz | **8, 97.2%** | 0, 100% | None, 100% |
| Chromium, 20 ms, 48 kHz | **75, 69.0%** | 0, 99.1% | **Yes**, 99.1% |
| Chromium, 40 ms, 44.1 kHz | **123, 37.0%** | 1, **97.6%** | **Yes**, **97.8%** |
| Chromium, 40 ms, 48 kHz | **191, 16.2%** | 118, **19.2%** | **Yes**, **72.9%** |
| Simulated: 44.1 kHz in blocks of 40 ms, five minutes | **79, 95.7%** | 0, 99.9% | None, 99.9% |

- **Likely cause (hypothesis): false jumps.** When the audio clock moves in large, uneven steps, the average over 200 ms can be more than 4 ms wrong although nothing jumped. This test's clock then follows the error at once.
  The simulation gives nearly the same picture as the failed song: 95.7% within 2 ms and a largest error of 4.6 ms, against 95.5% and 5.0 ms.
- **What speaks for it:** even the median error was six times that of the next song, so the clock was uneven during the whole song and not at single moments. Only the Vorbis song runs at 44.1 kHz. The sound had no gap.
- **What is not shown:** that the audio clock really moved in such steps there. The failure itself was not repeated, and Chromium in WSL2 did not have it with the shortest buffer.
- **A limit of 12 ms would probably have avoided it.** It does so in every recording with the shortest buffer, which is what the game asks for.
- **With large buffers, 12 ms is not enough either,** and the feasibility application would see jumps where there are none, which pause the song. The game does not ask for such buffers, but a sound system may use them anyway.

**Full songs on the typical PC: every part holds.** It is not the minimum tested PC, so this does not decide the spike. 2026-12-26, Ryzen 5 5600X, RTX 5060, 180 Hz, one run of five minutes for each case, in a
visible window that was not full screen, drawn at 1920×1080, the largest size for the 1920 pixels that the script sets:

| | Edge 159, Vorbis | Edge, Opus | Firefox 162, Vorbis | Firefox, Opus |
| --- | --- | --- | --- | --- |
| **Part 1:** frames per second | 180 | 180 | 180 | 180 |
| Late frames, longest gap | 0, 6.1 ms | 0, 11.1 ms | 0, 5.6 ms | 0, 5.6 ms |
| **Part 2:** late pieces, missing samples | 0, 0 | 0, 0 | 0, 0 | 0, 0 |
| **Part 3:** readings within 2 ms | 100% | 100% | 100% | 100% |
| Clock error: 99th percentile, maximum | 0.20, 0.50 ms | 0.28, 0.58 ms | 0.21, 0.43 ms | 0.22, 0.61 ms |
| **Part 4:** memory in the second minute, in the last | 775, 741 MB | 778, 802 MB | 1,463, 1,504 MB | 1,475, 1,463 MB |
| Rise (limit 50 MB) | −34 MB | 24 MB | **41 MB** | −12 MB |
| Script time per frame: median, 99th percentile | 0.5, 0.8 ms | 0.5, 0.9 ms | 0.9, 1.6 ms | 0.9, 1.5 ms |

- **Memory** covers all processes of the browser, including the browser itself. Firefox with Vorbis came close to the limit. The next song, in the same page, did not rise, so nothing suggests a leak,
  but one run cannot rule it out.
- All 2,070 simulated strums of each song were matched to their notes.

**Full songs on the MacBook: the frame rate fails, sound and clock hold.** 2026-12-26, MacBook Air M1, 60 Hz, plugged in, full screen, one run by the owner per browser. The page chose 1920×1080, after measuring 10.8 ms
per frame in Chrome and 10.3 ms in Safari, of 12.5 ms allowed.

| | Chrome 159, Vorbis | Chrome, Opus | Safari 26.2, Vorbis | Safari, Opus |
| --- | --- | --- | --- | --- |
| **Part 1:** frames per second | **42.1** | **42.0** | **49.5** | **41.5** |
| Late frames | **40.8%** | **42.8%** | **8.8%** | **17.1%** |
| Longest gap | 67.7 ms | 51.9 ms | 34 ms | 34 ms |
| **Part 2:** late pieces, missing samples | 0, 0 | 0, 0 | 0, 0 | 0, 0 |
| **Part 3:** readings within 2 ms | 100% | 100% | 100% | 100% |
| Clock error: 99th percentile, maximum | 1.30, 1.64 ms | 0.45, 0.76 ms | 0.29, 0.59 ms | 0.31, 0.42 ms |
| **Part 4:** rise of script memory only | −3 MB | 0 MB | Not offered | Not offered |
| Script time per frame: median, 99th percentile | 2.1, 3.1 ms | 2.2, 3.1 ms | 2.4, 3.4 ms | 2.6, 3.6 ms |

- **The graphics chip is the limit, not the script,** which needs about 2 ms of each frame.
- **The resolution was chosen too high.** Right before, [SPK-022](../SPK-022-adaptive-resolution/README.md) had kept the computer busy for 40 minutes, and it shows the same: a size that measures within the
  limit for a second does not hold for a song. Here every song failed, not only some. Whether the sound, the denser chart, or only the warm computer explains the difference is open.
- **Late frames did not disturb the song clock** in Chrome or Safari, unlike in Firefox on the PC. Firefox was not run on the MacBook.
- The owner heard no fault in the sound.
- Part 4 cannot be judged: no browser here shows its whole memory to a page.

**Short runs before that,** which checked the test itself. Same PC, **headless**, 12 seconds for each format:

| | Edge 159, Vorbis | Edge, Opus | Firefox 162, Vorbis | Firefox, Opus |
| --- | --- | --- | --- | --- |
| Frames per second | 180 | 180 | 178.5 | 178.3 |
| Longest gap | 6.1 ms | 5.9 ms | 11.1 ms | 11.1 ms |
| Late pieces, missing samples | 0, 0 | 0, 0 | 0, 0 | 0, 0 |
| Song clock error, 99th percentile | 0.11 ms | 0.08 ms | 0.48 ms | 0.33 ms |
| Ready after loading | 0.15 s | 0.14 s | 0.26 s | 0.18 s |
| Script time per frame: median, 99th percentile | 1.6, 2.5 ms | 1.7, 2.6 ms | 2.2, 3.4 ms | 2.0, 3.2 ms |

- **The test notices faults** (8 seconds each):

| Fault | Noticed as |
| --- | --- |
| Sound starts four seconds too soon for the decoder | 7,168 missing samples in Edge; 14,848 and 7 late pieces in Firefox |
| Every 30th frame blocked for 35 ms | 3.4% late frames in Edge, 3.3% in Firefox |
| Song clock wrong by 6 ms in 5% of frames | Only 95.1% of readings within 2 ms (run in Firefox only) |

- **Blocked frames also disturbed the song clock in Firefox:** only 62.7% of readings were within 2 ms, and the clock followed 11 jumps in 8 seconds. In Edge, all stayed within 0.5 ms.
  **Hypothesis:** if the minimum tested PC misses frames in Firefox, part 3 may fail there because of part 1.

**Memory over several songs, on the typical PC.** 2026-12-28, hidden windows, all songs in one page, 1920×1080 on Windows. On Linux (WSL2) the processor draws, so the picture was only 1280×180, at 10 to 17 FPS: those runs cover
the sound and the decoding, but hardly the graphics. No run had a late piece or a missing sample.

| Rise within each song (limit 50 MB) | Four songs of five minutes | Ten songs of five minutes |
| --- | --- | --- |
| Edge 159, Windows | −12, −2, −5, 15 MB | −8 to 17 MB |
| Firefox 162, Windows | 41, **69**, 28, 8 MB | **52**, 41, 22, 14, 4, 36, 7, 13, 9, 17 MB |
| Playwright's Chromium, Linux | 4, 5, 4, 7 MB | Not run |
| Playwright's Firefox, Linux | −29, −4, 5, −3 MB | Not run |

- **Firefox on Windows missed the limit** in 2 of 14 songs.
- **The check notices a leak:** 2 MB kept in every second made each browser fail, with a rise of 105 to 123 MB in a song of three minutes.
- **Memory also grew from song to song** in all four browsers. Over ten songs, the last minute went from 762 to 1,088 MB in Edge, and from 1,481 to 1,780 MB in Firefox, without leveling off.
- **One cause was this test.** It left the message port of each finished player open. With the port closed, eight short songs no longer grew in Edge (853 MB after the first, 751 MB after the last; before, 825 and 1,046 MB). Firefox still
  grew. There, loading the sound files only once cut the growth over six short songs from 107 to 44 MB, so part of it is files of earlier songs. Why Firefox keeps them is open.

**With the fix,** eight songs of three minutes. Every song stayed within the limit. Firefox also loaded its files only once:

| Memory in the last minute, song 1 to 8 | |
| --- | --- |
| Edge | 754, 742, 768, 765, 788, 778, 800, 802 MB |
| Firefox | 1,434, 1,433, 1,436, 1,518, 1,498, 1,496, 1,504, 1,502 MB |

- Growth is much smaller, but not zero. These runs cannot show whether it ends.
- **For the game:** after each song, close the port of the player, drop its pieces, and stop the decoder. A long session needs its own check, with files chosen from a folder instead of fetched ones, as here.
- The hosted copies were made before this fix. They play only two songs.

**The hosted copies were tried** on 2026-12-28 on the typical PC, in hidden windows of Edge and Firefox, without isolation as on the host, with songs of 12 seconds. All parts of the test ran, and reports and memory logs were saved to an imitated database. The timer steps are 0.1 ms in Edge and 1 ms in Firefox.

- **Full screen was imitated,** because browsers under automation refuse it even on an empty page. The first version then went on with a small drawing. Now the page stops and asks to press Start again.

**Not done:** a run on the MacBook at a lower resolution, and part 4 on the minimum tested PC.

## Limitations

- One run per case and computer. The failed clock was not repeated on the minimum tested PC.
- Memory on the minimum tested PC is unknown. The typical PC and Linux in WSL2 cannot replace that.
- Key presses were simulated, so nothing here shows the delay of a keyboard or a guitar.
- Synthetic sound and one dense chart. Files came from a server, not from a chosen folder.
- 1920×1080 was the largest size that the display of the minimum tested PC allows.

## Conclusion

On the minimum tested PC, in Chrome 159 and Firefox 161:

1. **Confirmed.** 60 FPS at 1920×1080 without a late frame, in all four cases.
2. **Confirmed.** No late piece and no missing sample, with decoding in a worker.
3. **Refuted,** by one case of four: Chrome with Vorbis reached 95.5% instead of 99%. The likely cause is the song clock of this test, which took uneven readings for jumps from 4 ms on, and not the playback.
4. **Not measured.** On the typical PC, Firefox missed the limit in 2 of 14 songs before a fault of this test was fixed, and in none of 8 afterwards.

**As written, the hypothesis is therefore not confirmed.** What it was meant to show for drawing and playback holds.

## Follow-up work

- **[ADR-0010](../../docs/decisions/0010-audio-playback.md):** part 2 was its last open assumption. The owner accepted it on 2026-12-28.
- **[ADR-0017](../../docs/decisions/0017-rendering.md):** not reopened. Whole songs hold 60 FPS at 1920×1080 there.
- **[ADR-0001](../../docs/decisions/0001-typescript.md):** scripts took at most 11 ms in a frame, and no frame was late.
- **[ADR-0011](../../docs/decisions/0011-song-clock.md):** the limit for a jump is tuning, so the decision stands. The feasibility application should repeat part 3 there with its own clock, if that can be short, and record the readings, not only a summary
  (N-3 and AC-26 of SPEC-001).
- **For the game:** close the player fully after each song, and measure the memory of a long session (RQ-031), on the typical PC or the MacBook.
- **The code** is disposable. [SPEC-001](../../docs/specifications/features/SPEC-001-feasibility-application.md#where-the-code-lives) lists what was taken over. The rest leaves `main` with the
  [cleanup](../../docs/development/roadmap.md#cleanup-before-production-code).
