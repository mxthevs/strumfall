# SPK-014: Hiding the game and changing the audio output

- **Status:** Complete
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-014-interruptions). The commands below work only there
- **Questions:** RQ-017
- **Informs:** [RES-005](../../docs/research/findings/RES-005-audio-and-input-timing.md)

## Hypothesis

Written before the first run. In Edge and Firefox on the owner's PC, with an inaudible signal playing:

1. When the window is minimized, drawing stops but the audio clock keeps running, so a game that does nothing would play on
   unseen.
2. Suspending the audio when the page is hidden and resuming when it returns continues from the same position, within 10 ms.
3. Moving a running audio context to another output keeps its clock within 20 ms of real time.

## Environment

2026-12-25: Windows 11, Ryzen 5 5600X, RTX 5060, about 180 Hz. Edge 159 and Firefox 162.0.2, visible windows.
Node.js 26.15.1 on WSL2.

## Implementation

The page plays a tone too quiet to hear and logs the audio clock, page timers, worker timers, and drawn frames. `run.mjs`
minimizes the window for about 6.5 seconds and restores it, first without a reaction and then with the audio paused while the
page is hidden. A second test moves the audio to "no output" and back with `setSinkId`.

## Test procedure

```bash
node prototypes/SPK-014-interruptions/run.mjs edge
```

Use `firefox` for the other browser. The window takes the focus.

## Results

One run per browser.

| | Edge | Firefox |
| --- | --- | --- |
| Audio clock while minimized, no reaction | Kept running, 0.2 ms from real time | Kept running, 6 ms from real time |
| Longest gap between frames while minimized | 6.5 s, no frames at all | 2.5 s |
| Longest gap between page timers | 1.0 s | 52 ms, or 1.0 s with the audio paused |
| Longest gap between worker timers | 64 ms | 52 ms |
| Audio paused after hiding | 0.3 ms | 5 ms |
| Position kept while paused | Yes | Yes |
| Running again after returning | 40 ms | 34 ms |
| Moving the audio to another output | Took 9 to 17 ms; the clock lost at most 9 ms | Not available on audio contexts |

## Limitations

- **No real device was unplugged,** and the default output in Windows was not changed. `setSinkId` only approximates that.
- What was heard was not recorded, so a click or a gap at the pause would go unnoticed.
- The PC restarted unexpectedly while an earlier run of this session was under way. Those results were lost and are not used.

## Conclusion

1. **Confirmed.** The song would play on unseen, and the player would miss every note.
2. **Confirmed for the clock.** The position did not move while paused.
3. **Confirmed in Edge** for a change made by the page. Not testable this way in Firefox.

## Follow-up work

- Ask the owner to unplug headphones during a song once something is playable.
