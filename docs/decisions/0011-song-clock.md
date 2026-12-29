# ADR-0011: Let the audio clock decide song time, smoothed and calibrated by the player

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner after SPK-020, with three changes that followed from it: repeated calibration, the picture value, and noticing a changed device by the clock.
  Repeated calibration, and the limit for a changed device outside the Windows PC, were untested at that point
- **Supersedes / superseded by:** None

## Context

Notes must be drawn and judged at the moment the player **hears** the music. Three delays lie between the game and the player: sound output, the
display, and the input device. No browser reports all of them.

## Decision drivers

- NFR-203: audio and visuals agree, also in long sessions.
- NFR-204: low input delay.
- FR-011: judge hits against timing windows. YARG uses 70 ms each side by default, so an error of 20 or 30 ms matters.
- FR-019: calibration.

## Considered options

### A. Audio clock, smoothed, with two calibrated values

The audio clock is the truth, but its readings are off by up to 6 ms at the 99th percentile. A clock that follows `performance.now()` and corrects
itself towards it stayed within 1 ms for 99% of readings over 190 seconds ([RES-008](../research/findings/RES-008-whole-game-load.md)).

### B. `performance.now()` from the start of the song

Smooth and simple. It drifts by up to 12 parts per million, and misses every pause or jump of the audio.

### C. Trust the browser's reported output delay, without calibration

No work for the player. The report is an estimate, knows nothing about display and input, and Clone Hero's guide warns against relying on it
([RES-005](../research/findings/RES-005-audio-and-input-timing.md)).

### D. One calibrated value

Simpler to explain. It cannot correct sound and picture separately, which matters with a television or wireless headphones.

## Decision

Use option A:

- **Song time** comes from the audio position, minus the reported output delay. Small errors are corrected slowly and real jumps at once.
- **Input is judged by when it happened,** not by the frame that handles it.
- **Calibration has two tests:** play along with sound only, and with pictures only. Each is played several times in short songs. The result is
  the median, shown with how much the songs differ, and can be set by hand.
- **How the results are used.** Both contain the input delay:

| Test | Measures | Used for |
| --- | --- | --- |
| Sound only (S) | Remaining sound delay plus input delay | Subtracted from every press before judging |
| Pictures only (P) | Display delay plus input delay | Notes are drawn earlier by P minus S, where the input delay cancels out, but only if it is positive |

- **The picture value starts at zero and is never negative by itself.** A negative one would draw notes later, which no display delay explains. The player can still set any value by hand.
- **Hiding the page pauses the song.** It returns through the pause menu and a short countdown.
- **If the audio device changes or stops,** the game pauses and says so. Browsers may send no event, so a sudden jump of the audio clock counts as a sign too. Until 2026-12-29, a changed output delay
  counted as well. The owner approved leaving it out on that day, because browsers changed the reported delay without a changed device ([SPEC-003](../specifications/features/SPEC-003-audio-subsystem.md#decided-by-the-owner), D-2).

The exact constants, such as how quickly errors are corrected, how many calibration songs there are, and which jump pauses the game, are tuning and not part of this decision.

## Rationale

B and C fail on known effects. D is a real simplification, but saves the player one short test at the price of a setup that some computers can
never get right. RES-005 describes the second value as "display and input"; the table corrects how both are applied.

## Consequences

- **Positive:** one source of time for drawing and judging. The arithmetic can be tested without a browser.
- **Negative:** new players should calibrate once per setup, for example after changing headphones, and it takes longer than a single test. A jump with another cause could pause the game without need.
- **Revisit if:** players get inconsistent results, or one value turns out to be enough.

## Supporting evidence

RES-005, RES-008, [SPK-005](../../prototypes/SPK-005-audio-timing/README.md), and
[SPK-014](../../prototypes/SPK-014-interruptions/README.md).

[SPK-020](../../prototypes/SPK-020-playable-timing/README.md) tested it with the owner in four setups: Edge and Firefox on the Windows PC, Chrome and Safari on the MacBook.

- **For this decision:** with sound and pictures together, the owner was judged within 10 ms of zero on average in three setups, in Chrome on the second try. Safari missed the limit narrowly, with 11 and 12 ms.
- **Against a single calibration:** three calibrations in a row differed by 20 to 44 ms, where 10 was the limit. With pictures only it failed in Edge, and with sound only in Safari.
- **Against P minus S:** it was negative in all four setups, from -11 to -44 ms, so notes would be drawn later. A display cannot have a negative delay. This contradicts the assumption that people play equally early
  in both tests.
- **Unplugged headphones** cost the audio clock 49 to 70 ms, and no event reported it.
- **A limit on jumps works** on the Windows PC. With 12 ms, blocked frames, busy frames, and busy processors never looked like a changed device in Edge or Firefox, and every simulated loss above 18 ms was noticed. Earlier, blocked
  frames in Firefox had made the song clock follow 11 jumps in 8 seconds ([SPK-018](../../prototypes/SPK-018-minimum-pc/README.md)). That clock used a lower limit.
- **On the minimum tested PC,** that same clock missed its limit in one of four songs, probably through false jumps from 4 ms on. With 12 ms, recordings of uneven audio clocks give none as long as the sound buffer is short. With buffers
  of 20 ms or more, false jumps remain (SPK-018).

**Unverified:**

- Whether the limit for a changed device also holds on the MacBook and the minimum tested PC. On a slow computer, a false alarm would pause the game without need.
- That several short songs give a repeatable result.
- Other players, wireless headphones, televisions, and the minimum tested PC.
- Whether the negative value comes from the player or from a wrong reported delay.

## References

[ADR-0010](0010-audio-playback.md) for playback, [ADR-0012](0012-input.md) for the time of a press.
