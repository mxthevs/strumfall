# SPK-022: Adaptive drawing resolution

- **Status:** Running
- **Questions:** RQ-018
- **Informs:** [ADR-0017](../../docs/decisions/0017-rendering.md)

## Hypothesis

Approved by the owner on 2026-12-26, before any code:

1. Changing the resolution during play causes no gap longer than two frames of a 60 Hz display (33 ms).
2. The resolution chosen by a measurement of at most two seconds holds 60 FPS for a three minute song in five of five runs, on the MacBook at 2560×1440 and on
   the minimum tested PC.
3. Preparing all shaders early removes gaps above 50 ms in Safari.

Also: the frame time that each part of the look costs, as input for the graphics quality levels.

### How each part is judged

Written before the first run.

| Part | Confirmed if | Refuted if |
| --- | --- | --- |
| 1 | In 20 changes between steps, up and down, the longest gap between frames in the half second after each is at most 34 ms (two frames, and 1 ms for the precision of the timer) | Any gap is longer in two runs |
| 2 | The choice takes at most 2.0 s. With that resolution fixed, all five songs have an average of at least 59.5 FPS and fewer than 1% of gaps above 25 ms | Any song misses either |
| 3 | In Safari, five prepared songs of three minutes have no gap above 50 ms, and songs without preparation have at least one | A prepared song has such a gap. **Inconclusive** if songs without preparation have none either |

- **Preparing** means drawing every effect once at the chosen resolution before the song starts. Each song gets a new canvas, so that nothing is left from the one before. The browser or
  the graphics driver may still keep compiled shaders, which would hide the effect.
- **Steps:** heights of 540, 720, 900, 1080, 1260, and 1440 pixels at 16:9, up to the size of the display. **Reserve:** a frame may take 75% of its time. Both are values for this spike.
  The real ones stay TBD until the minimum tested PC is measured.
- **The choice** measures at full speed, which may keep the graphics chip at a higher clock than normal play does. Part 2 shows whether that matters.
- **Whether a change is visible:** the owner presses a key when they notice one, without knowing when it happens.

**Known before the first run:** the highway of SPK-017 already draws every effect once when it is created, at a tiny size, and Safari still had gaps of 76 to 138 ms in
some runs. Here, songs without preparation leave that out, and prepared songs repeat it at the chosen resolution.

No threshold for the product is set here. On the minimum tested PC, this waits for a hosted page.

## Implementation

| File | Contents |
| --- | --- |
| `prepare.mjs` | Puts Three.js 0.188.0 and the highway of SPK-017 into `built/`, which Git ignores, with small changes that this test needs |
| `adapt.mjs`, `adapt.test.mjs` | The steps and the choice, without a browser, and their tests |
| `page.mjs`, `index.html`, `stage.css` | The test: the choice, visible changes, 20 changes, the cost of each part, and eight songs |
| `run.mjs` | Runs a short version in Edge or Firefox on Windows |

**The choice:** the smallest and a middle size are measured at full speed for 0.3 seconds each. The time grows evenly with the number of pixels, so these two predict all sizes. The largest one within
the reserve is measured again, and if it is too slow, the next smaller one is taken.

## Test procedure

```bash
node prototypes/SPK-022-adaptive-resolution/prepare.mjs
```

```bash
node prototypes/SPK-022-adaptive-resolution/run.mjs edge --headless
```

**With the owner:** run `node prototypes/shared/serve.mjs`, open `http://localhost:4280/SPK-022-adaptive-resolution/`, and press **Start**. It takes about 20 minutes in each browser, and only the first
minute needs a person.

## Results

2026-12-26, typical PC (Ryzen 5 5600X, RTX 5060, 180 Hz), short version, **headless**, as if the display were 2560 pixels wide. The MacBook and the minimum tested PC have not been measured, so parts 2 and 3 are open.

| | Edge 159 | Firefox 162 |
| --- | --- | --- |
| Chosen height, and time for the choice | 1440, 1.0 s | 1440, 1.0 s |
| **Part 1:** longest gap in 20 changes, over two runs | 5.8 ms | 16.7 ms |
| Song of 5 s, prepared: longest gap | 5.7 ms | 11.1 ms |
| Song of 5 s, not prepared: longest gap | **117 to 128 ms** | **1,016 to 1,033 ms** |

- **Without preparation, the first frames wait for the shaders,** for a tenth of a second in Edge and a full second in Firefox. With it, no gap was above 17 ms.
- In Firefox, prepared songs ran at 144 to 147 frames per second, not at 180. This was a hidden window. SPK-017 measured 180 in a visible one.

**What each part costs** at 2560×1440, in milliseconds per frame at full speed, as the median of three rounds in changing order:

| Left out | Edge | Saves | Firefox | Saves |
| --- | --- | --- | --- | --- |
| Nothing | 1.33 | | 1.42 | |
| Multisampling | 1.06 | 0.27 | 1.15 | 0.27 |
| Bloom | 1.09 | 0.24 | 1.17 | 0.25 |
| FXAA | 1.17 | 0.16 | 1.27 | 0.15 |
| Stage lights | 1.20 | 0.13 | 1.27 | 0.15 |
| The neck | 1.20 | 0.13 | 1.29 | 0.13 |
| Only the neck's pattern | 1.24 | 0.09 | 1.32 | 0.10 |
| Sparks | 1.32 | 0.01 | 1.42 | 0.00 |
| Bloom, FXAA, and multisampling | 0.66 | **0.67** | 0.90 | **0.52** |

So on this card, edge smoothing and glow are half of the time in Edge and over a third in Firefox, and sparks cost nothing measurable. Other graphics chips may differ.

What went wrong first: "nothing left out" always ran first, after a pause, and was up to 0.2 ms too slow, which exaggerated every saving. The order now changes in each round.
