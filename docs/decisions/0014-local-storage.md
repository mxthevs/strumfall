# ADR-0014: Keep all saved data in IndexedDB, one record per song

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner, who asked for a storage adapter
- **Supersedes / superseded by:** None

## Context

The game saves the song index, remembered folders, settings, calibration, key assignments, and best scores (FR-029). Browser
storage is private to the site, but it is not guaranteed to last.

## Decision drivers

- FR-013, FR-014, FR-016: settings and index survive, and single songs can change.
- NFR-306: the player can delete everything from within the game.
- NFR-301: nothing leaves the browser.
- NFR-206: large libraries.

## Considered options

Times are for 5,000 songs on the typical PC ([RES-009](../research/findings/RES-009-storage-and-workers.md)).

### A. IndexedDB, one record per song

Reads everything in under 50 ms, and changes one song in about 1 ms or less. It can also store remembered folders. The first write takes 0.3 to 0.5
seconds, and the interface is awkward.

### B. IndexedDB, the whole index as one record

Reads and writes in 16 to 43 ms, but every small change writes everything again, and a failed write risks the whole index.

### C. A JSON file in the browser's private file system

As quick as B, with the same drawback. It cannot hold remembered folders, so IndexedDB would be needed anyway.

### D. `localStorage` for settings, beside A

Simple and immediate. A second place to read, delete, and export, and it pauses the page.

## Decision

Use option A for everything, **behind a storage adapter:**

- **The rest of the game uses one interface** that speaks of songs, folders, settings, and scores, never of IndexedDB. Another implementation can
  replace it (owner's decision). A second one exists from the start: tests use a version that keeps everything in memory.
- **Separate stores** for songs, folders, settings, and scores.
- **Songs hold** metadata, every `song.ini` value that affects play, the chart's hash, and file positions. They hold no chart and no audio.
- **Updates keep the data.** A new version converts existing records. The index is not simply thrown away, because on Windows a remembered folder cannot
  give back the `song.ini` values ([ADR-0013](0013-library-access.md)).
- **If the data is lost,** the game starts empty and asks for the folder again. Nothing depends on the index being there.
- **Settings and scores can be saved to a file and loaded again,** because nothing else can bring them back.
- **Scores belong to the chart's hash, instrument, and difficulty,** so they survive a moved or re-added folder.
- **Protected storage** is requested after the first import.
- **"Delete everything"** removes all stores, stored permissions included.
- **No helper library** for now.

## Rationale

A is the only option that handles single changes and remembered folders together. Its slower first write happens once, during an import that takes seconds
anyway.

## Consequences

- **Positive:** one place to read, export, and delete.
- **Negative:** we write the adapter ourselves, and conversions between versions.
- **Revisit if:** the IndexedDB part grows complicated. A helper library is then the first alternative (G3).

## Supporting evidence

RES-009 and [SPK-009](../../prototypes/SPK-009-storage-and-workers/README.md).

[SPK-024](../../prototypes/SPK-024-library-life-cycle/README.md): after a browser restart, 5,000 songs were listed in under 0.3 s in Edge. In Firefox it took 0.2 to 0.7 s in 27 of 30 restarts, and 1.2 to 1.7 s in three. In Safari, the only restart took 0.05 s. An import that was stopped left the old library whole.

**Unverified:** how long Safari keeps the library. By its documentation,
Safari can delete a site's data after seven days of use without a visit, which makes the saved file and protected storage important there.

## References

[ADR-0005](0005-component-boundaries.md) places this in `src/storage`.
