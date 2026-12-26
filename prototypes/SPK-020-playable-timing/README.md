# SPK-020: Playable timing

- **Status:** Running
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
