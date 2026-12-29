# SPK-011: Test tools

- **Status:** Complete
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-011-test-tools). The commands below work only there
- **Questions:** RQ-027, RQ-031, RQ-032, RQ-033
- **Informs:** [RES-010](../../docs/research/findings/RES-010-application-stack.md)

## Hypothesis

Written before the first run:

1. Vitest runs a rules test in Node.js and the same test in a real browser, from WSL2, in under 10 seconds together.
2. Playwright can run a smoke test against the owner's Edge on Windows, through the relay in `shared/`.
3. A picture of the highway at a fixed moment is identical on every run on one computer, but differs between a computer
   without a graphics card and the owner's.
4. Frame time without a graphics card varies by more than 10% between runs, while the number of draw calls does not.

## Environment

2026-12-25: Node.js 26.15.1 on WSL2; Vitest 5.1.2, Playwright 1.66.1, Vite 8.4.6, TypeScript 7.1.2. Browsers: Playwright's
Chromium in WSL2, which has no graphics card there, and the owner's Edge 159 on Windows with a GeForce RTX 5060.

## Implementation

A small tempo function stands in for a game rule. The page draws the Three.js highway from SPK-006, on purpose, because the
question is about pictures of that scene. For Edge, the smoke test opens the browser with the runner in `shared/` and
connects Playwright to it.

## Test procedure

```bash
pnpm install && cd prototypes/SPK-011-test-tools && pnpm test && pnpm smoke
```

`node compare.mjs out/chromium.png out/edge.png` compares the two pictures.

## Results

- **Vitest:** the rules test passed in Node.js and in Chromium, and an audio test passed in Chromium, in under 2 seconds.
  With a deliberate mistake in the rule, both versions of its test failed, as they should.
- **Playwright:** the smoke test passed in WSL2's Chromium (11 s) and in the owner's Edge (7 s). It also checks for errors and
  for requests to other servers.

| | Chromium without a graphics card | Edge on the owner's PC |
| --- | --- | --- |
| Different pictures of the same moment, 6 tries with one reload | 1 | 1 |
| Time per frame, PC idle | 178 to 180 ms | 0.71 to 0.84 ms |
| Time per frame, PC busy with other tests | 198 to 259 ms | 0.85 to 0.97 ms |
| Draw calls per frame | 17 | 17 |

Between the two computers, 78% of the points were identical and 0.04% differed clearly (by more than 8 of 255 levels), some
by up to 208.

## Limitations

- **Firefox was not tested with these tools.** Playwright cannot join a Firefox that is already running, and its own Firefox
  was not installed.
- Both tools were tried on tiny examples.

## Conclusion

1. **Confirmed.**
2. **Confirmed.**
3. **Confirmed.**
4. **Partly refuted.** Frame time varied by about 1% on an idle PC and by 31% on a busy one. Draw calls never changed.

## Follow-up work

- Delete the code when the real test setup exists.
