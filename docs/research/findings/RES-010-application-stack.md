# RES-010: Language, interface, build, and test tools

- **Status:** Complete
- **Questions:** RQ-025, RQ-026, RQ-027; partly RQ-031, RQ-032, and RQ-033
- **Date:** 2026-12-25
- **Confidence:** High that the interface does not limit frame rate on the owner's PC. Medium for the choice of framework.
  Medium for test tools, which were tried on small examples.

## Summary

**Ordinary web pages can sit on top of the highway at no visible cost.** With no framework, Preact, Svelte, or React, the
score changed on every frame at 180 frames per second. The framework is therefore a question of size and convenience.
Leading candidates are **TypeScript, Vite, and Preact**, with Vitest and Playwright for tests.

## Research question

Which language, interface approach, build tool, and test tools fit the requirements? This informs NFR-201, NFR-207, NFR-402,
NFR-603, and NFR-605.

## Scope

One setlist and one score display. Larger interfaces, development experience, and server-side frameworks were left out; the
project has no application server.

## Findings

Measurements are from [SPK-010](../../../prototypes/SPK-010-ui-and-build/README.md).

### Interface and highway together

- Score updates took at most 0.07 ms in Edge and 0.14 ms in Firefox, 99% of the time.
- **Long lists must draw only their visible rows.** All 5,000 songs took 64 to 134 ms to draw with every option. Visible rows
  took about 1 ms.

| | No framework | Preact 11 | Svelte 5 | React 19 |
| --- | --- | --- | --- | --- |
| Download size, compressed | 0.4 KB | 8.4 KB | 15.5 KB | 67.5 KB |
| Lines for the test interface | 43 | 33 | 32 | 32 |
| License | Not applicable | MIT | MIT | MIT |
| Type checking | Standard | Standard | Extra package, experimental with TypeScript 7 | Standard |

### Language and build

- **TypeScript 7.1** (Apache-2.0) checked all options. Types help most at the borders between domains, such as format adapters
  (NFR-601).
- **Vite 8.4** (MIT) built everything in under 0.2 seconds. It turns TypeScript into JavaScript without checking types [S1],
  so checking is a separate command. It also bundles workers [S1].
- Vite's packages include `lightningcss`, under MPL-2.0. It is a build tool and was not found to be shipped to players; confirm
  this in the license audit.

### Tests

Vitest and Playwright were tried in [SPK-011](../../../prototypes/SPK-011-test-tools/README.md) and work from WSL2.

| Need | Candidate | Notes |
| --- | --- | --- |
| Rules, parsers, timing | Vitest 5.1 (MIT) | Shares Vite's setup. Three tests took under 2 seconds |
| Component tests in a browser | Vitest browser mode | Needs Playwright or WebdriverIO to run automatically [S2] |
| Smoke tests | Playwright 1.66 (Apache-2.0) | Runs installed Edge and Chrome [S3], and drove the owner's Edge on Windows. Its documented Firefox and WebKit are its own builds |
| Frame rate and audio timing | Our own runner | Playwright's code can also start an installed Firefox [S4], but the browser guide does not mention it |

Playwright's WebKit is not Safari, so it does not replace the owner's checks on the MacBook.

- **Pictures:** the highway at a fixed moment looked exactly the same on every try on one computer, but not on two computers
  with different graphics. Reference pictures must therefore come from the computer that checks them (RQ-032).
- **Speed:** without a graphics card, a frame took about 180 ms, and up to 259 ms while the PC was busy. Automated checks on
  such computers should count work, such as draw calls, which never changed. Real frame rates need the owner's PC with the
  window in front (RQ-031, RQ-033).

## Alternatives

| Option | For | Against |
| --- | --- | --- |
| A. No framework | Nothing to ship or update | Every screen updates the page by hand; more code, which grows with settings, menus, and dialogs |
| B. Preact | Small; standard TypeScript | Signals can hide changes made elsewhere, which caused a real bug in the spike |
| C. Svelte | Short code | Own file format; checking with TypeScript 7 is experimental |
| D. React | Most widely documented | Eight times the size of Preact with no measured benefit here |

**Added 2026-12-26:** Playwright's own Firefox passed the same smoke test 20 times in a row ([SPK-025](../../../prototypes/SPK-025-tool-skeleton/README.md)).

## Unanswered questions

- Do the results hold on the minimum tested PC? (RQ-018)

## Recommendation

- Take **TypeScript, Vite, and Preact** into Phase 2 as leading candidates. Svelte is the alternative.
- Keep gameplay and rendering free of the framework, so that it can be replaced and rules can be tested without a browser.
- Use Vitest for rules and Playwright for smoke tests. Keep our own runner for performance.
- Decide file name casing together with the stack, as the owner asked.

This is not a decision. The stack needs ADRs and the owner's approval (gates G1 and G3).

## Sources

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [Vite, Features](https://vite.dev/guide/features) | Primary | Documentation in the main branch | 2026-12-25 | TypeScript and workers |
| S2 | [Vitest, Browser mode](https://vitest.dev/guide/browser/) | Primary | Documentation in the main branch | 2026-12-25 | Providers |
| S3 | [Playwright, Browsers](https://playwright.dev/docs/browsers) | Primary | Documentation in the main branch | 2026-12-25 | Supported browsers |
| S4 | [Playwright, browser registry](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/server/registry/index.ts) | Primary | Main branch, read through Context7 | 2026-12-25 | Installed Firefox |

Versions, licenses, and dates come from the npm registry on 2026-12-25.
