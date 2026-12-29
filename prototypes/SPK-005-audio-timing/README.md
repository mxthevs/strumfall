# SPK-005: Audio clock and scheduling accuracy

- **Status:** Complete
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-005-audio-timing). The commands below work only there
- **Questions:** RQ-014, RQ-015; partly RQ-013, RQ-017, and RQ-034
- **Informs:** [RES-005](../../docs/research/findings/RES-005-audio-and-input-timing.md)

## Hypothesis

Written before the first run. In Edge and Firefox on the owner's PC:

1. Song position derived from the audio clock can be made smooth: after fitting a line, its error stays
   under 2 ms at the 99th percentile. `currentTime` read directly will be coarser than that.
2. The audio clock and `performance.now()` drift apart by less than 100 parts per million.
3. Scheduled sounds start on the exact sample requested, even while the main thread is blocked.

Each part is refuted separately if its limit is exceeded.

## Environment

2026-12-25: Windows 11, Ryzen 5 5600X, RTX 5060, 1920x1080 at about 180 Hz. Edge 159 and
Firefox 162.0.2, visible windows, default audio output at 48 kHz. Node.js 26.15.1 on WSL2.

## Implementation

- `timing.html` reads the clocks on every frame, schedules a click every half second, and records inside
  the audio graph the sample at which each click arrives. The output is muted.
- During the middle third of a run, each frame blocks the main thread for 120 ms.
- The smoothed clock follows `performance.now()` and moves 1% of the way towards `currentTime` each frame.
- `run.mjs` starts the browser and can also time the decoding of local songs.

## Test procedure

```bash
node prototypes/SPK-005-audio-timing/run.mjs edge --decode local-content
```

Use `firefox` for the other browser. Add `--isolated` to send the headers that raise timer precision.

## Results

Runs of 24 seconds after a 1.5 second warm-up. Errors are the 99th percentile, in milliseconds.

| Measurement | Edge | Firefox |
| --- | --- | --- |
| Raw `currentTime` error | 5.6 to 5.8 | 6.0 to 6.1 |
| `getOutputTimestamp()` error | 0.09 | 6.0 to 6.1 |
| Smoothed clock error (maximum) | 0.34 (0.42) | 1.32 (1.47) |
| Clock drift, parts per million | 12 | 3 to 12 |
| Clicks on the exact sample, main thread blocked for a third of the run | 46 of 46 | 46 of 46 |
| Reported output latency | 48 | 40 |
| Resume after pausing | 19 | 20 to 21 |
| Timer step, normal / isolated | 0.1 / 0.005 | 1 / 0.02 |

Edge's drift comes from `getOutputTimestamp()`; Firefox's comes from `currentTime`. The smoothed clock was
measured in one full run per browser and one 7 second isolated run, which stayed within the same limits.

Decoding one real stereo song of each kind, one run:

| Kind | Length | File | Decoded | Edge | Firefox |
| --- | --- | --- | --- | --- | --- |
| Ogg Vorbis | 153 s | 4.8 MB | 59 MB | 440 ms | 903 ms |
| Ogg Opus | 161 s | 10 MB | 62 MB | 546 ms | 872 ms |
| MP3 | 250 s | 7.8 MB | 96 MB | 361 ms | 796 ms |

Failures along the way:

- The first Firefox run recorded no clicks. The recorder waited for silence, and Firefox passes no data
  at all while nothing plays. After the fix, all clicks were recorded.
- Firefox's `getOutputTimestamp()` went backwards up to 120 times in 7 seconds.

## Limitations

- **What the player hears and sees was not measured.** Reported latency is the browser's own estimate.
  Checking it needs a microphone or camera, or a person.
- Runs lasted seconds. Drift over a whole song or a long session is only extrapolated.
- One PC and one audio device. Bluetooth headphones, for example, will differ.
- The page was almost empty, so a busy game may disturb the smoothing more.

## Conclusion

**All three parts confirmed** on this PC, for the clocks inside the browser.

## Follow-up work

- Repeat for several minutes and under rendering load.
- Test calibration with the owner once something is playable.
- Keep the code to repeat these runs.
