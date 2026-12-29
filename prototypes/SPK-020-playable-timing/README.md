# SPK-020: Playable timing

- **Status:** Complete
- **Last result:** 2026-12-26
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-020-playable-timing). The commands below work only there
- **Questions:** RQ-015, RQ-017
- **Informs:** [ADR-0011](../../docs/decisions/0011-song-clock.md), and part 3 of [SPK-021](../SPK-021-guitar-readers/README.md)

## Hypothesis

Approved by the owner on 2026-12-26, before any code:

1. After calibration, a player who strums on the beat is judged within 10 ms of zero on average, on each of the owner's computers (RQ-015).
2. The same holds with sound only and with pictures only, which confirms how [ADR-0011](../../docs/decisions/0011-song-clock.md) combines the two results.
3. Three calibrations in a row differ by less than 10 ms.
4. Unplugging headphones during a song either keeps the audio clock running or reports a change, so the game can pause and continue from the same
   position (RQ-017).

### How each part is judged

Written before the first run.

One calibration is a test with sound only (S) and a test with pictures only (P), of 24 beats each. A test's result is the **median** distance between strums and beats. The
calibration used afterwards is the median of the three. Then come three check songs of 24 beats: sound and pictures, sound only, and pictures only. The player sees no results
in between.

| Part | Confirmed if | Refuted if |
| --- | --- | --- |
| 1 | In every tested browser and computer, the **mean** distance in the check song with sound and pictures is at most 10 ms | It is larger in two attempts in a row |
| 2 | The same for the check songs with sound only and with pictures only | The same |
| 3 | The largest and smallest S differ by less than 10 ms, and so do those of P, in every setup | Either differs more |
| 4 | Through the unplugging, the audio clock stays within 20 ms of real time, **or** the browser reports a change within one second. After pausing and resuming, the song continues within 10 ms of where it paused | The clock deviates and nothing is reported, or the position is lost |

- **Valid tests:** a strum counts for the nearest beat. At least 18 of 24 beats need a strum within 250 ms while calibrating and 150 ms in a check song. Otherwise the test
  is repeated, and the report says so.
- **SPK-021, part 3:** S and P are compared between the readers. The readers run in different browsers, so a difference above 10 ms is inconclusive unless the
  cause can be separated.

**Known limits:** the minimum tested PC is not tested here. One player shows whether the method can work, not how well others do. If single strums
scatter by 20 ms, which is an assumption, the mean of 24 is itself uncertain by about 4 ms. Wireless headphones are not available.

## Environment

