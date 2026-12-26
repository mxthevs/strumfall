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

No threshold for the product is set here. On the minimum tested PC, this waits for a hosted page.
