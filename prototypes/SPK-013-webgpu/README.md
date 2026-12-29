# SPK-013: The highway on WebGPU

- **Status:** Complete
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-013-webgpu). The commands below work only there
- **Questions:** RQ-020
- **Informs:** [RES-006](../../docs/research/findings/RES-006-rendering-options.md)

## Hypothesis

Written before the first run. In Edge and Firefox on the owner's PC:

1. Three.js draws an equivalent of the SPK-006 highway on WebGPU without errors.
2. It is not clearly quicker than WebGL 2 for this scene: frames at ten times the load take at least 80% of the time of
   Three.js's normal WebGL renderer.
3. Our GLSL shaders cannot be reused with it.

## Environment

2026-12-25: Windows 11, Ryzen 5 5600X, GeForce RTX 5060, about 180 Hz. Edge 159 and Firefox 162.0.2, windows in
front. Three.js 0.188. Node.js 26.15.1 on WSL2.

## Implementation

`highway.mjs` rebuilds the SPK-006 scene for Three.js's newer `WebGPURenderer`. That renderer can also run on WebGL 2, so three
versions were compared: the original, the new one on WebGPU, and the new one on WebGL 2. Sparks became sprites, because WebGPU
draws points at one pixel only.

## Test procedure

```bash
node prototypes/SPK-013-webgpu/run.mjs edge
```

Use `firefox` for the other browser. `--paced` skips the full-speed part.

## Results

One full run per browser. "Load 10" has ten times the notes and sparks. Edge / Firefox:

| | Original on WebGL 2 | New on WebGPU | New on WebGL 2 |
| --- | --- | --- | --- |
| Missed frames at the display's rate, load 1 | 0 / 0% | 0 / 0.19% | 0 / 0% |
| Missed frames at the display's rate, load 10 | 0 / 0% | 0 / 0% | 0 / 0% |
| Our code per frame, median, load 10 | 0.2 / under 1 ms | 0.7 / 1 ms | 0.4 / 1 ms |
| Time per frame at full speed, load 10 | 0.45 / 0.55 ms | 0.33 ms / not usable | 0.17 / 0.20 ms |
| Until the first picture, load 1 | 191 / 263 ms | 1,023 / 692 ms | 330 / 348 ms |

- Firefox's WebGPU value at full speed was exactly 5 ms at both loads. That looks like the steps in which it reports finished
  work (100 ms for 20 frames), not drawing time, so it is not used.
- Three.js refused the existing shaders: `Material "RawShaderMaterial" is not compatible`.
- Screenshots from Edge show the same scene. The glow is weaker in the new version, so the bloom settings do not carry over.

## Limitations

- The new version is not identical: sprites and another bloom. Small differences in time prove little.
- One powerful graphics card. WebGPU's advantages, such as computing particles on the card, were not tried.
- WebGPU is missing from Firefox on Linux, so the minimum tested PC can only try it in Chrome.

## Conclusion

1. **Confirmed.**
2. **Refuted in Edge:** 0.33 ms is 73% of the original's 0.45 ms, below the 80% limit. But the same new code was quicker still on WebGL 2,
   so WebGPU is not the reason. Undecided in Firefox.
3. **Confirmed.** Our shaders had to be rewritten in Three.js's own shader language.

## Follow-up work

- None now. Try the new renderer on WebGL 2 again when it leaves its experimental state.
