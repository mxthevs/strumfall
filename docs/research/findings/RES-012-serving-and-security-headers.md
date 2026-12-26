# RES-012: Serving the game and enforcing privacy

- **Status:** Complete
- **Questions:** RQ-034, RQ-042
- **Date:** 2026-12-25
- **Confidence:** High for the headers in Edge and Firefox. Medium for hosting limits, which come from documentation and can
  change. In Safari, one build ran under them (SPK-025).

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
- **WebRTC is a second gap** (Verified in Edge, Firefox, and Safari, [SPK-025](../../../prototypes/SPK-025-tool-skeleton/README.md)). It reached another address despite the headers, in Edge and Firefox also with the policy's own rule `webrtc 'block'`.
  Removing the feature when the page starts stops it, except through an empty frame.
- **Offline play works** with a service worker, and the isolation headers stay in force (Verified, SPK-025).
- **WebAssembly** needs `'wasm-unsafe-eval'` in the policy. Leave it out if we do not use WebAssembly.

Hosts, from their documentation:

| Host | Custom headers | Limits that matter |
| --- | --- | --- |
| Cloudflare Pages | Yes, in a `_headers` file [S1] | 25 MiB per file [S2] |
| Netlify | Yes, in a `_headers` file [S3] | Not checked |
| GitHub Pages | No; the request has been open since 2022 [S4] | Published site up to 1 GB, 100 GB of traffic a month, not for commercial use [S5] |

A service worker can add the isolation headers on GitHub Pages from the second load on. Whether it can also add the content
policy was not tested. A `<meta>` tag can carry most of that policy.

### Installing the game as an app

From documentation; not tested here.

| Browser | Installing | What it adds |
| --- | --- | --- |
| Chrome, Edge | Yes, with a manifest that has a name, icons, and a display mode [S6], [S7] | **Folder permission lasts** once granted [S8]; can open `.sng` files from the file manager [S7] |
| Safari 17 and later | Yes, any site, with Add to Dock [S6] | Its own window. Storage is separate from Safari [S9], so the library must be added again there |
| Firefox | Not with a manifest [S6], [S7] | Nothing; the game works in a tab |

**It makes sense as an extra, not as a requirement.** It costs a manifest and icons. Playing offline needs a service worker, but that is
required anyway (NFR-307). The main gain is for Chrome and Edge players, who no longer have to confirm their music folder.

## Alternatives

| Option | For | Against |
| --- | --- | --- |
| A. Host with header support | All protections from the first load | An account with a provider |
| B. GitHub Pages with a service worker | Lives beside the code | Weaker first load, more moving parts |
| C. Host with no headers | Simplest | Nothing enforces privacy; coarser timers |

## Unanswered questions

None. The WebRTC protections of ADR-0015 also work in Safari (SPK-025).

## Recommendation

- Take option A into Phase 2.
- Start with this policy, and loosen it only for a documented need: `default-src 'none'; manifest-src 'self'; script-src 'self'; worker-src 'self';
  style-src 'self'; img-src 'self' blob:; media-src blob:; connect-src 'self'; form-action 'none'; base-uri 'none';
  frame-ancestors 'none'`.
- Offer installation where the browser supports it (FR-026), and never require it. `manifest-src` is in the policy for this; that part
  was not in the tested policy.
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
| S6 | [MDN: Making PWAs installable](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable) | Secondary | As served on the access date | 2026-12-25 | Browser support |
| S7 | [MDN browser compatibility data](https://github.com/mdn/browser-compat-data) | Secondary | 8.1.14 | 2026-12-25 | Manifest and file handler support |
| S8 | [Chrome: persistent permissions](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api) | Primary | As served on the access date | 2026-12-25 | Folder permission for installed apps |
| S9 | [Apple: Safari web apps on Mac](https://support.apple.com/en-us/104996) | Primary | As served on the access date | 2026-12-25 | Separate storage |
