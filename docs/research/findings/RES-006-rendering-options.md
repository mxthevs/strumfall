# RES-006: Rendering options for the note highway

- **Status:** Complete
- **Questions:** RQ-018 to RQ-020
- **Date:** 2026-12-25; completed on 2026-12-28
- **Confidence:** High that every option is quick enough on the owner's PC, the MacBook Air M1, and the minimum tested PC in runs of up to a
  minute. Medium for whole songs on the minimum tested PC, with one run per case.

## Summary

Performance does not separate the candidates on the owner's PC. Raw WebGL 2, Three.js, and Babylon.js all
drew a highway with notes, particles, and bloom in **about 1 ms or less**, with 5.6 ms available per frame at
180 Hz. The choice therefore rests on effort and control: the raw version needed about three to four times
as much code. **Three.js is the leading candidate.** The minimum tested PC holds 60 frames per second with every option too.

## Research question

Which rendering technology can reach the desired visuals at 60 FPS, and at what cost in complexity? This
informs NFR-201, NFR-202, and the rendering architecture.

## Scope

One synthetic scene in WebGL 2, and the same scene on WebGPU with Three.js only. PixiJS was judged from its documentation.

## Findings

From [SPK-006](../../../prototypes/SPK-006-note-highway/README.md):

| | Raw WebGL 2 | Three.js 0.188 | Babylon.js 9.40 |
| --- | --- | --- | --- |
| Time per frame, normal load (Edge / Firefox) | 0.4 / 0.5 ms | 0.7 / 0.8 ms | 0.6 / 0.7 ms |
| Time per frame, ten times the load | 0.6 / 0.8 ms | 0.8 / 1.1 ms | 0.7 / 1.0 ms |
| Lines of code for the scene | 190 | 50 | 69 |
| Bloom and tone mapping | Hand-written | Included | Included |
| Custom shaders | Yes | Yes, the same source | Yes, the same source |
| License | Not applicable | MIT | Apache-2.0 |
| Dependencies | None | None | None |
| Latest release | Not applicable | 2026-12-21 [S1] | 2026-12-14 [S2] |
| WebGPU renderer | Would be separate work | Included | Included |

- **PixiJS** describes itself as a 2D library and offers 3D through a separate extension [S3]. The highway
  is a 3D scene, so it has no clear advantage here. It was not tested.
- **WebGPU brings nothing this scene needs** ([SPK-013](../../../prototypes/SPK-013-webgpu/README.md)). It ran at 180 FPS in both
  browsers, but the first picture took 0.7 to 1 second instead of 0.2 to 0.3, and our shaders had to be rewritten.
- **WebGPU is not available everywhere we target.** Chrome on Linux has it for Intel graphics since the 12th generation and for NVIDIA on
  Wayland; Firefox on Linux has it only in test versions [S4]. Safari needs macOS 26 [S4]. WebGL 2 must work regardless.
- **Three.js has two renderers.** Its documentation calls the WebGPU one experimental and says that it does not accept custom
  GLSL materials [S5]. The normal WebGL one does.
- With the window in front, no option missed a frame on the owner's PC. Windows behind others are slowed down,
  which caused the stutter in earlier runs.
- **MacBook Air M1:** all options held 60 FPS in Safari and Chrome, at 2.7 to 7.7 ms per frame of the 16.7 ms
  available. Both browsers had a few single long gaps, one of them 1.15 seconds.

- **Minimum tested PC:** every option held 60 FPS in Chrome 159 and Firefox 161 without a late frame, at 1.5 to 3.7 ms per frame at 1080p. The
  [chosen look](../../../prototypes/SPK-017-moving-interface/README.md#results) took 4.9 to 5.6 ms at 1080p and 8.4 to 8.7 ms at 1440p. These runs lasted a minute at most
  ([SPK-006](../../../prototypes/SPK-006-note-highway/README.md#minimum-tested-pc)).

- **Whole songs on the minimum tested PC hold 60 FPS** at 1920×1080 in Chrome and Firefox, with the highway alone and with sound and simulated input (Verified, SPK-018 and SPK-022).
- **Under a long load, the MacBook Air slows down** (Verified, [SPK-022](../../../prototypes/SPK-022-adaptive-resolution/README.md) and
  [SPK-018](../../../prototypes/SPK-018-minimum-pc/README.md)). The chosen look at 1080p took 10 to 11 ms per frame at first and up to 17.6 ms later. The whole game ran at 42 to 49 FPS there. Heat is the
  likely cause: the owner found the computer pretty hot by the end.
- **Changing the resolution during play need not blink** (Verified on the MacBook, SPK-022). The canvas must be resized before the frame is drawn, not after.
- **Multisampling is more than half of a frame on the MacBook,** 6 of 11 ms at 1080p, and a fifth on the typical PC (Verified, SPK-022).

## Alternatives

| Option | For | Against |
| --- | --- | --- |
| A. Raw WebGL 2 | Least overhead, no dependency, full control | Every effect, material, and tool is ours to build and maintain |
| B. Three.js | Least code; effects included; custom shaders where needed | A dependency whose interface is still versioned below 1.0 |
| C. Babylon.js | Effects included; slightly quicker here than Three.js | Larger package; more code than Three.js for this scene |
| D. PixiJS | Strong for 2D interface elements | 3D is an extension |

The differences between A, B, and C are at most 0.35 ms per frame on the owner's PC, and at most 1.5 ms on the MacBook.

## Unanswered questions

- What causes the runs of long gaps in Safari? Preparing shaders in advance removes the one at the start of a song, but not those (SPK-022). (RQ-031)
- Do long sessions cause garbage collection pauses? Answered for one song in [RES-008](RES-008-whole-game-load.md). (RQ-021)
- How much of each library reaches the player after bundling? This depends on the build tool. (RQ-026)
- What should "visually sophisticated" look like? Answered by the owner: [visual direction](../../vision/visual-direction.md). (RQ-022)

## Recommendation

- Take **Three.js with its normal WebGL 2 renderer** into Phase 2 as the leading candidate, and Babylon.js as the alternative.
- Write the highway and effects as our own shaders. The same shader source ran in all three versions, which
  keeps a later change of renderer affordable.
- The scene has run on the minimum tested PC, and nothing there speaks against this choice.

This is not a decision. Adopting a library needs an ADR and the owner's approval (gates G1 and G3).

## Sources

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [three on npm](https://www.npmjs.com/package/three/v/0.188.0) | Primary | 0.188.0 | 2026-12-25 | Release, license, dependencies |
| S2 | [@babylonjs/core on npm](https://www.npmjs.com/package/@babylonjs/core/v/9.40.0) | Primary | 9.40.0 | 2026-12-25 | Release, license, dependencies |
| S3 | [PixiJS README](https://github.com/pixijs/pixijs/blob/v8.24.0/README.md) | Primary | 8.24.0 | 2026-12-25 | Scope of PixiJS |
| S4 | [WebGPU implementation status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status) | Primary | As served on the access date | 2026-12-25 | WebGPU availability |
| S5 | [Three.js manual: WebGPURenderer](https://github.com/mrdoob/three.js/blob/dev/manual/pages/webgpurenderer.html) | Primary | `dev` branch | 2026-12-25 | Limits of the newer renderer |
