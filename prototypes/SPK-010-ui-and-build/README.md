# SPK-010: Interface frameworks beside the highway

- **Status:** Complete
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-010-ui-and-build). The commands below work only there
- **Questions:** RQ-025, RQ-026
- **Informs:** [RES-010](../../docs/research/findings/RES-010-application-stack.md)

## Hypothesis

Written before the first run. The same setlist and score display is written without a framework and with Preact,
Svelte, and React, in TypeScript, and built with Vite. In Edge and Firefox on the owner's PC:

1. Updating the score display on every frame, over the Three.js highway, takes less than 0.5 ms at the 99th percentile
   with every option, and fewer than 1% of frames are missed.
2. A list of 5,000 songs is too slow to rebuild in one frame (16.7 ms) with every option, so only visible rows should
   be drawn. With only visible rows, filtering fits in one frame with every option.
3. The options differ in download size by more than a factor of five.

## Environment

2026-12-25: Windows 11, Ryzen 5 5600X, GeForce RTX 5060, 1920x1080 at about 180 Hz. Edge 159 and
Firefox 162.0.2. Vite 8.4.6, TypeScript 7.1.2, Preact 11.3.0 with Signals 2.12.0, Svelte 5.63.0, React 19.3.1, Three.js
0.188.0, Node.js 26.15.1 on WSL2.

## Implementation

Each option in `src/` builds the same setlist and score display. `src/measure.ts` drives them, with the Three.js highway from
SPK-006 behind. Reusing that scene is deliberate, so that the load is known.

## Test procedure

```bash
pnpm install && cd prototypes/SPK-010-ui-and-build && pnpm build && node run.mjs edge
```

Use `firefox` for the other browser. The window takes the focus. `pnpm check` checks types, and `UI=preact pnpm build`
builds one option alone to weigh it. Filtering keeps 1,355 songs or more of the 5,000. List figures are medians of 5
runs, and playing lasts 3 seconds after a 1 second warm-up.

## Results

Edge, then Firefox:

| | No framework | Preact | Svelte | React |
| --- | --- | --- | --- | --- |
| Draw all 5,000 rows | 94, 64 ms | 103, 85 ms | 96, 84 ms | 119, 134 ms |
| Filter, drawing all matches | 33, 35 ms | 42, 40 ms | 32, 27 ms | 32, 30 ms |
| Draw visible rows only | 0.6, 0.8 ms | 0.8, 1.1 ms | 0.8, 1.0 ms | 0.8, 1.0 ms |
| Filter, visible rows only | 0.8, 0.8 ms | 1.1, 1.1 ms | 1.0, 0.9 ms | 1.0, 1.1 ms |
| Update the score, median | 0.01, 0 ms | 0.01, 0.02 ms | 0.02, 0.04 ms | 0.03, 0.06 ms |
| Update the score, 99th percentile | 0.03, 0.02 ms | 0.03, 0.04 ms | 0.05, 0.12 ms | 0.07, 0.14 ms |
| Longest score update | 0.2, 0.04 ms | 0.2, 0.06 ms | 0.2, 4.2 ms | 0.1, 1.7 ms |
| Missed frames | None | None | None | None; 0.4% in Firefox in the repeat |
| Download size, compressed | 0.4 KB | 8.4 KB | 15.5 KB | 67.5 KB |
| Lines | 43 | 33 | 32 | 32 |

For scale, Three.js with its effects and the measuring code is 141 KB compressed.

- **Vite built all four from TypeScript** in under 0.2 seconds, with no extra setup except Svelte's plugin.
- **Type checking works for all four.** With TypeScript 7, Svelte files need an extra package that Svelte's own tool calls
  experimental.

Problems along the way:

- Preact first drew no rows. With Signals, a component redraws only if its props, state, or signals change, and the list
  was in plain variables. It now arrives as props.
- Preact changes the score on the page slightly after the call, so its update time misses part of the work. The frame
  results include it.
- The 99th percentiles come from a repeat of the whole run, which the first summary had left out.
- An earlier run in Firefox had timer steps of 1 ms, too coarse for score updates. It was repeated with isolation headers.
  That run missed one frame with Svelte.

## Limitations

- One small interface, written once per option by the same author, says little about large ones.
- Only the owner's PC was measured. Development experience was not compared.
- Score update time leaves out the layout and painting that the browser does later.

## Conclusion

1. **Confirmed.** The 99th percentile was at most 0.14 ms, and at most 0.4% of frames were missed. Single updates of 1.7
   and 4.2 ms occurred in Firefox.
2. **Confirmed.** Drawing every row took 64 to 134 ms. Visible rows alone took about 1 ms.
3. **Confirmed.** React is eight times the size of Preact.

## Follow-up work

- Repeat on the minimum tested PC if a framework is chosen. The code can then be deleted.
