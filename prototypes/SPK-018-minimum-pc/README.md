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

## Implementation

`check/` is the check page. `run-check.mjs` opens it in Edge or Firefox to test the page itself. The hosted copy is a private page of the owner, which saves each report with
the page. The game test does not exist yet.

## Test procedure

The check page needs `stems.mjs` and three short sound files from [SPK-019](../SPK-019-audio-variants/README.md); the script copies the first, and the
files are `tone.ogg` (Vorbis), `tone-opus.ogg`, and `tone.mp3` from its `audio/` folder.

```bash
node prototypes/SPK-018-minimum-pc/run-check.mjs edge
```

**On the minimum tested PC:** open the hosted page in Chrome, press **Start**, wait for the verdict, and do the same in Firefox. It takes about ten seconds each.

## Results

2026-12-26, served locally with our security headers, headless Edge 159 and Firefox 162.0.2: every required part works in both. Before the sound files existed, the page
correctly answered that the test could not run. Workers and worklets made from memory do not start there, because our policy forbids them. The hosted copy has not been opened
yet.
