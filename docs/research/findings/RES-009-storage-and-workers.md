# RES-009: Storing the library index and using workers

- **Status:** Complete
- **Questions:** RQ-023, RQ-024
- **Date:** 2026-12-25
- **Confidence:** High for Edge and Firefox on the owner's PC. Medium for Safari and for lasting storage, which rest on
  documentation.

## Summary

**IndexedDB is enough.** A 5,000 song index is about 4 MB and loads in under 50 ms, far below any browser's limit. The index
can still be lost, so it must always be possible to rebuild it from the player's files. **Chart reading belongs in a
worker:** it takes longer in total, but the page never pauses.

## Research question

Where should the index and settings live, and which work should leave the main thread? This informs FR-013, FR-014, NFR-206,
and NFR-207.

## Scope

A synthetic index and synthetic charts. Audio in workers is covered by [RES-008](RES-008-whole-game-load.md).

## Findings

Measurements are from [SPK-009](../../../prototypes/SPK-009-storage-and-workers/README.md).

### Storage

- Reading all songs took 42 to 47 ms, and changing one song under 1 ms. Writing all of them took 0.3 to 0.5 s.
- **Limits are not a concern.** Documentation gives Firefox 10% of the disk, up to 10 GiB, and Chromium and Safari about 60%
  of the disk [S1]. Edge reported only 10.7 GB here, less than the documentation suggests. Both are far above what an index
  needs.
- **Storage is not guaranteed.** By default, browsers may remove it when the disk is nearly full [S1]. With tracking
  prevention on, Safari also removes a site's data after seven days of browser use without a click or tap on the site [S1].
- A page can ask for protected storage. Firefox asks the player, while Chromium and Safari decide by themselves [S1]. WebKit
  names use as an installed web app as one of its reasons to agree [S2].
- `localStorage` holds only 5 MiB of text [S1] and blocks the page, so it suits small settings at most.

- **After a browser restart,** 5,000 songs were listed in under 0.3 s in Edge, and in 0.2 to 1.7 s in Firefox ([SPK-024](../../../prototypes/SPK-024-library-life-cycle/README.md)).

### Workers

| Work | On the page | In a worker |
| --- | --- | --- |
| Read 500 synthetic charts | 66 to 100 ms, all as one pause | 125 to 137 ms, longest pause 1 ms |
| Send 16 MB, copied | Pauses the page 5 to 20 ms | |
| Send 16 MB, transferred | About 0 ms, one case of 2.8 ms | |

Sharing memory between threads needs a page served with isolation headers [S3]. Nothing measured so far needs it.

## Alternatives

| Option | For | Against |
| --- | --- | --- |
| A. IndexedDB, one record per song | Quick changes to single songs; can also store folder permissions | Slower first write; awkward interface |
| B. IndexedDB, whole index as one record | Quickest to write and read | Every change rewrites everything |
| C. JSON file in the private file system | Quick, simple | Needs a worker for the fast interface; every change rewrites everything; cannot hold folder permissions |

## Unanswered questions

- Does Safari delete the library after seven days without a visit, as documented? It keeps it over a restart (SPK-024).

## Recommendation

- Take option A into Phase 2, without a helper library at first.
- Treat the index as a cache. (Corrected 2026-12-26: on Windows, a folder remembered by Chromium hides `song.ini`, so rebuilding needs the player to add the
  folder again. See [ADR-0013](../../decisions/0013-library-access.md).) Keep scores and settings small, and let the player export them, because they cannot be
  rebuilt.
- Ask for protected storage after the first import, when the player can see why.
- Read charts and build the index in a worker. Transfer buffers instead of copying them.

This is not a decision. It needs an ADR.

## Sources

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [MDN, Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) | Secondary | Current page | 2026-12-25 | Limits and removal |
| S2 | [WebKit, Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/) | Primary | Current page | 2026-12-25 | Protected storage in Safari |
| S3 | [MDN, SharedArrayBuffer](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer) | Secondary | Current page | 2026-12-25 | Isolation |
