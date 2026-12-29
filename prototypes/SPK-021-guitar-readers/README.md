# SPK-021: Guitar readers

- **Status:** Complete
- **Last result:** 2026-12-26
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-021-guitar-readers). The commands below work only there
- **Questions:** RQ-016, RQ-039
- **Informs:** [ADR-0012](../../docs/decisions/0012-input.md)

## Hypothesis

Approved by the owner on 2026-12-26, before any code:

1. The Gamepad API, WebHID, and WebUSB give the same actions for every fret, chord, strum, and whammy movement, and never count a press twice.
2. With the page kept busy for 10 ms in every frame, 99% of press times differ by less than 4 ms from those read in a worker. If not, WebHID and WebUSB
   move to a worker.
3. Calibration results differ by less than 10 ms between the readers.
4. All of it works under our security headers, and the browser remembers the guitar after a restart.

**Not covered:** the guitar on Linux.

### How each part is judged

Written before the first run.

**No browser offers all three readers for the owner's guitar:** Firefox has the Gamepad API, Edge on Windows has WebHID, and Chrome on macOS has WebUSB. So the readers are
compared through the same prompted movements, not through the same press.

| Part | Confirmed if | Refuted if |
| --- | --- | --- |
| 1 | In each reader, every prompted fret, chord, and strum gives exactly the prompted actions, and the whammy bar passes from below 5% to above 95% and back | Any prompted movement gives other actions, or a press counts twice, and a second try gives the same |
| 2 | See below | See below |
| 3 | Judged in SPK-020, with its calibration | The difference exceeds 10 ms and does not come from the browser or computer. If the causes cannot be separated, it is **inconclusive** |
| 4 | Parts 1 and 2 ran under the headers of [ADR-0015](../../docs/decisions/0015-serving-and-privacy.md), and the guitar can be read after a full browser restart without choosing it again | Either fails |

**Part 2** is measured in two ways:

- **The same press twice,** if the page and a worker can read the guitar at once: 99% of the time differences must be below 4 ms.
- **Waiting time,** in any case. The guitar sends updates all the time, so the gaps between them show how long a press at a random moment waits until it is read.
  Its 99th percentile on the busy page must be less than 4 ms above that in a worker. The Gamepad API does not exist in workers, so it is
  compared with its own waiting time on an idle page.

## Environment

2026-12-26, with the owner's guitar and under our security headers. The computers are described in the [reference environment](../../docs/testing/performance-budgets.md#reference-environment).

| Computer | Browser | Reader |
| --- | --- | --- |
| The owner's Windows PC, with a display of about 180 frames per second | Edge 159 | WebHID |
| The same | Firefox 162 | Gamepad API |
| The owner's MacBook | Chrome 159 | WebUSB |

The simulated guitar ran in headless Edge 159 and Firefox 162.0.2 on the Windows PC. **Not recorded:** the versions of Windows, macOS, and Node.js, and the refresh rate of the MacBook's display.

## Implementation

| File | Contents |
| --- | --- |
| `readers.mjs` | The three readers, and the comparison that turns readings into actions |
| `reader.worker.mjs` | WebHID and WebUSB in a worker |
| `analysis.mjs` | The prompted movements, waiting time, and pairing of presses |
| `page.mjs`, `index.html` | The guided check |
| `simulate.mjs`, `simulate.html`, `run.mjs` | A made-up guitar that tests the check itself |

Start, select, star power, and tilt are left out, because the hypothesis names frets, chords, strums, and the whammy bar.

## Test procedure

**The page itself,** with the simulated guitar. `double` reports every press twice and must fail:

```bash
node prototypes/SPK-021-guitar-readers/run.mjs edge hid usb double
```

**With the guitar:** run `node shared/serve.mjs` in `prototypes`, open `http://localhost:4280/SPK-021-guitar-readers/`, and follow the page. Then close the browser completely
and open the same address with `?again`. On Windows use Edge and Firefox, on the MacBook Chrome.

## Results

### The real guitar in Chrome 159 on the MacBook, through WebUSB

2026-12-26, one run by the owner, under our security headers.

**Part 1 passed:** 14 of 15 movements gave exactly the prompted actions on the first try, and the chord green + red on the second. Its first try recorded green down twice,
green up once, red down once, and no release of red. That fits a green fret that was let go and pressed again, with the chord still held when the check stopped waiting, but the
report cannot prove it. Ten quick strums and ten quick taps each counted exactly ten times. The whammy bar went from 0 to 1 and back in 110 steps.

**Part 2 is refuted for reading on the page.** This is how long a press at a random moment waits until it is read, over 15 seconds each:

| Reader | Readings per second | Median | 99th percentile | Longest gap |
| --- | --- | --- | --- | --- |
| Page, idle | 518 | 0.97 ms | 1.99 ms | 8.99 ms |
| Page, busy for 10 ms in every frame | 270 | 2.67 ms | **11.17 ms** | 11.96 ms |
| Worker, page busy for 10 ms in every frame | 519 | 0.96 ms | 1.98 ms | 3.83 ms |

The busy page is 9.19 ms above the worker, and the limit is 4 ms. It also gets only about half of the readings. So the consequence in the hypothesis applies: the
WebUSB reader moves to a worker, where the busy page made no difference. The same press could not be compared directly, because the worker cannot claim the guitar while the page
uses it (`NetworkError: Unable to claim interface`).

