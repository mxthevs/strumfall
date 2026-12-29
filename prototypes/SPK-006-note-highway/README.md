# SPK-006: Note highway in three renderers

- **Status:** Complete
- **Last result:** 2026-12-28
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-006-note-highway). The commands below work only there
- **Questions:** RQ-018, RQ-019; partly RQ-031
- **Informs:** [RES-006](../../docs/research/findings/RES-006-rendering-options.md)

## Hypothesis

Written before the first run. In visible Edge and Firefox windows on the owner's PC, at 1920x1080:

1. A highway with a custom shader, 300 lit notes, 2,000 particles, and bloom misses fewer than 1% of the
   display's frames in raw WebGL 2, Three.js, and Babylon.js. Ten times as many notes and particles stays
   above 60 FPS.
2. The library versions use at most 2 ms more script time per frame than raw WebGL 2 at the normal load.

## Environment

2026-12-25: Windows 11, Ryzen 5 5600X, GeForce RTX 5060, 1920x1080 at about 180 Hz. Edge
159 and Firefox 162.0.2, visible windows. Three.js 0.188.0 (MIT) and Babylon.js 9.40.0 (Apache-2.0), used
here only. Node.js 26.15.1 on WSL2.

## Implementation

- `scene.mjs` holds what all versions share: camera, note positions, and the highway and particle shaders.
- `raw.mjs`, `three.mjs`, and `babylon.mjs` draw it. Lighting and bloom are each library's own, and
  hand-written in the raw version, so the pictures are similar but not identical.
- `empty.mjs` only clears the screen, as a control.
- `device-test.html` runs the same scenes from one button, for computers that agents cannot reach. It adds a
  720p case and a one-minute case. It is hosted as a private page and saves its report there. `../shared/host.mjs` makes the copy to host, see the
  [failure in Firefox 161](#minimum-tested-pc). Reports hold timings, browser version, graphics card, and screen size.
- Each case runs on a fresh page: 1 second of warm-up, 4 seconds at the display's rate, then 2 seconds at
  full speed. The page always draws at 1920x1080, whatever the window size.

## Test procedure

```bash
pnpm install
```

```bash
node prototypes/SPK-006-note-highway/run.mjs edge
```

Use `firefox` for the other browser, `--reverse` to change the order, `--only empty` for the control, and
`--shots <folder>` to save pictures.

## Results

"Normal" is 300 notes and 2,000 particles; "heavy" is ten times both. Values are medians from two runs in
opposite orders.

| Full-speed time per frame, ms | Edge, normal | Edge, heavy | Firefox, normal | Firefox, heavy |
| --- | --- | --- | --- | --- |
| Raw WebGL 2 | 0.43 to 0.44 | 0.61 to 0.65 | 0.5 | 0.75 |
| Three.js | 0.66 to 0.70 | 0.82 | 0.8 | 1.1 |
| Babylon.js | 0.55 to 0.56 | 0.73 to 0.75 | 0.7 | 1.0 |

| Other result | Value |
| --- | --- |
| Script time per frame in Edge, both loads | 0.1 ms raw; 0.2 to 0.3 ms with a library |
| Missed frames, window in front, all six cases in both browsers | **None** |
| Lines of code | 190 raw, 50 Three.js, 69 Babylon.js |

### Window state

The first runs missed up to 26% of frames in some cases, even with an empty screen. The owner suspected that the
test windows were minimized. `window-state.mjs` recorded an empty page while the window's state changed:

| Window | Edge | Firefox |
| --- | --- | --- |
| Minimized | Stops drawing | Almost stops, 0 to 2 frames per second |
| Visible, behind another window | 84 to 92 frames per second | 84 to 92 frames per second |
| In front | 180 | 180 |

Test windows opened behind others, which explains the misses. `run.mjs` now brings the window to the front and
rejects a run that ends elsewhere. The missed-frame result above comes from repeated runs of 2 seconds per case.
Their full-speed times agree with the table, within 0.1 ms.

### MacBook Air M1

Run by the owner with `device-test.html`, full screen at 60 Hz, once per browser:

| | Safari 26.2 | Chrome 158 |
| --- | --- | --- |
| Full-speed time, normal: raw, Three.js, Babylon.js | 3.8, 5.2, 5.3 ms | 2.7, 3.8, 3.2 ms |
| Full-speed time, heavy: raw, Three.js, Babylon.js | 6.7, 7.7, 7.1 ms | 3.5, 4.3, 4.1 ms |
| Three.js for one minute | 60 FPS, 0.08% missed | 60 FPS, none missed |
| Longest gaps | Single gaps of 61 to 103 ms in 4 of 9 cases | One gap of 1.15 s, early in the first Three.js case |

A second run on 2026-12-26 again held 60 FPS in every case. In Safari, times were within 0.4 ms of the first run. In Chrome they were 0.6 to 3.7 ms higher for every version, with
Three.js at 5.7 ms (normal) and 8.0 ms (heavy), for an unknown reason. The long gap in Chrome did not return.

The cause of the single gaps is unknown. The first use of a library, when its shaders are prepared, is a
possible one (**hypothesis**).

### Minimum tested PC

Run by the owner on 2026-12-28 with the hosted page, full screen at 1920×1080 and 60 Hz, once per browser, plugged in, in the balanced power mode:

| | Chrome 159 | Firefox 161 |
| --- | --- | --- |
| Full-speed time, normal: raw, Three.js, Babylon.js | 1.6, 2.7, 2.1 ms | 1.5, 2.6, 2.5 ms |
| Full-speed time, heavy: raw, Three.js, Babylon.js | 2.1, 3.6, 3.2 ms | 2.1, 3.7, 3.4 ms |
| Three.js for one minute | 60 FPS, none missed | 60 FPS, none missed |
| Longest gap in any case | 16.8 ms | 17.2 ms |

**A first run in Firefox had failed because of the page, not the computer.** Its four Three.js cases ended with an error that the name "three" was not mapped to a file. The page
named its files in an import map. Before version 162, Firefox accepts an import map only before the first module
([browser data](https://github.com/mdn/browser-compat-data/blob/main/html/elements/script.json), read on 2026-12-28), and the same page had worked in Firefox 162.
**Hypothesis:** the host starts a module of its own first. The copy made by `host.mjs` needs no import map, and with it every case ran. The game is not affected, because its build
leaves no such names.

Problems along the way:

- GPU times measured at the display's rate were useless. The same work took from 0.2 to 5.5 ms, probably
  because the GPU slows down when it has little to do. Full-speed timing replaced them.
- In the first trial, earlier scenes stayed alive while later ones ran. That trial is not used.

## Limitations

- **Runs on the minimum tested PC were short.** The MacBook held 60 FPS in short runs too, but not in
  every whole song ([SPK-022](../SPK-022-adaptive-resolution/README.md)).
- The scene has no textures, backgrounds, flames, or animated camera, and nothing else was running: no
  audio, input, or interface.
- Runs lasted seconds, except one minute per browser on the MacBook and on the minimum tested PC, so long sessions were not tested.
- Full-speed time includes waiting for the GPU after each frame, which adds about 0.2 ms.

## Conclusion

1. **Confirmed on the owner's PC**, at both loads, when the window is in front. On the minimum tested PC, no case missed a frame either.
2. **Confirmed.** The libraries added about 0.1 to 0.2 ms of script time.

## Follow-up work

- Prepare all shaders before a song starts, and check whether the single gaps on the MacBook disappear.
- The runs that needed this code are done. It is removed with the [cleanup](../../docs/development/roadmap.md#cleanup-before-production-code).
