# ADR-0008: Test with Vitest, Playwright, and our own measuring tool

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner
- **Supersedes / superseded by:** None

## Context

The [strategy](../testing/strategy.md) needs quick tests for rules, tests in real browsers, smoke tests of the whole game, and measurements on real
hardware. No single tool offers all of these.

## Decision drivers

- NFR-603, NFR-605: rules are tested often, and without a browser.
- NFR-101: Chrome, Edge, and Firefox are tested on every relevant change.
- NFR-201 to NFR-204: frame rate and timing are measured in the browsers people use, with the window in front.
- NFR-301: a test proves that nothing is sent elsewhere.

## Considered options

### A. Vitest, Playwright, and our own tool

Vitest reuses the setup of [Vite](0002-vite.md), and runs the same test in Node.js or a browser. Playwright drives the built game. Both worked
in [SPK-011](../../prototypes/SPK-011-test-tools/README.md), including with the owner's Edge. Our own tool starts the installed Edge and Firefox and
brings the window to the front. Three tools to know, each for one purpose.

### B. Node.js's own test runner instead of Vitest

No package, and it ran a TypeScript test in 0.1 seconds. It cannot read `.tsx` files or run tests inside a browser
([RES-014](../research/findings/RES-014-code-checks-and-safari-audio.md)), so screens and browser features would need a second setup.

### C. Playwright for everything

One tool. Rules would run through a heavier tool than they need, and it does not work with the installed Firefox or Safari.

### D. WebdriverIO instead of Playwright

It uses the browsers' standard control interface, which could reach the installed Firefox. It was not tried here.

## Decision

Take option A:

| Purpose | Tool | Where |
| --- | --- | --- |
| Rules, formats, timing | Vitest in Node.js | Every change |
| Parts that need a browser, such as audio, storage, and screens | Vitest in Chromium | Every change |
| The built game starts, imports, plays, and sends nothing elsewhere | Playwright in Chromium and in its own Firefox | Every change |
| Frame rate, audio timing, and checks in the installed Edge and Firefox | Our own tool, on the owner's PC | Relevant changes and milestones |
| Safari | The owner, on the MacBook | Milestones |

- Checks on computers without a graphics card count work, such as draw calls, and never judge frame rate.
- Our own tool is written anew for production. The code in `prototypes/shared` stays disposable.

## Rationale

B is attractive for its simplicity, but we would then need another tool for screens and audio. Playwright's limits are covered by our own
tool, which measurements need in any case.

## Consequences

- **Positive:** most tests take seconds, and the browsers that players use are still checked.
- **Negative:** passing in Playwright's Firefox does not prove that the installed one works. Safari depends on the owner.
- **Revisit if:** the Firefox tests are unreliable; option D is then the first alternative.

## Supporting evidence

SPK-011, RES-014, and [RES-010](../research/findings/RES-010-application-stack.md).

**Unverified:** smoke tests in Playwright's Firefox, which was never installed here. Tested by
[SPK-025](../../prototypes/README.md#planned-for-phase-3).

## References

Development tools, not shipped to players. Vitest and its browser package: MIT. Playwright: Apache-2.0.
