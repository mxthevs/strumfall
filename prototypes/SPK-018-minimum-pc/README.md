# SPK-018: Whole game on the minimum tested PC

- **Status:** Running. The runs that decide it wait for the minimum tested PC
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
