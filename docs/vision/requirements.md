# Requirements

**Confirmed** requirements come directly from the owner's project brief. Changing one needs
approval (gate G6). **Proposed** requirements were inferred or suggested and are not
commitments until the owner confirms them. **Optional** requirements are welcome but may be dropped.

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
| FR-014 | Persist the library index between sessions, as far as browsers permit | Confirmed 2026-12-25 |
| FR-015 | Detect exact duplicates and keep only one in the setlist, asking the player when the copies differ. Never delete the player's files. [Rules](../research/findings/RES-013-format-coverage-and-matching.md#recommendation) | Confirmed 2026-12-25 |
| FR-016 | Rescan a library for added, changed, and removed content | Confirmed 2026-12-25 |
| FR-017 | Report missing or moved files without breaking the rest of the library | Confirmed 2026-12-25 |
| FR-018 | Group several charts of the same song, as long as detection stays easy and reliable. [Evidence so far](../research/findings/RES-013-format-coverage-and-matching.md#duplicates-and-groups) | Confirmed 2026-12-25 |
| FR-019 | Calibrate audio and input latency | Confirmed 2026-12-25 |
| FR-020 | Accept gamepad and guitar controller input. The owner tests with a standard PS3 controller and a modified Arduino USB guitar | Confirmed 2026-12-25 |
| FR-021 | Report which files could not be imported, and why | Confirmed 2026-12-25 |
| FR-022 | Search, sort, and filter the setlist | Confirmed 2026-12-25 |
| FR-023 | Remap input controls | Confirmed 2026-12-25 |
| FR-024 | Play string instrument parts first: lead, rhythm, co-op, and bass guitar, on five frets. Other instruments come later | Confirmed 2026-12-25 |
| FR-025 | Offer an "Optional Strumming" setting for keyboard and controller, so notes can be hit with the fret alone. It is on by default for those devices; strumming still works | Confirmed 2026-12-25 |
| FR-026 | Let the player install the game as an app where the browser allows it. [Assessment](../research/findings/RES-012-serving-and-security-headers.md#installing-the-game-as-an-app) | Confirmed 2026-12-25 |
| FR-027 | Navigate the menus with the connected guitar or controller | Confirmed 2026-12-25 |
| FR-028 | End the song when the rock meter runs out, as if the crowd booed the player off the stage. A no-fail setting turns this off | Confirmed 2026-12-25 |
| FR-029 | Keep the player's best scores between sessions, only on their computer, for each chart, instrument, and difficulty | Confirmed 2026-12-26 |
| FR-030 | Keep several folders in one library: choosing another folder adds its songs to the setlist and keeps the ones already there | Confirmed 2026-12-27 |
| FR-031 | Remove a song or a folder from the library. This never deletes or changes the player's files | Confirmed 2026-12-27 |
| FR-032 | Change the volume of the songs in the game, without the volume of the computer | Confirmed 2026-12-27 |
| FR-033 | Offer Lefty Flip, an accessibility setting for left-handed players that mirrors the lanes of the highway. It also mirrors the default fret keys of the keyboard. [How other games do it](../research/findings/RES-015-player-aids-in-reference-games.md#lefty-flip) | Confirmed 2026-12-28 |
| FR-034 | Count down the seconds until the next note when none comes for a while. [Evidence](../research/findings/RES-015-player-aids-in-reference-games.md#countdown) | Proposed 2026-12-28 |
| FR-035 | During a solo, show how much of it the player hits, and afterwards a message that depends on the result. [Evidence](../research/findings/RES-015-player-aids-in-reference-games.md#solos) | Proposed 2026-12-28 |
| FR-036 | Show the lyrics of a song and highlight the words as they are sung. [Evidence](../research/findings/RES-015-player-aids-in-reference-games.md#lyrics) | Proposed 2026-12-28 |
| FR-037 | Let the player choose how fast the notes move toward the strikeline | Proposed 2026-12-30 |
| FR-038 | Show the album picture of a song and play a short preview in the song list, where the game can open its files | Confirmed 2026-12-30 |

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
| FR-105 | Play charts originating from Guitar Hero and Rock Band, in the accepted file types: folders with MIDI or `.chart`, and `.sng` | Confirmed; file types set 2026-12-25 |
| FR-106 | Allow new formats without changes to gameplay or rendering | Confirmed |
| FR-107 | Tell the user when a chart uses a recognized but unsupported feature | Confirmed 2026-12-25 |
| FR-108 | Cover 100% of each accepted format, not only what the samples contain. Parts for instruments that are not playable yet are recognized and reported. [Coverage](../research/findings/RES-013-format-coverage-and-matching.md) | Confirmed 2026-12-25 |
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
| NFR-207 | Show progress while importing and indexing. Blocking the rest of the interface is acceptable, as YARG does | Confirmed 2026-12-25 |

## Privacy requirements

| ID | Requirement | Status |
| --- | --- | --- |
| NFR-301 | Never transmit user content or information derived from it | Confirmed |
| NFR-302 | Require no account or authentication | Confirmed |
| NFR-303 | Include no telemetry or analytics | Confirmed |
| NFR-304 | Depend on no external service for gameplay | Confirmed |
| NFR-305 | Keep user content out of logs and error reports | Confirmed |
| NFR-306 | Let the user remove all locally stored data from within the application | Confirmed 2026-12-25 |
| NFR-307 | Work offline once loaded | Confirmed 2026-12-25 |
| NFR-308 | Never delete, move, or change the player's own files. Hiding or removing a song only affects the game's own data | Confirmed 2026-12-25 |

## Usability requirements

| ID | Requirement | Status |
| --- | --- | --- |
| NFR-401 | Explain import, permission, and playback failures in terms the player can act on | Confirmed 2026-12-25 |
| NFR-402 | Make every menu operable by keyboard | Optional, 2026-12-25 |
| NFR-403 | Offer options for color vision differences and reduced motion or flashing | Confirmed 2026-12-25 |

## Visual requirements

| ID | Requirement | Status |
| --- | --- | --- |
| NFR-501 | Deliver a visually sophisticated presentation, judged by the owner in playtests | Confirmed |
| NFR-502 | Support custom shaders, textures, materials, and lighting | Confirmed |
| NFR-503 | Support bloom, glow, particles, flames, and other animated effects | Confirmed |
| NFR-504 | Support post-processing, camera effects, animated backgrounds, and smooth transitions | Confirmed |
| NFR-505 | Support customizable visual themes | Confirmed |
| NFR-506 | Keep notes readable whatever effects are active | Confirmed 2026-12-25 |
| NFR-507 | Let the user lower visual quality to protect the frame rate, with separate settings for resolution and graphics quality | Confirmed 2026-12-25; the two settings were added by the owner on 2026-12-26 |
| NFR-508 | Offer two highway presets: a main one in the style of Guitar Hero 5, and one with rectangular notes in the style of Rock Band. [Visual direction](visual-direction.md) | Confirmed 2026-12-25 |
| NFR-509 | Make every screen feel like a game rather than a website | Confirmed 2026-12-25 |

## Maintainability requirements

| ID | Requirement | Status |
| --- | --- | --- |
| NFR-601 | Isolate format-specific parsing from gameplay and rendering | Confirmed |
| NFR-602 | Support significant technical decisions with documented evidence | Confirmed |
| NFR-603 | Cover features with automated tests where practical | Confirmed |
| NFR-604 | Record the provenance and license of all third-party material | Confirmed |
| NFR-605 | Keep game logic independent of the interface, so every component can be tested on its own, without a browser or renderer | Confirmed 2026-12-25 |
| NFR-606 | Keep production code readable and easy to change: one responsibility per part, no repeated knowledge, and no structure without a present need ([standard](../development/code-quality.md)) | Confirmed 2026-12-28 |
