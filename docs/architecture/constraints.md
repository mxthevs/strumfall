# Constraints

## Fixed constraints

Set by the owner. Changing one needs approval (gate G6).

| Constraint | Consequence |
| --- | --- |
| Runs in a browser | Limited to web platform APIs and their permission model |
| No application backend | Only static files are served; all processing is client-side |
| User content is processed locally only | No uploads, remote parsing, or cloud storage |
| No accounts, telemetry, or analytics | Diagnostics must be local and user-initiated |
| No external service needed for gameplay | Runtime assets ship with the application |
| User-provided content only | The game must be useful, and testable, without bundled songs |
| Desktop only | No touch or small-screen design |
| Browser targets follow the most common engines by PC market share | Engine-specific features need a fallback, or a documented limitation ([RES-001](../research/findings/RES-001-target-browsers.md)) |
| 60 FPS target | About 16.7 ms per frame for all work, including the browser's own |
| English-only artifacts | Applies to everything in the repository |

## Needing technical validation

The project depends on these assumptions. None has been verified here unless the table says so.

| Assumption | If it is false | Question |
| --- | --- | --- |
| Browsers can read large user-selected directory trees acceptably. **Verified** for 5 GB in Edge and Firefox on one fast PC: [RES-004](../research/findings/RES-004-library-access.md) | Import must be redesigned | RQ-009, RQ-010 |
| Access to a library can survive a browser restart. Chromium only, and on Windows without `song.ini`. **Verified** once in the owner's Edge: [RES-004](../research/findings/RES-004-library-access.md) | Users must re-import or re-grant access each session | RQ-011 |
| Every browser we want offers sufficient file access | Narrower support, or a reduced fallback | RQ-012 |
| Audio and visuals can stay in sync within a playable tolerance. Browser clocks **verified** on one PC; what the player perceives is not: [RES-005](../research/findings/RES-005-audio-and-input-timing.md) | Threatens the core premise | RQ-014, RQ-015 |
| Input latency is low enough for rhythm gameplay | Threatens the core premise | RQ-016 |
| The desired visuals fit within 60 FPS on reference hardware. **Verified** for runs of up to a minute on all three computers. Whole songs are not measured on the minimum tested PC, and the MacBook needs a lower resolution for them: [ADR-0017](../decisions/0017-rendering.md#supporting-evidence) | Reduce effects or change the renderer | RQ-018, RQ-019 |
| Files, audio, graphics, and input can share one page. **Verified** on the typical PC: [RES-008](../research/findings/RES-008-whole-game-load.md) | Threatens the core premise | RQ-036 |
| Garbage collection pauses can be kept unnoticeable. **Verified** in Edge on the typical PC: [RES-008](../research/findings/RES-008-whole-game-load.md) | Changes data layout and possibly language choices | RQ-021 |
| Browsers can decode the audio formats found in users' libraries. **Verified** for Vorbis, Opus, MP3, and WAV in Edge, Firefox, and Safari: [SPK-019](../../prototypes/SPK-019-audio-variants/README.md) | A bundled decoder may be needed, with licensing effects | RQ-013 |
| Local storage is large and durable enough for the index. Large enough: yes. Durable: not guaranteed, so the index must be rebuildable: [RES-009](../research/findings/RES-009-storage-and-workers.md) | Smaller index, or repeated scanning | RQ-023 |
