# Requirements

**Confirmed** requirements come directly from the owner's project brief. Changing one needs
approval (gate G6). **Proposed** requirements were inferred or suggested and are not
commitments until the owner confirms them.

Confirmed means the need is agreed, not that it is feasible, scheduled, or implemented.
Delivery order is in the [roadmap](../development/roadmap.md).

## Functional requirements

| ID | Requirement | Status |
| --- | --- | --- |
| FR-001 | Import individual chart files | Confirmed |
| FR-002 | Import an individual song folder | Confirmed |
| FR-003 | Import a folder containing several songs | Confirmed |
| FR-004 | Import a directory tree and discover songs in it recursively | Confirmed |
| FR-005 | Build a local setlist from imported content | Confirmed |
| FR-006 | Extract song and chart metadata locally | Confirmed |
| FR-007 | Browse the setlist and select a song, instrument, and difficulty | Confirmed |
| FR-008 | Play audio from user-provided files, synchronized with the chart | Confirmed |
| FR-009 | Show the chart as a scrolling note highway | Confirmed |
| FR-010 | Accept keyboard input for gameplay | Confirmed |
| FR-011 | Detect hits and misses against timing windows | Confirmed |
| FR-012 | Score a performance | Confirmed |
| FR-013 | Persist preferences and settings locally | Confirmed |
| FR-014 | Persist the library index between sessions, as far as browsers permit | Proposed |
| FR-015 | Detect duplicate songs and charts | Proposed |
| FR-016 | Rescan a library for added, changed, and removed content | Proposed |
| FR-017 | Report missing or moved files without breaking the rest of the library | Proposed |
| FR-018 | Group several charts of the same song | Proposed |
| FR-019 | Calibrate audio and input latency | Proposed |
| FR-020 | Accept gamepad and guitar controller input. The owner tests with a standard PS3 controller and a modified Arduino USB guitar | Confirmed 2026-12-25 |
| FR-021 | Report which files could not be imported, and why | Proposed |
| FR-022 | Search, sort, and filter the setlist | Proposed |
| FR-023 | Remap input controls | Proposed |
| FR-024 | Play string instrument parts first: lead, rhythm, co-op, and bass guitar, on five frets. Other instruments come later | Confirmed 2026-12-25 |

## Compatibility requirements

"Support" covers three separate things: reading the file, interpreting it correctly, and
playing it as expected. The [compatibility matrix](../testing/compatibility-matrix.md) tracks
them separately.

| ID | Requirement | Status |
| --- | --- | --- |
| FR-101 | Play charts made for Clone Hero | Confirmed |
| FR-102 | Play charts made for YARG | Confirmed |
| FR-103 | Play charts made for Frets on Fire | Confirmed |
| FR-104 | Play charts made for FoFiX | Confirmed |
| FR-105 | Play charts originating from Guitar Hero and Rock Band; accepted file types TBD by RQ-008 | Confirmed |
| FR-106 | Allow new formats without changes to gameplay or rendering | Confirmed |
| FR-107 | Tell the user when a chart uses a recognized but unsupported feature | Proposed |
| NFR-101 | Run on desktop browsers that use the most common engines by PC market share. Targets approved 2026-12-25: [RES-001](../research/findings/RES-001-target-browsers.md#recommendation) | Confirmed |

## Performance requirements

Metrics and thresholds are in [performance-budgets.md](../testing/performance-budgets.md).

| ID | Requirement | Status |
| --- | --- | --- |
| NFR-201 | Hold a stable 60 FPS during gameplay on a reasonably modern desktop PC, as defined by the [reference environment](../testing/performance-budgets.md#reference-environment) | Confirmed |
| NFR-202 | Keep frame times consistent, with no noticeable garbage collection pauses | Confirmed |
| NFR-203 | Keep audio and visuals accurately synchronized, including over long sessions | Confirmed |
| NFR-204 | Keep input latency low | Confirmed |
| NFR-205 | Use memory efficiently | Confirmed |
| NFR-206 | Handle reasonably large libraries: at least 5 GB, set by the owner on 2026-12-25 | Confirmed |
| NFR-207 | Keep the interface responsive while importing and indexing | Proposed |

## Privacy requirements

| ID | Requirement | Status |
| --- | --- | --- |
| NFR-301 | Never transmit user content or information derived from it | Confirmed |
| NFR-302 | Require no account or authentication | Confirmed |
| NFR-303 | Include no telemetry or analytics | Confirmed |
| NFR-304 | Depend on no external service for gameplay | Confirmed |
| NFR-305 | Keep user content out of logs and error reports | Confirmed |
| NFR-306 | Let the user remove all locally stored data from within the application | Proposed |
| NFR-307 | Work offline once loaded | Proposed |

## Usability requirements

| ID | Requirement | Status |
| --- | --- | --- |
| NFR-401 | Explain import, permission, and playback failures in terms the player can act on | Proposed |
| NFR-402 | Make every menu operable by keyboard | Proposed |
| NFR-403 | Offer options for color vision differences and reduced motion or flashing | Proposed |

## Visual requirements

| ID | Requirement | Status |
| --- | --- | --- |
| NFR-501 | Deliver a visually sophisticated presentation, judged by the owner in playtests | Confirmed |
| NFR-502 | Support custom shaders, textures, materials, and lighting | Confirmed |
| NFR-503 | Support bloom, glow, particles, flames, and other animated effects | Confirmed |
| NFR-504 | Support post-processing, camera effects, animated backgrounds, and smooth transitions | Confirmed |
| NFR-505 | Support customizable visual themes | Confirmed |
| NFR-506 | Keep notes readable whatever effects are active | Proposed |
| NFR-507 | Let the user lower visual quality to protect the frame rate | Proposed |

## Maintainability requirements

| ID | Requirement | Status |
| --- | --- | --- |
| NFR-601 | Isolate format-specific parsing from gameplay and rendering | Confirmed |
| NFR-602 | Support significant technical decisions with documented evidence | Confirmed |
| NFR-603 | Cover features with automated tests where practical | Confirmed |
| NFR-604 | Record the provenance and license of all third-party material | Confirmed |
| NFR-605 | Test gameplay rules without a browser or renderer | Proposed |
