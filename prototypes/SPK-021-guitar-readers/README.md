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
