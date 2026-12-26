# SPK-021: Guitar readers

- **Status:** Running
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

2026-12-26, one run by the owner, under our security headers. Edge and Firefox on Windows are still to be tested.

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

### The check itself, with a simulated guitar

On 2026-12-26, in headless Edge 159 and Firefox 162.0.2:

- All 15 movements of the simulated guitar passed through each reader. In Firefox the first one needed its second try, because the simulated fret was still held at the
  start.
- With every press reported twice, 28 tries failed. The only movement that passed was the whammy bar, which has no presses to count.
- **Edge offers WebHID and WebUSB in a worker** on a page with our security headers. Whether a worker can also use the guitar in Edge is not shown. Firefox has neither.
- The delays of the simulated guitar say nothing about the real one, because its timer runs on the busy page itself.
