# RES-001: Target browsers and their capabilities

- **Status:** Complete; the owner approved the recommended targets on 2026-12-25
- **Questions:** RQ-012; partly informs RQ-009, RQ-011, and RQ-020
- **Date:** 2026-12-25
- **Confidence:** High for API availability and engine positions. Medium for market share, which
  comes from one provider and describes web users in general, not our players.

## Summary

Three engines cover almost the whole desktop market: Blink (Chrome, Edge, Opera, Brave), WebKit
(Safari), and Gecko (Firefox). All three offer the audio, graphics, and basic folder import APIs
we expect to need. The difference that matters is **remembering a library**: only Chromium-based
browsers let a site keep access to a folder on disk. In Firefox and Safari, the player would have
to select the folder again each session, or we would have to copy the library into browser
storage. Neither engine is likely to change this soon.

## Research question

Which engines are the most common by PC market share, which browsers and versions should we
target, and what fallback suits those that lack a needed API? This informs NFR-101 and the
import design (FR-001 to FR-004, FR-014).

## Scope

Desktop only. API presence comes from compatibility data, not from testing behavior. How
traversal performs (RQ-010) and how persistence behaves in practice (RQ-011) are separate.

## Findings

### Market share

Desktop share in November 2026, in percent [S1]:

| Browser | Engine | Worldwide |
| --- | --- | --- |
| Chrome | Blink | 67.57 |
| Edge | Blink | 12.67 |
| Safari | WebKit | 7.63 |
| Firefox | Gecko | 5.64 |
| Opera | Blink | 1.88 |
| Brave | Blink | 0.99 |

Adding the smaller browsers known to use Blink gives it about 84% worldwide.
Monthly figures vary: worldwide, Edge moved from 14.64 to 12.67 between September and November.
Read them as an order of magnitude.

### API availability

First stable version with support, from compatibility data dated 2026-12-17 [S3]. Current
versions on that date were Chrome and Edge 159, Firefox 162 (extended support 153), and Safari
27.3.

| Capability | Chrome and Edge | Firefox | Safari |
| --- | --- | --- | --- |
| Folder picker with lasting access (`showDirectoryPicker`) | 86 | **No** | **No** |
| Folder selection through a form (`webkitdirectory`) | 7 / 13 | 50 | 11.1 |
| Dropped folders (`webkitGetAsEntry`) | 13 / 14 | 50 | 11.1 |
| Private browser storage (OPFS) | 86 | 111 | 15.2 |
| `AudioWorklet` | 66 / 79 | 76 | 14.1 |
| Reported output latency (`outputLatency`) | 102 | 70 | 18.4 |
| WebGL 2 | 56 / 79 | 51 | 15 |
| WebGPU | 144; partial from 113 | 141, partial | 26 |
| Gamepad | 21 / 12 | 29 | 10.1 |
| WebHID, for unusual controllers | 89 | **No** | **No** |

WebGPU has platform gaps: Chromium on Linux needs an Intel Gen12 or newer GPU, and Firefox lacks
it on Linux and on Intel Macs [S3].

### Remembering a library

- Chromium can store a folder handle and, since Chrome 122, offers "Allow on every visit" when
  the site asks for access again [S4].
- Mozilla's position on the File System Access API is negative [S5]. A later request for a
  subset is marked "defer" [S6], and in December 2025 a Mozilla member repeated that progress
  needs a safe specification from the standards process [S7].
- WebKit opposes the API, citing write access to the user's files. It considered read access
  through the newer interfaces reasonable [S8].

## Alternatives

| Option | Benefit | Cost |
| --- | --- | --- |
| A. Chromium only | One import path; lasting access | Excludes Firefox and Safari, against the owner's direction |
| B. All three engines, identical behavior | Consistent | Everyone gets the weaker experience |
| C. All three engines, with better import where available | Broad reach, best experience where possible | Two import paths to build and test |

For Firefox and Safari under option C, the library index can be kept, and the player selects the
folder again to play. Copying songs into browser storage could be offered later, at the price of
duplicating the library on disk (RQ-011, RQ-023).

## Unanswered questions

- How do large libraries and lasting access behave in practice? Answered for Edge and Firefox in
  [RES-004](RES-004-library-access.md).
- Do the APIs behave well enough, beyond existing? Audio latency in particular. (RQ-014 to RQ-017)

## Recommendation

**Option C.** Support the current and previous major versions of:

| Tier | Browsers | Commitment |
| --- | --- | --- |
| 1 | Chrome and Edge on Windows | Tested on every relevant change; full import experience |
| 1 | Firefox on Windows | Tested on every relevant change; folder selected again each session |
| 2 | Safari on macOS | Designed for, and tested by the owner once a version is published |
| Untested | Opera, Brave, and others based on Chromium; Linux (see below) | Expected to work; not promised |

The owner can also test Chrome on macOS, and Chrome and Firefox on Linux, once an MVP is
published. That gives Linux some evidence, but does not change its tier.

Do not require WebGPU or WebHID, because both would exclude part of these targets. Whether to use
WebGPU when present remains open (RQ-020).

## Sources

| ID | Source | Type | Version or date | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [StatCounter, desktop browsers, worldwide](https://gs.statcounter.com/browser-market-share/desktop/worldwide) | Secondary | Monthly CSV export, 2026-01 to 2026-11 | 2026-12-25 | Market share |
| S3 | [MDN browser-compat-data](https://github.com/mdn/browser-compat-data) | Secondary | 8.1.14, 2026-12-17 | 2026-12-25 | API support, current versions |
| S4 | [Chrome: persistent permissions](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api) | Primary | Updated 2024-01-09 | 2026-12-25 | Lasting access |
| S5 | [Mozilla standards position 154](https://github.com/mozilla/standards-positions/issues/154) | Primary | Label "position: negative" | 2026-12-25 | Firefox position |
| S6 | [Mozilla standards position 738](https://github.com/mozilla/standards-positions/issues/738) | Primary | Label "position: defer" | 2026-12-25 | Firefox position on a subset |
| S7 | [Comment in Mozilla position 738](https://github.com/mozilla/standards-positions/issues/738#issuecomment-3596867443) | Primary | 2025-12-01 | 2026-12-25 | Firefox outlook |
| S8 | [WebKit standards position 28](https://github.com/WebKit/standards-positions/issues/28#issuecomment-1422985182) | Primary | 2023-02-08; label "position: oppose" | 2026-12-25 | Safari position |