2026-12-26. The computers are described in the [reference environment](../../docs/testing/performance-budgets.md#reference-environment).

| Computer | Browser | Input | Sound output |
| --- | --- | --- | --- |
| The owner's Windows PC, without speakers | Edge 159 | The real guitar, through WebHID in a worker | Wired headphones |
| The same | Firefox 162 | The real guitar, through the Gamepad API | Wired headphones |
| MacBook Air M1 | Chrome 159 | The real guitar, through WebUSB in a worker | Wired headphones, and the speakers once these were unplugged |
| The same | Safari 26.2 | Keyboard | The same |

The simulated player ran in headless Edge 159 and Firefox 162.0.2, and the clock under trouble in Edge 159 and Firefox 162, all on the Windows PC. **Not recorded:** the versions of Windows, macOS, and Node.js, the
refresh rates of the displays, and the models of the headphones.

## Implementation

| File | Contents |
| --- | --- |
| `calibration.mjs`, `calibration.test.mjs` | The arithmetic of ADR-0011 without a browser, and its tests |
| `page.mjs`, `index.html` | The guided check: three calibrations, three check songs, and the headphones |
| `player.worklet.mjs` | Plays a generated song: a click per beat over a tone that is never silent |
| `reader.worker.mjs` | Reads the guitar through WebHID or WebUSB in a worker, as SPK-021 found necessary. If the worker fails, the page reads it, and the report says so |
| `readers.mjs`, `clock.mjs` | Copies from SPK-021 and SPK-008, so that the folder can be packed for the MacBook |
| `simulate.mjs`, `simulate.html`, `run.mjs` | A made-up player with known delays |
| `run-page.mjs` | Opens the real page and presses the space bar in the first song |
| `jumps.html`, `jumps.mjs`, `burn.mjs`, `run-jumps.mjs`, `detect.mjs` | The second follow-up: records the clock under trouble and with real losses, and compares two detectors |

Notes are drawn as plain bars on a 2D canvas, not with the game's highway. A heavier picture could reach the display later.

## Follow-up

Added after the first sitting. It changes no hypothesis or limit. `index.html?follow-up` asks:

1. **Do strums follow the notes?** Six songs with pictures only, drawn 40 ms later, unchanged, or 40 ms earlier, in a random order that is not shown.
2. **Is the double fret press a finger or a contact?** Forty chords, with the time between release and new press.
3. **What does the page notice while the only headphones are unplugged and plugged in again?** At least ten seconds after each.

With the simulated player, strums moved by 76 ms in Edge and 80 ms in Firefox, where 80 was expected.

## Second follow-up: which jump of the clock means a changed device

Written before the first run. It changes no hypothesis of the spike, and checks the one in [ADR-0011](../../docs/decisions/0011-song-clock.md): a limit between 9 and 18 ms separates a changed device from everything else.

- **Must not count as a change,** for 8 seconds each: nothing special; every 30th frame blocked for 35 ms; every frame busy for 10 ms; one block of 150 ms per second; all processor cores busy; much memory thrown away.
- **Must be noticed:** real losses of audio clock time, made by suspending the audio output six times and resuming it 10 to 90 ms later. No device is unplugged, because that needs a person. The measured losses with real
  headphones were 18 to 70 ms.
- **Two detectors** are compared on the same recording. **Mean:** the average error over 200 ms, as the song clock of SPK-008 uses it. **Newest:** a late reading can only be too old, never too new, so
  the largest reading in 300 ms stands for the truth, compared with that of the 300 ms before.
- **Confirmed for a detector** if some limit from 9 to 18 ms gives no false alarm and misses no loss, in both browsers.

## Test procedure

**The check itself:**

```bash
node --test prototypes/SPK-020-playable-timing/calibration.test.mjs
```

```bash
node prototypes/SPK-020-playable-timing/run.mjs edge "sound=70&display=25&input=12&unplug"
```

`fault=none` skips the calibration, and `fault=wrong-way` moves the notes in the wrong direction. Both must fail.

**With the owner:** run `node prototypes/shared/serve.mjs`, open `http://localhost:4280/SPK-020-playable-timing/`, and follow the page.

## Results

### The owner on Windows

2026-12-26, one run per browser, with the real guitar and wired headphones. Negative means before the beat. The PC has no speakers. All values are in milliseconds.

| | Edge 159, WebHID in a worker | Firefox 162, Gamepad API |
| --- | --- | --- |
| S in three calibrations | -67.6, -39.8, -39.0 | -60.0, -56.4, -22.6 |
| P in three calibrations | -64.5, -68.8, -64.9 | -78.9, -75.8, -87.4 |
| **Part 3:** difference of S, and of P | **28.6**, 4.3 | **37.4**, **11.6** |
| **Part 1:** mean with sound and pictures | 6.4 | -3.5 |
| **Part 2:** mean with sound only | -1.0 | 19.1, then -3.1 |
| **Part 2:** mean with pictures only | **-23.1, then -26.0** | 1.0 |
| Scatter of single strums, over all tests | 16 to 35 | 14 to 46 |

- **The player strums before the beat,** by 40 to 80 ms in every calibration. Whether that is a habit of the player or a wrong delay reported by the browser cannot be told from this.
- **S changes from song to song.** Chance alone, estimated by drawing again from the same strums, gives a difference as large in 15% of cases in Edge and 2% in Firefox. The limit
  of 10 ms would be met in 19% and 36% of cases even if nothing changed. So the limit is hard to meet with 24 strums, and in Firefox the player probably also changed.
- **Pictures only failed in Edge,** and the failure is as large as the whole correction (P minus S is -25 ms). In all five tests with pictures in Edge, the strums came 64 to 69 ms
  before the notes would have arrived without a correction, whether the notes were moved or not. In Firefox they followed. The simulated player follows in both browsers, so the drawing does move. The cause is
  open.
- **Headphones, Edge only:** the audio clock stayed within 0.6 ms of real time, no event was reported, and the song paused and continued from the same position. But the watch ended less
  than four seconds after the song began, because the button was pressed early. **Firefox was skipped,** because without speakers there was nothing to hear.

### The owner on the MacBook

2026-12-26, one run per browser, MacBook Air M1 with wired headphones. All values are in milliseconds.

| | Chrome 159, guitar through WebUSB in a worker | Safari 26.2, keyboard |
| --- | --- | --- |
| S in three calibrations | -41.5, -21.2, -28.8 | -20.9, -41.5, -23.5 |
| P in three calibrations | -72.5, -72.5, -79.7 | -35.9, -34.9, 8.2 |
| **Part 3:** difference of S, and of P | **20.3**, 7.3 | **20.5**, **44.1** |
| **Part 1:** mean with sound and pictures | 24.2, then 7.6 | **11.3, then 12.5** |
| **Part 2:** mean with sound only | -36.8, then -2.9 | **14.2, then 19.5** |
| **Part 2:** mean with pictures only | 18.7, then -1.6 | 6.6 |
| P minus S, the correction of the pictures | -43.7 | -11.4 |

- **Chrome passes every check song, but only on the second try.** Two songs in a row differed by 17 to 34 ms with the same calibration.
- **Safari misses the limit by 1 to 10 ms.** The player strummed less early in the check songs than in the calibration.
- **Unplugging the headphones,** which here moves the sound to the speakers:

| | Chrome | Safari |
| --- | --- | --- |
| Largest deviation of the clock (limit 20) | 70 ms | 66 ms |
| `devicechange` or state change | None | None |
| Reported delay | 16, then 5, then 32 ms, and stays | 2, then 21 ms, and stays |
| What the owner heard | The song went on through the speakers | The same |
| Pausing and continuing | From the same position | The same |

### The follow-up on Windows

2026-12-26, one run by the owner per browser.

**1. Strums follow the notes, but the player's own lead changes more than expected.**

| Notes drawn | Edge, median of each song | Firefox, median of each song |
| --- | --- | --- |
| 40 ms later | -77, -89 | -42, -65 |
| Unchanged | -106, -82 | -86, -85 |
| 40 ms earlier | -120, -143 | -109, -164 |
| Strums moved per ms of drawing | 0.61 ± 0.18 | 1.04 ± 0.27 |

The ± is one standard error. With pictures only, songs drawn the same way still differ by about 15 ms in Edge and 22 ms in Firefox. In Edge, the strums came 65 ms early in the
first sitting and 94 ms early in this one. So the failure with pictures only in Edge is probably a change in the player's lead, which hid the correction of 25 ms.
This is a **hypothesis**: the follow-up shows that such changes are large enough, not that one happened.

**2. No sign of a weak contact.** Edge recorded 242 fret presses. No fret came back within 100 ms of its release, while a bouncing contact would show gaps of a few milliseconds. Five gaps
of 108 to 150 ms fit quickly repeated chords. The owner says that the test may not have gone as asked, and skipped it in Firefox, which does not matter for the guitar's contacts. If double
presses exist, they are rarer than about 1.2% of presses (95% limit).

**3. Unplugging the only headphones stops the audio clock briefly, and no event reports it.**

| | Edge | Firefox |
| --- | --- | --- |
| Clock lost when unplugged | 57 ms | 49 ms |
| Clock lost when plugged in again | 32 ms | 63 ms, in three steps of 18 to 25 ms |
| `devicechange` or state change | None | None |
| Other signs | The reported delay went from 40 to 10 and back within 30 ms | None |
| Afterwards | The clock ran on, and the song came back by itself | The same |

### Which jump means a changed device

2026-12-26, Edge 159 and Firefox 162 on the Windows PC, two runs each, with `node prototypes/SPK-020-playable-timing/run-jumps.mjs edge` or `firefox`. The table joins both runs.

| | Edge | Firefox |
| --- | --- | --- |
| Clock lost by the simulated changes | 10 to 20 ms, then 19 to 100 ms | 51 to 60 ms, then 50 to 120 ms |
| Lasting change after 8 s of trouble, at most | 0.7 ms | **7.2 ms**, with busy frames |
| **Mean:** limits without a false alarm or a miss | 9 and 12 | 9, 12, 15, and 18 |
| **Newest:** limits without a false alarm or a miss | 9, 12, 15, and 18 | 12, 15, and 18 |

- **Confirmed for both detectors.** The limit of 12 ms works for both, in both browsers and all four runs. "Newest" has more room: it works from 12 to 18 ms.
- **"Mean" misses small changes** in Edge from 15 ms up. **"Newest" gives false alarms** in Firefox at 9 ms.
- **The criteria changed once.** In Edge's first run, the pauses of the audio output cost only 10 to 20 ms, less than real headphones do. They were made longer for the second run. The limits and the detectors stayed the same, and the
  first run is included above. Only losses above 18 ms had to be noticed.
- **Not tested:** the MacBook, the minimum tested PC, and real devices with these detectors. Firefox really lost up to 7 ms with busy frames, so a slower computer may lose more.

### The check itself

On 2026-12-26, before any person played, in headless Edge 159 and Firefox 162.0.2. The simulated player has known delays that the
page does not know, and scatters by 8 ms.

| Browser | Hidden delays: sound, display, input | Expected S and P | Found S and P | Mean in the check songs: both, sound, pictures |
| --- | --- | --- | --- | --- |
| Edge | 70, 25, 12 ms | 82, 37 | 82.7, 35.3 | 0.6, 1.3, 0.1 ms |
| Firefox | 70, 25, 12 ms | 82, 37 | 82.7, 35.3 | 0.5, 1.3, 0.2 ms |
| Edge, without calibration | 70, 25, 12 ms | | | **83, 80, 39 ms: fails, as intended** |
| Firefox, notes moved the wrong way | 70, 25, 12 ms | | | 0.5, 1.2, **-95 ms: fails, as intended** |
| Firefox, player follows the pictures | 5, 90, 12 ms | 17, 102 | 17.8, 100.4 | 2.9, 1.2, 0.1 ms |
| Edge | 150, 40, 15 ms | 165, 55 | 165.8, 53.4 | 0.5, 1.2, 0.1 ms |

- **A wrong picture correction can stay unnoticed with sound on,** because the player can follow the sound. Only the song with pictures alone showed it.
- Pausing and resuming kept the position in both browsers. No headphones were unplugged.

### What scatter alone does to the limits

Calculated on 2026-12-26, before any person played, from 20,000 simulated players per row whose strums scatter normally and who are otherwise perfect:

| Scatter of single strums | Part 3 passes for S and P together | One check song is within 10 ms |
| --- | --- | --- |
| 8 ms | 100% | 100% |
| 10 ms | 97% | 100% |
| 15 ms | 74% | 99% |
| 20 ms | 45% | 94% |
| 25 ms | 26% | 87% |

So part 3 can fail although nothing is wrong with the method, if the player scatters by 15 ms or more. The hypothesis and its limit stay as approved. The report gives each test's
scatter, so that such a failure can be recognized.

## Limitations

- **One player,** with one guitar and one run per browser, and one more on Windows for the follow-up. This shows whether the method can work, not how well others do.
- **The minimum tested PC and wireless headphones** were not tested.
- **The sound output on Windows** was tested with headphones only. The first watch over unplugged headphones in Edge ended too early, and Firefox was skipped then. The follow-up repeated both.
- **The limit on jumps of the clock** was tested on the Windows PC only, with losses made by suspending the output and not with real devices.
- **24 strums are few.** For a player who scatters by 15 ms or more, part 3 often fails by chance ([calculation](#what-scatter-alone-does-to-the-limits)).
- **Notes were plain bars on a 2D canvas.** A heavier picture could reach the display later.
- **The cause of the negative picture value** is not known: the player, or a wrong delay reported by the browser.

## Conclusion

Four setups were tested: Edge and Firefox on the Windows PC, Chrome and Safari on the MacBook. The minimum tested PC was not.

1. **Refuted,** because of one setup. With sound and pictures together, which is how the game is played, the owner was within 10 ms of zero in Edge, Firefox, and Chrome, in Chrome on the second try. In
   Safari the mean was 11.3 and 12.5 ms.
2. **Refuted.** Pictures only failed in Edge, and sound only in Safari. The other six cases passed.
3. **Refuted** in all four setups, by 20 to 44 ms. The [calculation](#what-scatter-alone-does-to-the-limits) made before any person played shows that this limit often fails by chance.
4. **Refuted.** The clock lost 49 to 70 ms everywhere, and no event told the page. On the MacBook, the reported delay changed for good, and a page that keeps reading it could notice. On Windows it only flickered in Edge, and
   did not change in Firefox. Pausing and continuing from the same position works everywhere.

What this means for [ADR-0011](../../docs/decisions/0011-song-clock.md):

- **The audio clock as the source of song time is not in doubt.** The parts that fail are the calibration and noticing a changed device.
- **The game can notice a changed device by the clock itself.** Every change cost at least 18 ms at once, while the largest jump seen without one was about 9 ms
  ([SPK-014](../SPK-014-interruptions/README.md)). The [second follow-up](#which-jump-means-a-changed-device) confirms that a limit
  of 12 ms separates them on the Windows PC.
- **One calibration of 24 strums is too uncertain.** The player's lead varies by 15 to 20 ms or more between songs, so several short tests are needed, with a visible spread.
- **The value for pictures should not be applied as planned.** P minus S was negative in all four setups (-11 to -44 ms), so notes would be drawn later. A display cannot have a negative delay. Either the browsers
  report too much sound delay, or this player leads more with pictures than with sound, which contradicts the assumption in the ADR. One player cannot settle which.

## Follow-up work

- **[ADR-0011](../../docs/decisions/0011-song-clock.md)** was accepted after this spike, with three changes that follow from it: several calibration songs, a picture value that starts at zero, and noticing a changed device by the clock.
- **[SPEC-001](../../docs/specifications/features/SPEC-001-feasibility-application.md)** took these over (F-14, F-15, and F-26 to F-28). Its runs with the owner on 2026-12-27 are recorded there and not here.
- **Open:** whether the limit of 12 ms holds on the minimum tested PC (RQ-017), how other players and wireless headphones behave, and where the negative picture value comes from.
- **The code** is disposable. [SPEC-001](../../docs/specifications/features/SPEC-001-feasibility-application.md#where-the-code-lives) lists the files that were rewritten for the feasibility application. The rest leaves `main` with the [cleanup](../../docs/development/roadmap.md#cleanup-before-production-code).
