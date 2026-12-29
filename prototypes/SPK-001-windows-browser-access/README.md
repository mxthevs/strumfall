# SPK-001: Control Windows browsers from WSL2

- **Status:** Complete
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-001-windows-browser-access). The commands below work only there
- **Questions:** RQ-037
- **Informs:** RQ-027, RQ-031, and the test tooling decision in Phase 2

## Hypothesis

From WSL2, without installing anything or changing the network configuration, a script can open
the owner's Windows browsers, load a page served from WSL2, run code in it, and read back the
result, with hardware-accelerated graphics. Refuted if either browser cannot be controlled, or
only renders in software.

## Environment

Measured on 2026-12-25: Windows 11, Ryzen 5 5600X, 32 GB RAM, GeForce RTX 5060,
1920x1080 at about 180 Hz. Edge 159 and Firefox 162.0.2. Ubuntu 26.04 on WSL2 with its default NAT
networking, and Node.js 26.15.1.

## Implementation

- `run.mjs` serves `probe.html`, starts the browser with a temporary profile, controls it, and
  removes the profile. It uses only Node.js built-in modules. The control code now lives in
  [`shared/`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/shared), so later spikes can use it.
- Edge is controlled through the Chrome DevTools Protocol and Firefox through WebDriver BiDi.
- Windows can open servers running in WSL2 through `localhost`. Under NAT the reverse is not
  true, so `relay.ps1` passes the debugging connection through a PowerShell process. The
  debugging port stays on the Windows loopback address and is never exposed to the network.

## Test procedure

```bash
node prototypes/SPK-001-windows-browser-access/run.mjs edge
```

Use `firefox` for the other browser, and add `--headless` to hide the window. A run takes about 8
seconds.

## Results

| Result | Edge | Firefox |
| --- | --- | --- |
| Page from WSL2 loads as a secure context | Yes | Yes |
| Control works, visible and headless | Yes | Yes |
| Median command round trip | 0.7 ms | 0.9 ms |
| Renderer reported by WebGL 2 | RTX 5060, Direct3D 11 | A generic NVIDIA name, Direct3D 11 |
| WebGPU adapter, visible window | Yes | Yes |
| WebGPU adapter, headless | Yes | No answer within 3 seconds |
| Animation interval, visible window (median / 99th percentile / maximum) | 5.6 / 5.7 / 5.8 ms | 5.56 / 5.56 / 5.56 ms |

Failures along the way:

- The first Firefox run timed out, because the probe waited for a WebGPU answer that never came.
  The probe now stops waiting after 3 seconds.
- The relay first listened on the browser's own port. WSL2 forwards its ports to Windows, so later runs
  sometimes connected the relay to itself. It now uses a different port.
- The first visible Edge run recorded **no animation frames**. Chromium treated the window as
  hidden, which it does when another window covers it. The runner now disables that detection and
  fails if the page was not visible.

## Limitations

- The intervals come from a nearly empty page. They show the display's refresh rate, **not** game
  performance.
- Firefox hides the exact GPU model.
- Native dialogs, such as the folder picker, were not tested and may need another approach.
- Chrome was not tested; it is not installed. Safari cannot be tested here.
- The relay starts one PowerShell process per connection, which is fine for one or two
  connections and untested beyond that.

## Conclusion

**Confirmed** for Edge and Firefox. No extra Chromium-based browser is needed for engine coverage,
because Edge uses Blink. Measurements can run on the real GPU and display.

## Follow-up work

- In Phase 2, compare this with an established test tool. WSL2's mirrored networking would remove
  the need for the relay, but it is a change to the owner's environment.
- Performance tests must record page visibility and reject hidden runs.
- Find out how to automate or replace the folder picker (RQ-009).
- Keep the code as a measurement aid during research. It is not production code.
