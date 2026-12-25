# RES-012: Serving the game and enforcing privacy

- **Status:** Complete
- **Questions:** RQ-034
- **Date:** 2026-12-25
- **Confidence:** High for the headers in Edge and Firefox. Medium for hosting limits, which come from documentation and can
  change. Safari was not tested.

## Summary

The game needs only static files over HTTPS, plus a few response headers. **Those headers can make the browser itself block
uploads:** with a strict policy, none of six ways to send data to another server worked, while everything the game needs did.
That turns "your files never leave your browser" from a promise into something enforced and testable.

**Choose a host that can set headers,** such as Cloudflare Pages or Netlify. GitHub Pages cannot.

## Research question

How should the application be served, and which headers does it need? This informs NFR-301, NFR-304, NFR-307, and hosting.

## Scope

Static hosting only, because a backend is excluded. Prices and accounts were not compared.

## Findings

From [SPK-015](../../../prototypes/SPK-015-security-headers/README.md), verified in Edge and Firefox:

- **Isolation** (`Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`) works beside
  workers, audio worklets, WebAssembly, WebGL 2, and storage. It gives sharper timers
  ([RES-005](RES-005-audio-and-input-timing.md)) and shared memory. Nothing measured so far requires it.
- **A strict content security policy** blocked `fetch`, `XMLHttpRequest`, `sendBeacon`, WebSocket, pictures, and forms. All six
  arrived without it.
- **The policy has a gap:** it does not stop the page from going to another address with data in it. Such code would have to be
  in our own application, so review and few dependencies remain the protection.
- **WebAssembly** needs `'wasm-unsafe-eval'` in the policy. Leave it out if we do not use WebAssembly.

Hosts, from their documentation:

| Host | Custom headers | Limits that matter |
| --- | --- | --- |
| Cloudflare Pages | Yes, in a `_headers` file [S1] | 25 MiB per file [S2] |
| Netlify | Yes, in a `_headers` file [S3] | Not checked |
| GitHub Pages | No; the request has been open since 2022 [S4] | Published site up to 1 GB, 100 GB of traffic a month, not for commercial use [S5] |

A service worker can add the isolation headers on GitHub Pages from the second load on. Whether it can also add the content
policy was not tested. A `<meta>` tag can carry most of that policy.

## Alternatives

| Option | For | Against |
| --- | --- | --- |
| A. Host with header support | All protections from the first load | An account with a provider |
| B. GitHub Pages with a service worker | Lives beside the code | Weaker first load, more moving parts |
| C. Host with no headers | Simplest | Nothing enforces privacy; coarser timers |

## Unanswered questions

- Does the same policy work in Safari? Check on the MacBook once a page is hosted.
- Does it block WebRTC in each browser?

## Recommendation

- Take option A into Phase 2.
- Start with this policy, and loosen it only for a documented need: `default-src 'none'; script-src 'self'; worker-src 'self';
  style-src 'self'; img-src 'self' blob:; media-src blob:; connect-src 'self'; form-action 'none'; base-uri 'none';
  frame-ancestors 'none'`.
- Test in every build that nothing reaches another server.

Choosing a host needs the owner's approval, because it publishes the project.

## Sources

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [Cloudflare Pages: headers](https://developers.cloudflare.com/pages/configuration/headers/) | Primary | As served on the access date | 2026-12-25 | Header support |
| S2 | [Cloudflare Pages: limits](https://developers.cloudflare.com/pages/platform/limits/) | Primary | As served on the access date | 2026-12-25 | File size |
| S3 | [Netlify: custom headers](https://docs.netlify.com/manage/routing/headers/) | Primary | As served on the access date | 2026-12-25 | Header support |
| S4 | [GitHub community discussion 13309](https://github.com/orgs/community/discussions/13309) | Secondary | Opened 2022-03-23, unanswered | 2026-12-25 | No header support |
| S5 | [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) | Primary | As served on the access date | 2026-12-25 | Limits |