**Part 4 passed:** after the restart, Chrome remembered the guitar and read it without choosing it again.

### The real guitar on Windows, in Edge 159 through WebHID and Firefox 162 through the Gamepad API

2026-12-26, one run by the owner in each browser, under our security headers.

**Part 1 passed in both:** 12 of 15 movements on the first try in Edge and 14 in Firefox, and the others on the second. One of the first tries was a strum up instead of
down. In the other three, one fret of a chord was pressed twice. The whammy bar went from 0 to 1 and back.

**A fret counted twice in a chord in every browser,** once or twice per run, and never in ten quick taps. The readers compare states, so the guitar really reported a release and
a new press. The follow-up in [SPK-020](../SPK-020-playable-timing/README.md) found no
sign of a weak contact in 242 presses, so a finger is more likely.

**Part 2 is refuted for reading on the page:**

| Reader | Readings per second | Median wait | 99th percentile | Longest gap |
| --- | --- | --- | --- | --- |
| Edge, page idle | 520 | 0.96 ms | 1.99 ms | 2.57 ms |
| Edge, page busy for 10 ms in every frame | 520 | 4.98 ms | **9.94 ms** | 12.05 ms |
| Edge, worker, page busy | 519 | 0.96 ms | 1.98 ms | 2.53 ms |
| Firefox, page idle | 235 | 2.12 ms | 4.40 ms | 5.00 ms |
| Firefox, page busy | 101 | 4.97 ms | **9.91 ms** | 10.10 ms |

- **WebHID moves to a worker,** as the hypothesis says. In Edge the page and the worker could read the guitar at once: the same 269 presses had times that differed by 14.8 ms in
  the median and 19.9 ms at the 99th percentile.
- **WebHID has no time of its own.** Its event gets its time when the page handles it ([Chromium, `hid_device.cc`](https://chromium.googlesource.com/chromium/src/+/9c61ad8c7e409719294a1ee754c40c9c8db186b1/third_party/blink/renderer/modules/hid/hid_device.cc)), so
  a late page also gives late times.
- **The Gamepad API cannot move to a worker.** On the busy page it is 5.5 ms worse than on the idle one, above the limit of 4 ms. It depends on short frames. This display draws
  about 180 frames per second, so 10 ms of work in every frame kept the page busy almost without a break.

**Part 4 is refuted for Edge.** After the restart Edge did not remember the guitar, and it had to be chosen again. Then it worked. Chromium remembers a WebHID device only if it
reports a serial number and a name ([`hid_chooser_context.cc`](https://chromium.googlesource.com/chromium/src/+/9c61ad8c7e409719294a1ee754c40c9c8db186b1/chrome/browser/hid/hid_chooser_context.cc)). **Hypothesis:** the guitar has no serial number as Windows presents
it. Firefox needs no permission, and Chrome on macOS remembered it through WebUSB.

### Part 3: calibration

From [SPK-020](../SPK-020-playable-timing/README.md): S was -40 ms with WebHID in Edge and -56 ms with the Gamepad API in Firefox, and P was -65 and -79 ms. The differences of 17 and
14 ms exceed 10 ms. But S also varied by 29 and 37 ms within each browser, so the reader cannot be separated from the player and the browser: **inconclusive.**

### The check itself, with a simulated guitar

On 2026-12-26, in headless Edge 159 and Firefox 162.0.2:

- All 15 movements of the simulated guitar passed through each reader. In Firefox the first one needed its second try, because the simulated fret was still held at the
  start.
- With every press reported twice, 28 tries failed. The only movement that passed was the whammy bar, which has no presses to count.
- **Edge offers WebHID and WebUSB in a worker** on a page with our security headers. Whether a worker can also use the guitar in Edge is not shown. Firefox has neither.
- The delays of the simulated guitar say nothing about the real one, because its timer runs on the busy page itself.

## Limitations

- One guitar, one player, and one run per browser.
- Only the time of reading was measured, not the delay inside the guitar.

## Conclusion

1. **Confirmed.** All three readers give the prompted actions. The double presses within chords probably came from a finger, see above.
2. **Refuted,** so WebHID and WebUSB are read in a worker. That works in Edge and Chrome under our security headers.
3. **Inconclusive.**
4. **Partly refuted.** Everything works under our security headers, but Edge does not remember the guitar after a restart.

## Follow-up work

- **[ADR-0012](../../docs/decisions/0012-input.md)** was accepted after this spike, with two changes that follow from it: WebHID and WebUSB are read in a worker, and WebHID gets its time there.
- **[SPEC-001](../../docs/specifications/features/SPEC-001-feasibility-application.md)** took over the three readers (F-18 and F-19). Its runs with the real guitar on 2026-12-27 are recorded there and not here.
- **Open:** the guitar on Linux (RQ-039) and other guitar models, for which there is no hardware. Whether the reader changes the calibration (part 3) stays inconclusive.
- **The code** is disposable. [SPEC-001](../../docs/specifications/features/SPEC-001-feasibility-application.md#where-the-code-lives) lists the files that were rewritten for the feasibility application. The rest leaves `main` with the [cleanup](../../docs/development/roadmap.md#cleanup-before-production-code).
