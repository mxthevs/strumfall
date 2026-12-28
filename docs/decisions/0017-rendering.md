# ADR-0017: Draw the game with Three.js on WebGL 2, at a resolution that adapts to the computer

- **Status:** Proposed
- **Date proposed:** 2026-12-26
- **Decided:** pending. Reviewed by the owner on 2026-12-26, who agrees with the direction, keeps it Proposed until the minimum tested PC is measured, and
  asked for the settings below
- **Supersedes / superseded by:** None

## Context

The highway, HUD, stage, and effects must look like the [chosen design](../vision/visual-direction.md) and hold at least 60 frames per second. Measured so
far with that design ([SPK-017](../../prototypes/SPK-017-moving-interface/README.md)):

| Computer | 1280×720 | 1920×1080 | 2560×1440 |
| --- | --- | --- | --- |
| Typical PC, Edge, 180 Hz | 180 | 180 | 180 |
| MacBook Air M1, Chrome, 60 Hz | 60 | 60 | **47** |
| MacBook Air M1, Safari, 60 Hz | 60 | 58.7 to 60 | **41** |
| Minimum tested PC, Chrome and Firefox, 60 Hz | 60 | 60 | 60 |

The cost follows the number of pixels, not the number of notes. On the MacBook, a frame takes about 4.8 ms at 720p, 10 ms at 1080p, and 17 ms at 1440p, of
the 16.7 ms available. On the minimum tested PC, it takes about 3, 5, and 9 ms. These runs lasted up to a minute. For whole songs, see
[SPK-018](../../prototypes/SPK-018-minimum-pc/README.md) and [SPK-022](../../prototypes/SPK-022-adaptive-resolution/README.md).

## Decision drivers

- NFR-201, NFR-202: a stable 60 FPS, and steady frame times. On faster displays, follow the refresh rate.
- NFR-501 to NFR-508: shaders, bloom, particles, flames, two presets, and readable notes.
- NFR-507: the player can lower the quality.
- NFR-101: every target browser.

## Considered options

### A. Three.js, with its WebGL 2 renderer

Effects and materials are included, and our own shaders can be used where needed. The whole chosen design was built with it. Its version is still below 1.0, so
updates can break code. Its makers are building a newer renderer that refuses our shaders
([RES-006](../research/findings/RES-006-rendering-options.md)).

### B. Babylon.js, on WebGL 2

Also includes the effects, and accepts the same shaders. In the simple test scene it was up to 0.15 ms per frame quicker on the typical PC and up to 0.6 ms on
the MacBook. A larger package. The chosen design would have to be rebuilt.

### C. Our own WebGL 2 code

The quickest in most tests, by up to 1.5 ms per frame on the MacBook, with full control and nothing to update. It took three to four times the code for a
simple scene, and every effect of the design would be ours to write.

### D. WebGPU

The future direction of browsers. It brought no benefit for this scene, started more slowly, and is missing in Firefox on Linux. WebGL 2 would be needed
beside it.

### E. Drawing in a worker, with any of the above

Work on the page could no longer delay a frame. All target browsers offer it by
[browser data](https://github.com/mdn/browser-compat-data) 8.1.14. Not tried here. Scripts took little of the frame time so far, so the problem it solves has not been
seen.

## Decision

Use option A, with these rules:

- **Only `rendering` imports Three.js** ([ADR-0005](0005-component-boundaries.md)). Its version is fixed exactly, and updates are deliberate.
- **Notes, neck, and effects use our own shaders** where they define the look, so they could move to B or C.
- **HUD parts with glows are drawn on a canvas or in the scene,** not with page effects, which made Edge pause for up to 256 ms.
- **Only the scene is multisampled,** not the later passes. This took the MacBook from 52 to 60 frames per second at 1080p.
- **Everything a song needs is prepared before it starts:** shaders, textures, and effects.

**The drawing resolution adapts:**

1. **At the start:** a short measurement at full speed picks the largest resolution step that leaves a reserve. The result is remembered for that
   computer and display, and measured again if the display or window size changes.
2. **During a song:** repeated missed frames lower it by one step. It never rises during a song, because a game that waits for the display cannot see how much
   room is left.
3. **Between songs:** it may rise again after a new measurement.
4. **Text and menus stay sharp,** because they are drawn separately from the scene.

**The player has the last word (NFR-507).** Two separate settings trade looks for smoothness:

| Setting | Choices | Effect |
| --- | --- | --- |
| Resolution | Automatic (the default), or one fixed step | A fixed step is never changed by the game |
| Graphics quality | A few levels, from full effects to the simplest look | Reduces glow, particles, stage, and edge smoothing. Notes stay readable at every level (NFR-506) |

Which effects each level removes, and how the settings look, belong to their specification.

If the lowest automatic step is not enough, effects are reduced next. The steps, the reserve, and what counts as "repeated" stay **TBD** until the minimum tested PC is
measured.

## Rationale

The library changes the time by at most 1.5 ms per frame, and the resolution by more than 10. Speed therefore speaks for an adaptive resolution, not for a
certain library, and A needs the least work because the design already exists in it.

## What the minimum tested PC decides

| Result at 1920×1080 there | Consequence |
| --- | --- |
| 60 FPS or more | The ADR can be accepted as written |
| 60 FPS only at a lower resolution | The same, with the steps set to match |
| Below 60 FPS even at 1280×720 | Reduce effects and measure again. If that fails, compare B and C on that computer |

## Consequences

- **Positive:** weaker computers get a softer picture instead of stutter.
- **Negative:** a dependency of considerable size: about 141 KB compressed with its effects and some measuring code. A first measurement delays the first
  start a little.
- **Revisit if:** Three.js stops maintaining the WebGL renderer, or scripts on the page begin to delay frames, which would speak for E.

## Supporting evidence

RES-006, SPK-017, [SPK-006](../../prototypes/SPK-006-note-highway/README.md), and [SPK-013](../../prototypes/SPK-013-webgpu/README.md).

**Unverified:**

- **The minimum tested PC with audio and input together,** for whole songs, in [SPK-018](../../prototypes/README.md#planned-for-phase-3).
- **Changing the resolution without a visible pause,** and that a short measurement predicts a whole song. Tested by
  [SPK-022](../../prototypes/README.md#planned-for-phase-3), on the MacBook at 1440p and on the minimum tested PC.
- **The cause of single long gaps,** 76 to 138 ms in Safari. Preparing shaders early may remove them (**hypothesis**). Also SPK-022.

## References

License of Three.js: MIT, compatible with [ADR-0016](0016-project-license.md). Shipped to players, so it needs an entry in
[third-party notices](../licensing/third-party-notices.md) when it is installed.
