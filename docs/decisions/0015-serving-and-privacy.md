# ADR-0015: Serve static files with headers that block uploads

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner. On the same day, the owner approved three protections against WebRTC, after SPK-025 showed that the headers do not stop it
- **Supersedes / superseded by:** None

## Context

The game promises that the player's files never leave the browser. The way it is served can turn that promise into something the browser enforces. The
same choice affects timer precision and offline play.

## Decision drivers

- NFR-301, NFR-304: nothing is sent, and no outside service is needed. Privacy is the highest-ranked quality.
- NFR-203: sharper timers help timing.
- NFR-307, FR-026: play offline, and install where possible.

## Considered options

Evidence is from [RES-012](../research/findings/RES-012-serving-and-security-headers.md) and
[SPK-015](../../prototypes/SPK-015-security-headers/README.md), in Edge and Firefox.

### A. A host that sends our headers

A strict content security policy stopped all six ways tried to send data out, and everything the game needs still worked. Isolation headers sharpen timers from
0.1 to 0.005 ms in Edge and from 1 to 0.02 ms in Firefox. Hosts without custom headers, such as GitHub Pages, are ruled out.

### B. Any host, with a service worker adding the headers

More hosts to choose from. Isolation starts only with the second visit, and it was not tested whether the security policy can be added this way.

### C. No special headers

Simplest. Privacy then rests on review alone.

## Decision

Use option A:

- **Static files only,** over HTTPS.
- **Isolation headers:** `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`.
- **The content security policy recommended in RES-012,** without WebAssembly. Loosening it needs a documented reason and the owner's approval.
  - **2026-12-31, approved by the owner:** `font-src 'self'`, because the game brings its own typefaces
    ([SPEC-008](../specifications/features/SPEC-008-setlist.md), F-37). Fonts from other servers stay blocked.
- **One copy of these headers in the repository** is used by the test server and the real host, so tests run under the real rules.
- **A service worker** stores the game's own files for offline play. It never stores or sees the player's files. A new version starts with the next visit,
  never during a song.
- **WebRTC is removed,** because the headers do not stop it:
  - The game deletes the feature before any other code runs.
  - A build fails if a shipped file mentions it.
- **A test in every build** repeats the six ways of sending data and WebRTC, and fails if one arrives.
- **The host is chosen later,** because it publishes the project and needs its own approval (G5).

## Rationale

A is the only tested option that enforces the top-ranked quality from the first visit. It costs a slightly smaller choice of hosts.

## Consequences

- **Positive:** a mistake in our code or in a dependency cannot quietly upload songs in the ways tested.
- **Negative:** play between browsers over WebRTC is not possible without changing this decision.
- **Negative:** the game does not run by opening a file from disk, and every new browser feature must be checked against the policy.
- **Revisit if:** a needed feature cannot work under the policy.

## Supporting evidence

RES-012 and SPK-015. The policy does not stop the page from **opening another address** with data in it. Only few dependencies and review protect against
that. The same is true of WebRTC through an empty frame, which offers the feature again: the protections stop mistakes and careless dependencies, not an attack.

[SPK-025](../../prototypes/SPK-025-tool-skeleton/README.md) tested a real build in Edge, Firefox, and Safari 26.2:

- It runs under this policy and starts offline. In Edge and Firefox, a new version waits until every page is closed.
- **WebRTC gets around the headers.** It reached another address in all three. The policy's own rule for it, `webrtc 'block'`, changed nothing in Edge and Firefox.
- **With the protections above, nothing arrived** in Edge, Firefox, Safari, and Playwright's Chromium and Firefox. Without the removal, the test fails, and code that uses the feature does not get through the build.

WebHID and WebUSB work under these headers ([SPK-021](../../prototypes/SPK-021-guitar-readers/README.md)).

**Unverified:**

- That a new version waits in Safari while a page is open. It did arrive there.

## References

[ADR-0002](0002-vite.md) turns off embedded files so that the build fits this policy.
