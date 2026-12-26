# ADR-0013: Remember the music folder in Chromium, and select it again elsewhere

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner on the condition that steps are automated wherever the browser allows it
- **Supersedes / superseded by:** None

## Context

Players keep their songs in folders on disk, often gigabytes of them. The game must read them without a server and without changing them. Browsers
differ in what they allow ([RES-004](../research/findings/RES-004-library-access.md)):

| Way in | Browsers | Sees `song.ini` on Windows | Can be remembered |
| --- | --- | --- | --- |
| Dropping a folder | All | Yes | Chromium only |
| Selecting a folder in a form | All | Yes | No |
| A remembered folder, opened again | Chromium | **No** | Yes |

`song.ini` is more than a label. It can change how notes play: 49 of the 58 Guitar Hero samples set `hopo_frequency`.

## Decision drivers

- FR-001 to FR-004: single files, song folders, and whole folder trees.
- FR-014, FR-016, FR-017: remember, rescan, and survive missing files.
- FR-015, FR-018, FR-021: duplicates, groups, and import problems.
- NFR-206, NFR-207: at least 5 GB, with progress shown.
- NFR-308: never change the player's files.

## Considered options

### A. Remember where possible, select again elsewhere

The best each browser allows. Two paths to build and test.

### B. Select the folder again in every session, in every browser

One path, and `song.ini` is always readable. Every player repeats the same step each day, although most use a browser that could avoid it.

### C. Copy the library into browser storage

Works the same everywhere, without the original folder. It doubles the disk space, 5 GB or more, and browsers may delete it when space runs low.

## Decision

Use option A:

- **Adding music:** dropping a folder is the main way, because in Chromium it gives both kinds of access at once. Selecting a folder or files in a
  form always remains available.
- **Import** runs in a worker, shows progress, and can be cancelled. It reads `song.ini` and the chart of every song, and never the audio, except to
  compare two songs whose charts are identical.
- **Every `song.ini` value that affects play is stored** with the song, so a remembered folder is enough to play it later.
- **Next session in Chromium:** open the remembered folder, asking for permission if the browser requires it. **In Firefox and Safari:** the song list
  is there at once, and the player selects the folder before playing. Songs are recognized by path, size, and date, and only changed ones are read
  again.
- **Rescanning a remembered folder on Windows** finds new and changed charts, but not `song.ini`. New songs found this way are listed as incomplete, with
  a request to add the folder again. They are not imported with guessed rules.
- **Missing or moved files** leave the song in the list, marked as unavailable. A folder that cannot be found is reported as moved.
- **Only read access is requested.**

**The owner's condition: the player is asked only when the browser leaves no other way.** Everything else happens by itself. A remembered folder is
opened and rescanned when the game starts, and import, duplicates, and regrouping run without questions, except for the one FR-015 asks for. The
moments that remain are:

| Moment | Browser | Why it cannot be automated |
| --- | --- | --- |
| Adding a folder for the first time | All | Browsers give access only after the player chooses |
| Confirming access again | Chromium, if permission was not kept | The browser requires a click. Installing the game avoids it ([RES-012](../research/findings/RES-012-serving-and-security-headers.md#installing-the-game-as-an-app)) |
| Selecting the folder once per session, when the first song is played | Firefox, Safari | They cannot remember folders |
| Adding the folder again after `song.ini` changed | Chromium on Windows | The file is hidden. The owner accepts this, because the file rarely changes |

## Rationale

Most players use Chromium (about 84% of desktop use worldwide), so B would cost the majority their convenience for simpler code. C conflicts with the
size of real libraries.

## Consequences

- **Positive:** in Chromium, playing again needs no selection. A 5 GB library is listed without reading its audio.
- **Negative:** FR-016 is only partly met by automatic rescans in Chromium on Windows: a changed `song.ini` goes unnoticed until the folder is added
  again.
- **Revisit if:** Chromium stops hiding `.ini` files, or Firefox or Safari can remember folders.

## Supporting evidence

RES-004, [SPK-003](../../prototypes/SPK-003-library-import/README.md), [SPK-004](../../prototypes/SPK-004-owner-checks/README.md), and
[RES-013](../research/findings/RES-013-format-coverage-and-matching.md). On the typical PC, listing 5,000 songs took 3 to 6 seconds, and reading every
`song.ini` and chart another 1 to 5 seconds.

[SPK-024](../../prototypes/SPK-024-library-life-cycle/README.md) took a synthetic library through its changes in Edge, Firefox, and Safari, also with the real folder dialog in the last two:

- Songs are recognized by path, size, and date. Only the files of changed songs were opened, and none if nothing had changed.
- Added, changed, removed, copied, moved, and damaged songs were all recognized, and no known song was lost.
- New songs with a hidden `song.ini` were incomplete until the folder was added again.
- Chromium did not remember a folder inside `AppData`, although its files could be read. An import must not wait for it.

**Unverified:** slow disks.

## References

[ADR-0014](0014-local-storage.md) says where the results are kept. A single chart file has no audio beside it (FR-001); how the game asks for the audio is
left to the import specification.
