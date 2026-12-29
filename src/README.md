# Source

The production code of the game. One folder per domain, and what each may import, are in
[ADR-0005](../docs/decisions/0005-component-boundaries.md) and [ADR-0018](../docs/decisions/0018-shared-folder.md). A folder is created with its first content.

| File | Purpose |
| --- | --- |
| `app/main.ts` | Starts the game |
| `app/no-direct-connections.ts` | Removes WebRTC. It must stay the first import of `main.ts` ([ADR-0015](../docs/decisions/0015-serving-and-privacy.md)) |
| `app/watch-page.ts`, `app/problems.ts`, `app/messages.ts` | From an unexpected error or a problem code to a message for the player |
| `app/log.ts` | The log of the session, and the list of all codes. It takes only codes and numbers |
| `app/kept-settings.ts` | Settings in use, and their saved copies |
| `storage/saved-data.ts` | The one interface for saved data, and its problem codes |
| `storage/in-browser.ts`, `storage/database.ts` | Saved data in IndexedDB. **A new version adds a step** to `STEPS`, and never changes one that was published |
| `storage/in-memory.ts` | The same interface for tests, and for browsers that refuse to save |
| `ui/` | The page: messages, the log, and "Delete everything" |
| `biome.json` | Written by [`scripts/borders.mjs`](../scripts/borders.mjs), which holds the import tables: change the script, not the file |

- **Standard** for this code: [code quality](../docs/development/code-quality.md)
- **Commands:** [automation](../docs/development/automation.md#commands-of-the-game)
- **Experiments** belong in [prototypes/](../prototypes/README.md).
