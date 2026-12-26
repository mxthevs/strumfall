# RES-004: Importing and remembering a music library

- **Status:** Complete
- **Questions:** RQ-009, RQ-010, RQ-011
- **Date:** 2026-12-25
- **Confidence:** High for lazy reading and for what Edge hides on Windows, both reproduced here.
  Medium for scan times, which were measured once or twice on one fast PC with recently written files.
  Medium for lasting permission, which held across two restarts in one test by the owner.

## Summary

**A 5 GB library is not a problem, and it can be read lazily.** Selecting a folder gives the page a list
of files without reading them. Reading every `song.ini` in a 4.96 GB library took about 0.1 seconds,
and audio is read only when a song is opened. The number of songs matters more than their size: 5,000
songs took about 5 to 7 seconds.

**One browser rule shapes the design.** On Windows, Chromium hides every `.ini` file from the only API
that can remember a folder. A remembered folder still gives access to charts and audio, but not to
`song.ini`. Metadata must therefore be read when the player adds the folder, and stored in our index.

## Research question

Which APIs can select a library, how do they behave with large and nested folders, and can access last
between sessions? This informs FR-001 to FR-006, FR-014, FR-016, NFR-206, and NFR-207.

## Scope

Edge 159 and Firefox 162 on Windows, with synthetic libraries. Safari, macOS, Linux, slow disks, and
network drives were not tested.

## Findings

Measurements are in [SPK-003](../../../prototypes/SPK-003-library-import/README.md).

### Lazy loading (Verified)

- Selecting 1,600 files totalling 4.96 GB made Edge read about 3 MB from disk.
- Reading 64 KB from the middle of each of 50 songs read about 4 MB, not the 600 MB the files hold.
- Opening one 12 MB song read 12 MB and took about 10 ms.
- `.sng` files suit this too: in four of the five samples, metadata, index, and chart together take less
  than 5% of the file, and 13% in the other ([SPK-002](../../../prototypes/SPK-002-corpus-survey/README.md)).

### Ways to reach a folder

| Access | Browsers | Sees `song.ini` on Windows | Can be remembered |
| --- | --- | --- | --- |
| Folder selection in a form (`webkitdirectory`) | All three engines | Yes | No |
| Dropped folder, older interface (`webkitGetAsEntry`) | All three engines | Yes | No |
| Folder handle, picked or dropped | Chromium only | **No** | Yes |

Browser support comes from [RES-001](RES-001-target-browsers.md). The `song.ini` column was verified in
Edge only.

### Why `song.ini` disappears

Chromium refuses names that it lists as dangerous downloads [S1], and that list marks `.ini` as
dangerous on Windows only [S2]. The file is missing from listings, and asking for it by name fails
with "Name is not allowed". Charts, MIDI, `.sng`, audio, and images are unaffected. The same
happened with a folder chosen in the picker, in the owner's test.

One dropped folder can provide **both** kinds of access. This was verified: the handle for later
sessions, and the older interface to read `song.ini` now.

### Remembering a folder

- In the owner's Edge, a dropped folder stayed readable after two restarts, without asking again
  ([SPK-004](../../../prototypes/SPK-004-owner-checks/README.md)). In a headless browser, permission returned to
  "prompt" after a reload, so the page must handle both.
- Chrome documents an "Allow on every visit" choice [S3]. The owner recalls that
  Edge asked whether the application could save and manage their data, with only allow and decline as
  answers. The page had asked for read access only, so which permission this was remains unclear.
- Songs added later are found, except for their `song.ini`.
- If the folder is renamed, permission still reads "granted", but reading fails with `NotFoundError`. The
  page must treat that as "library moved".
- Chromium refuses some locations, including its own program folder, and does not allow selecting the
  home, Desktop, Documents, or Downloads folder itself, although folders inside them are allowed [S4].

## Alternatives

| Option | Benefit | Cost |
| --- | --- | --- |
| A. Select the folder again each session, everywhere | One simple path | Repeated work for every player |
| B. Remember the folder in Chromium, keep an index everywhere | Best experience each browser allows | Two paths; finding new songs on Windows needs the folder added again |
| C. Copy the library into browser storage | Works offline from the original folder in every engine | Doubles the disk use, 5 GB or more; subject to storage limits (RQ-023) |

**Added 2026-12-26** ([SPK-024](../../../prototypes/SPK-024-library-life-cycle/README.md)): Chromium did not remember a folder inside `AppData` on Windows, although its files could be read. macOS writes files such as `.DS_Store` into folders, so they
must not count as a change of a song.

## Unanswered questions

- How long does a scan take on a slow disk, or with files not recently used?
- Does Firefox's folder picker perform like the file selection measured here? It cannot be automated.
- How does Safari behave? The owner can test once a version is published.

## Recommendation

**Option B**, as input for Phase 2:

1. Read only metadata at import, and store it in a local index.
2. Read a chart or audio file only when it is needed.
3. In Chromium, make dropping a folder the main way to add it, because one action gives both kinds of
   access. The form remains available in every browser.
4. Scan in small batches and show progress, since 5,000 songs take seconds.

## Sources

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [Chromium, `file_system_access_manager_impl.cc`](https://chromium.googlesource.com/chromium/src/+/b7e58405c91b6dd58c98eea6dedf4d654906b719/content/browser/file_system_access/file_system_access_manager_impl.cc) | Primary | `b7e5840` | 2026-12-25 | Hidden names |
| S2 | [Chromium, `download_file_types.asciipb`](https://chromium.googlesource.com/chromium/src/+/b7e58405c91b6dd58c98eea6dedf4d654906b719/components/safe_browsing/content/resources/download_file_types/download_file_types.asciipb) | Primary | `b7e5840` | 2026-12-25 | `.ini` rule |
| S3 | [Chrome: persistent permissions](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api) | Primary | Updated 2024-01-09 | 2026-12-25 | Lasting access |
| S4 | [Chromium, `chrome_file_system_access_permission_context.cc`](https://chromium.googlesource.com/chromium/src/+/b7e58405c91b6dd58c98eea6dedf4d654906b719/chrome/browser/file_system_access/chrome_file_system_access_permission_context.cc) | Primary | `b7e5840` | 2026-12-25 | Refused locations |
