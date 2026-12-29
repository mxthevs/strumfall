# SPK-022: Adaptive drawing resolution

- **Status:** Complete
- **Last result:** 2026-12-28
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-022-adaptive-resolution). The commands below work only there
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

No threshold for the product is set here.

## Environment

The computers are described in the [reference environment](../../docs/testing/performance-budgets.md#reference-environment).

| Computer | Browser | Runs |
| --- | --- | --- |
| Minimum tested PC, 1920×1080 at 60 Hz, plugged in, balanced power mode | Chrome 159, Firefox 161 | The whole test, from a hosted page, in full screen |
| MacBook Air M1, 60 Hz, plugged in | Chrome 159, Safari 26.2 | The whole test and the follow-up, in full screen |
| Typical PC, 180 Hz | Edge 159, Firefox 162 | Short versions in hidden windows |

The drawing uses Three.js 0.188.0. The hosted page is not isolated: its timer steps are 0.1 ms in Chrome and 1 ms in Firefox.

## Implementation

| File | Contents |
| --- | --- |
| `prepare.mjs` | Puts Three.js 0.188.0 and the highway of SPK-017 into `built/`, which Git ignores, with small changes that this test needs |
| `adapt.mjs`, `adapt.test.mjs` | The steps and the choice, without a browser, and their tests |
| `page.mjs`, `index.html`, `stage.css` | The test: the choice, visible changes, 20 changes, the cost of each part, and eight songs |
| `run.mjs` | Runs a short version in Edge or Firefox on Windows |
| `seamless.mjs`, `run-seamless.mjs` | The follow-up, and its headless run |

**The choice:** the smallest and a middle size are measured at full speed for 0.3 seconds each. The time grows evenly with the number of pixels, so these two predict all sizes. The largest one within
the reserve is measured again, and if it is too slow, the next smaller one is taken.

## Follow-up: changing without a blink

Added on 2026-12-26, after the owner saw the picture blink for about a frame at each change. It changes no hypothesis or limit. `index.html?seamless` compares three ways:

| Way | What happens in the frame of the change |
| --- | --- |
| After | Draw, then resize. The test above did this. Resizing empties a canvas, so **an empty frame is expected** |
| Before | Resize, then draw at the new size. No empty frame is expected, but the new buffers still take time |
| Kept | The canvas keeps its size, and each step has its own buffers, made before the song. The last pass enlarges the picture. Neither is expected |

Each way runs twice, in a random order that is not shown, with eight changes each. After each round, the person says whether the picture blinked. `run-seamless.mjs` also reads
the picture back after every change to count empty frames. That slows drawing down, so the owner's run leaves it out.

## Test procedure

```bash
node prototypes/SPK-022-adaptive-resolution/prepare.mjs
```

```bash
node prototypes/SPK-022-adaptive-resolution/run.mjs edge --headless
```

**With the owner:** run `node prototypes/shared/serve.mjs`, open `http://localhost:4280/SPK-022-adaptive-resolution/`, and press **Start**. It takes about 20 minutes in each browser, and only the first
minute needs a person.

**On the minimum tested PC,** it runs from a hosted page. How to make and try the copy, and the order of the steps, are in
[SPK-018](../SPK-018-minimum-pc/README.md#test-procedure).

## Results

### The minimum tested PC

2026-12-28, one run by the owner per browser. The display allows steps up to 1080.

| | Chrome 159 | Firefox 161 |
| --- | --- | --- |
| Chosen height at the start, and time for the choice (limit 2.0 s) | 1080, 1.05 s | 1080, 1.07 s |
| **Part 1:** longest gap in 20 changes (limit 34 ms) | 16.8 ms | 17.2 ms |
| **Part 2:** prepared songs of three minutes that pass | 5 of 5, all at 1080 | 5 of 5, all at 1080 |
| Their frames per second, late frames, longest gap | 60, 0, 16.8 ms | 60, 0, 17.2 ms |
| Measured before, of 12.5 ms allowed | 4.7 to 4.9 ms | 5.9 to 6.1 ms |
| First-frame gap without preparation | 149 to 161 ms in 3 of 3 | 190 to 196 ms in 3 of 3 |

- **No slowdown over time.** The measurement before each song stayed the same during the 20 minutes, unlike on the MacBook.
- **The owner noticed all four changes** and saw the picture blink in Chrome. That is the known fault of this test, which still resizes after drawing. The [follow-up](#the-follow-up-changing-without-a-blink) explains it.
- During the second song in Firefox, the owner lowered the brightness of the screen. No frame of it was late.

**What each part costs** at 1920×1080, in milliseconds per frame at full speed, as the median of nine rounds:

| Left out | Chrome | Saves | Firefox | Saves |
| --- | --- | --- | --- | --- |
| Nothing | 5.51 | | 7.11 | |
| Bloom | 4.17 | **1.34** | 5.67 | **1.44** |
| Multisampling | 4.32 | 1.19 | 6.00 | 1.11 |
| FXAA | 4.85 | 0.66 | 6.30 | 0.81 |
| Stage lights | 4.85 | 0.66 | 6.10 | 1.01 |
| The neck | 4.95 | 0.56 | 6.30 | 0.81 |
| Only the neck's pattern | 5.06 | 0.45 | 6.56 | 0.55 |
| Sparks | 5.43 | 0.08 | 6.88 | 0.23 |
| Bloom, FXAA, and multisampling | 2.45 | **3.06** | 3.69 | **3.42** |

No single effect dominates here, unlike multisampling on the MacBook. The three together are about half of a frame.

### The MacBook

2026-12-26, one run by the owner per browser: MacBook Air M1, 60 Hz, plugged in, full screen. The display allows a drawing up to 2,880 pixels wide, so all steps up to 1440 were available. Chrome ran first,
then Safari.

| | Chrome 159 | Safari 26.2 |
| --- | --- | --- |
| Chosen height at the start, and time for the choice | 1080, 1.0 s | 1080, 1.1 s |
| **Part 1:** longest gap in 20 changes (limit 34 ms) | **84.3 ms** | **56 ms** |
| **Part 2:** prepared songs that pass | **4 of 5** | **3 of 5** |
| **Part 3:** first-frame gap without preparation | 133 ms in 3 of 3 | 223 to 235 ms in 3 of 3 |
| Prepared songs with a gap above 50 ms | 0 of 5 | **2 of 5** |

**The five prepared songs,** three minutes each, in the order they ran, with three unprepared one-minute songs between them:

| Browser | Height chosen | Measured before, of 12.5 ms allowed | Frames per second | Late frames |
| --- | --- | --- | --- | --- |
| Chrome | 1080, 1080, 1080 | 10.7 ms each | 60 each | 0% |
| | 1080 | 12.0 ms | **56.3** | **6.5%** |
| | 900 | 10.3 ms | 60 | 0% |
| Safari | 900 | 9.6 ms | 60 | 0% |
| | 1080 | 11.2 ms | **48.0** | **5.8%** |
| | 900 | 12.0 ms | 59.7 | 0.03% |
| | 1080 | 11.7 ms | **45.6** | **8.3%** |
| | 720 | 8.1 ms | 60 | 0.01% |

- **A short measurement cannot promise a whole song on this computer.** The same size took 10.4 ms to draw at the start and 14.8 to 17.6 ms later. The MacBook Air has no fan, so heat is the
  likely cause: the owner found it pretty hot by the end (no temperature was read). A song starts within the limit and then slows down. The game needs to lower the resolution during a song as well.
- **Preparing removes the gap at the start of a song** in both browsers. The gaps above 50 ms in Safari are something else: about 40 frames in a row of 55 to 63 ms, between seconds 2.6 and 5.1, only in the
  two songs that were too slow anyway. Their cause is open.
- **A change takes longest in Chrome when it goes from 1080 to 900,** 67 to 84 ms in all five cases, of which 75 ms are the resize call itself. The other steps down took at most 18 ms, and going up
  took 34 ms. In Safari the gap grew with the new size: 18, 28, 42, and 56 ms for 540, 720, 900, and 1080. **Hypothesis:** creating the new buffers costs that time.
- **The owner noticed all four changes** within 0.9 to 1.2 seconds in both browsers, and saw the picture blink for about a frame. They call that a fair compromise if it cannot be avoided. It can:
  the blink was a fault of this test, see the follow-up below.

**What each part costs** at 1920×1080, in milliseconds per frame at full speed, as the median of nine rounds:

| Left out | Chrome | Saves | Safari | Saves |
| --- | --- | --- | --- | --- |
| Nothing | 11.15 | | 11.02 | |
| Multisampling | 4.93 | **6.22** | 5.02 | **6.00** |
| Bloom | 9.36 | 1.79 | 9.44 | 1.58 |
| FXAA | 10.24 | 0.91 | 10.20 | 0.82 |
| The neck | 10.70 | 0.45 | 10.58 | 0.44 |
| Only the neck's pattern | 10.82 | 0.33 | 10.70 | 0.32 |
| Stage lights | 11.08 | 0.07 | 10.78 | 0.24 |
| Sparks | 11.12 | 0.03 | 10.84 | 0.18 |
| Bloom, FXAA, and multisampling | 2.44 | **8.71** | 2.54 | **8.48** |

**Multisampling alone is more than half of the frame on this computer,** while it is a fifth on the typical PC. So the first quality level to offer is one without it. How that looks has not
been judged.

### The follow-up: changing without a blink

**The MacBook,** 2026-12-26, one run by the owner per browser, blind, steps up to 1080. Longest gap between frames after a change, over two rounds of eight changes:

| Way | Chrome 159: gap, seen | Safari 26.2: gap, seen |
| --- | --- | --- |
| After (as in the main test) | 17.6 ms, **blinked** in 2 of 2 rounds | 47 ms, **blinked** in 2 of 2 |
| Before | 17.7 ms, only sharper or softer | 49 ms, only sharper or softer |
| Kept | 17.7 ms, only sharper or softer | **21 ms**, only sharper or softer |

- **The owner saw no blink with either other way,** and found the blink far more noticeable in Safari than in Chrome.
- **Kept buffers more than halve Safari's gap.** Going up to 1080 took 46 to 49 ms without them and 20 to 21 ms with them, and going down to 900 took 30 to 34 ms and 17 to 18 ms. So creating buffers does cost that time.
  The owner did not notice the difference, so resizing before drawing may be enough.
- **Kept buffers make each frame slightly slower:** 3.0 to 3.1 ms at 540 instead of 2.8 to 2.9 ms, because the last pass still fills the large canvas.
- **Chrome's gaps of 67 to 84 ms did not come back,** not even the old way. This run was much shorter. Their cause is open.

**The typical PC,** 2026-12-26, **headless**, steps up to 1440, with empty frames counted:

| Way | Empty frames, Edge | Empty frames, Firefox | Longest gap in two rounds, Edge | Firefox |
| --- | --- | --- | --- | --- |
| After (as in the main test) | **16 of 16** | **16 of 16** | 5.9 ms | 27.8 ms |
| Before | 0 of 16 | 0 of 16 | 20.6 ms | 20.6 ms |
| Kept | 0 of 16 | 0 of 16 | 5.9 ms | 26.1 ms |

- **The blink is explained:** the main test resized after drawing. Resizing first and drawing in the same frame avoids it at no cost.
- Kept buffers cost graphics memory: by calculation about 400 MB for four steps up to 1080, so a game would keep only the
  current and the next lower step.
- A picture of each way at 960×540 looks the same, except that sparks are larger with kept buffers, because their size follows the canvas. A game would have to correct that.
- Both browsers ran at the same time here, so these gaps are not a measurement of either.

### The typical PC

2026-12-26, typical PC (Ryzen 5 5600X, RTX 5060, 180 Hz), short version, **headless**, as if the display were 2560 pixels wide. This checked the test itself.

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

## Limitations

- One run per browser and computer, so a rare long gap can be missing.
- The highway alone, without sound or input. [SPK-018](../SPK-018-minimum-pc/README.md) measures them together.
- On the minimum tested PC, nothing above 1080 was possible, and the way without a blink was not tried.
- The resolution changed on a schedule. Whether the game notices missed frames in time was not tested.
- No temperature was read on any computer.

## Conclusion

| Part | Minimum tested PC | MacBook |
| --- | --- | --- |
| 1. Changes without a long gap | **Confirmed** | **Refuted** |
| 2. A short measurement finds a resolution for whole songs | **Confirmed** | **Refuted** |
| 3. Preparing removes long gaps in Safari | Not applicable | **Refuted as written** |

**Together, the hypothesis is refuted,** because it has to hold on both computers. On the MacBook:

1. Both runs, one per browser, have gaps above 34 ms.
2. It fails in both browsers. The choice takes one second, but does not hold for whole songs once the computer has been busy for some minutes.
3. Two prepared songs in Safari had gaps above 50 ms. What it was meant to show holds: preparing removes the long gap of the first frame, 223 to 235 ms.

For ADR-0017: the measurement at the start needs a larger reserve or the step down during a song, which the ADR already plans. The step itself must happen before drawing in the same
frame. Then the owner saw no blink. Buffers made in advance also shorten Safari's gap, if that turns out to matter. The minimum tested PC has room to spare, so the MacBook decides the reserve and the steps.

## Follow-up work

- **[ADR-0017](../../docs/decisions/0017-rendering.md)** is not reopened: whole songs on the minimum tested PC give the first row of its table.
- **[SPEC-001](../../docs/specifications/features/SPEC-001-feasibility-application.md)** takes over the step down during a song and the change without a blink (F-33, F-34, and AC-25).
- **Open:** rows of slow frames in Safari (RQ-031), the longest gaps in Chrome on the MacBook, and the look without multisampling.
- **The code** is disposable and leaves `main` with the [cleanup](../../docs/development/roadmap.md#cleanup-before-production-code).
