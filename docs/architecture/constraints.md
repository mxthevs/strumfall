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
| Browser targets follow the most common engines by PC market share | Engine-specific features need a fallback, or a documented limitation (RQ-012) |
| 60 FPS target | About 16.7 ms per frame for all work, including the browser's own |
| English-only artifacts | Applies to everything in the repository |

## Needing technical validation

The project depends on these assumptions, and none has been verified here.

| Assumption | If it is false | Question |
| --- | --- | --- |
| Browsers can read large user-selected directory trees acceptably | Import must be redesigned | RQ-009, RQ-010 |
| Access to a library can survive a browser restart | Users must re-import or re-grant access each session | RQ-011 |
| Every browser we want offers sufficient file access | Narrower support, or a reduced fallback | RQ-012 |
| Audio and visuals can stay in sync within a playable tolerance | Threatens the core premise | RQ-014, RQ-015 |
| Input latency is low enough for rhythm gameplay | Threatens the core premise | RQ-016 |
| The desired visuals fit within 60 FPS on reference hardware | Reduce effects or change the renderer | RQ-018, RQ-019 |
| Garbage collection pauses can be kept unnoticeable | Changes data layout and possibly language choices | RQ-021 |
| Browsers can decode the audio formats found in users' libraries | A bundled decoder may be needed, with licensing effects | RQ-013 |
| Local storage is large and durable enough for the index | Smaller index, or repeated scanning | RQ-023 |
